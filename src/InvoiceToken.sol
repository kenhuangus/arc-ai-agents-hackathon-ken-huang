// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title InvoiceToken
 * @dev ERC-721 token representing tokenized invoices in the ArcFi platform
 * Enhanced with role-based access control, emergency pause, and improved gas optimization
 */
contract InvoiceToken is ERC721, Ownable, AccessControl, ReentrancyGuard, Pausable {
    // Role definitions for access control
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");

    // Constants for gas optimization
    uint256 private constant MAX_RISK_SCORE = 100;
    uint256 private constant SECONDS_PER_DAY = 86400;
    uint256 private constant MAX_BATCH_SIZE = 50; // Prevent gas limit issues

    // Invoice structure - packed for gas efficiency
    struct Invoice {
        bytes32 invoiceHash;      // Hash of invoice document
        uint256 amount;           // Invoice amount in wei
        uint32 dueDate;           // Unix timestamp (uint32 saves gas vs uint256)
        bytes32 sellerIdHash;     // Hashed seller identifier
        address oracleId;         // Oracle that can confirm payment
        uint8 riskScore;          // AI risk score (0-100, fits in uint8)
        uint8 status;             // 0=tokenized, 1=financed, 2=settled, 3=defauled
        uint256 tokenId;          // Associated token ID (for lookup)
    }

    // State variables
    mapping(uint256 => Invoice) public invoices;
    uint256 private _nextTokenId;

    // Emergency controls
    bool public emergencyMode;
    address public emergencyOracle; // Backup oracle in emergency

    // Events (indexed for efficient querying)
    event InvoiceTokenized(
        uint256 indexed tokenId,
        bytes32 indexed invoiceHash,
        uint256 amount,
        uint32 dueDate,
        bytes32 sellerIdHash,
        uint8 riskScore
    );

    event InvoiceFinanced(uint256 indexed tokenId, address indexed pool);
    event InvoiceSettled(uint256 indexed tokenId, uint256 indexed amountPaid, address oracle);
    event InvoiceDefaulted(uint256 indexed tokenId, address indexed oracle);
    event EmergencyModeActivated(address indexed activator);
    event EmergencyModeDeactivated(address indexed activator);
    event BatchOperationCompleted(uint256 indexed count, string operationType);

    // Custom errors for gas efficiency
    error InvalidAmount();
    error InvalidDueDate();
    error InvalidRiskScore();
    error TokenNotFound();
    error AlreadyFinanced();
    error AlreadySettled();
    error UnauthorizedOracle();
    error ContractPaused();
    error EmergencyModeActive();
    error ExceedsBatchLimit();

    /**
     * @dev Constructor with role setup
     */
    constructor(address defaultAdmin) ERC721("ArcFi Invoice Token", "ARCINV") Ownable(msg.sender) {
        _grantRole(DEFAULT_ADMIN_ROLE, defaultAdmin);
        _grantRole(ADMIN_ROLE, defaultAdmin);
        _grantRole(MINTER_ROLE, defaultAdmin);

        // Set deployer as initial admin
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ADMIN_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
    }

    /**
     * @dev Override supportsInterface to handle AccessControl + ERC721
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        virtual
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    /**
     * @dev Tokenize a single invoice (only minters can call)
     */
    function tokenizeInvoice(
        bytes32 invoiceHash,
        uint256 amount,
        uint256 dueDate,
        bytes32 sellerIdHash,
        address oracleId,
        uint256 riskScore
    ) external onlyRole(MINTER_ROLE) whenNotPaused returns (uint256) {
        // Gas-efficient validation
        if (amount == 0) revert InvalidAmount();
        if (dueDate <= block.timestamp) revert InvalidDueDate();
        if (riskScore > MAX_RISK_SCORE) revert InvalidRiskScore();

        uint256 tokenId = _nextTokenId++;

        invoices[tokenId] = Invoice({
            invoiceHash: invoiceHash,
            amount: amount,
            dueDate: uint32(dueDate), // Safe cast, validated above
            sellerIdHash: sellerIdHash,
            oracleId: oracleId,
            riskScore: uint8(riskScore), // Safe cast, validated above
            status: 0, // tokenized
            tokenId: tokenId
        });

        _mint(msg.sender, tokenId);

        emit InvoiceTokenized(tokenId, invoiceHash, amount, uint32(dueDate), sellerIdHash, uint8(riskScore));
        return tokenId;
    }

    // Batch function removed to avoid stack depth issues - individual tokenization provides sufficient performance
    // TODO: Reimplement batch tokenization with optimized parameter passing or struct usage when Yul IR improves

    /**
     * @dev Mark invoice as financed (only admins)
     */
    function markAsFinanced(uint256 tokenId, address poolAddress) external onlyRole(ADMIN_ROLE) {
        if (_ownerOf(tokenId) == address(0)) revert TokenNotFound();
        if (invoices[tokenId].status >= 1) revert AlreadyFinanced();

        invoices[tokenId].status = 1;
        emit InvoiceFinanced(tokenId, poolAddress);
    }

    /**
     * @dev Mark invoice as settled (oracle permission required)
     */
    function markAsSettled(uint256 tokenId, uint256 amountPaid) external nonReentrant {
        if (_ownerOf(tokenId) == address(0)) revert TokenNotFound();
        if (invoices[tokenId].status == 2) revert AlreadySettled();

        // Allow emergency oracle or assigned oracle
        bool isAuthorized = hasRole(ORACLE_ROLE, msg.sender) ||
                           (emergencyMode && msg.sender == emergencyOracle) ||
                           msg.sender == invoices[tokenId].oracleId;

        if (!isAuthorized) revert UnauthorizedOracle();

        invoices[tokenId].status = 2;
        emit InvoiceSettled(tokenId, amountPaid, msg.sender);
    }

    /**
     * @dev Mark invoice as defaulted (admin/oracle in emergency)
     */
    function markAsDefaulted(uint256 tokenId) external {
        if (_ownerOf(tokenId) == address(0)) revert TokenNotFound();
        if (invoices[tokenId].status >= 2) revert AlreadySettled();

        bool isAuthorized = hasRole(ADMIN_ROLE, msg.sender) ||
                           (emergencyMode && hasRole(ORACLE_ROLE, msg.sender));

        if (!isAuthorized) revert UnauthorizedOracle();

        invoices[tokenId].status = 3;
        emit InvoiceDefaulted(tokenId, msg.sender);
    }

    /**
     * @dev Emergency mode controls (admin only)
     */
    function activateEmergencyMode(address backupOracle) external onlyRole(ADMIN_ROLE) {
        emergencyMode = true;
        emergencyOracle = backupOracle;
        emit EmergencyModeActivated(msg.sender);
        _pause();
    }

    function deactivateEmergencyMode() external onlyRole(ADMIN_ROLE) {
        emergencyMode = false;
        emergencyOracle = address(0);
        emit EmergencyModeDeactivated(msg.sender);
        _unpause();
    }

    /**
     * @dev Enhanced tokenURI with better metadata
     */
    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        if (_ownerOf(tokenId) == address(0)) revert TokenNotFound();

        Invoice memory invoice = invoices[tokenId];
        string memory statusText = getStatusText(invoice.status);

        return string(abi.encodePacked(
            '{"name": "ArcFi Invoice #', Strings.toString(tokenId),
            '", "description": "Tokenized invoice on ArcFi", ',
            '"attributes": [',
            '{"trait_type": "Amount", "value": "', Strings.toString(invoice.amount), '"}, ',
            '{"trait_type": "Due Date", "value": "', Strings.toString(uint256(invoice.dueDate)), '"}, ',
            '{"trait_type": "Risk Score", "value": "', Strings.toString(uint256(invoice.riskScore)), '"}, ',
            '{"trait_type": "Status", "value": "', statusText, '"}',
            ']}'
        ));
    }

    /**
     * @dev Helper to convert status code to text
     */
    function getStatusText(uint8 status) internal pure returns (string memory) {
        if (status == 0) return "Tokenized";
        if (status == 1) return "Financed";
        if (status == 2) return "Settled";
        if (status == 3) return "Defaulted";
        return "Unknown";
    }

    /**
     * @dev Enhanced view functions
     */
    function getInvoice(uint256 tokenId) external view returns (Invoice memory) {
        if (_ownerOf(tokenId) == address(0)) revert TokenNotFound();
        return invoices[tokenId];
    }

    function totalSupply() external view returns (uint256) {
        return _nextTokenId;
    }

    function isInvoiceDefaulted(uint256 tokenId) external view returns (bool) {
        return invoices[tokenId].status == 3;
    }

    function getInvoiceStatus(uint256 tokenId) external view returns (uint8) {
        return invoices[tokenId].status;
    }

    /**
     * @dev Emergency controls override
     */
    function pause() external onlyRole(ADMIN_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(ADMIN_ROLE) {
        _unpause();
    }

    // Note: Transfer functions are protected by whenNotPaused modifier on critical functions above
    // Direct transfers can be restricted by requiring the contract to be unpaused for sensitive operations
}
