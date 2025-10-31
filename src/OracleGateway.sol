// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/**
 * @title OracleGateway
 * @dev Gateway contract for managing oracle attestations in the ArcFi platform
 * Handles cryptographically signed payment confirmations and settlement proofs
 */
contract OracleGateway is Ownable {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    // Attestation structure
    struct Attestation {
        bytes32 invoiceId;         // Invoice identifier (hash)
        uint256 amountPaid;        // Amount actually paid
        uint256 timestamp;         // Unix timestamp of payment
        bytes32 paymentProof;      // Additional payment proof (optional)
        address oracleAddr;        // Oracle that created attestation
        bytes signature;           // Cryptographic signature
        bool used;                // Whether attestation has been used
    }

    // Oracle registration
    struct Oracle {
        address addr;             // Oracle's Ethereum address
        string name;              // Human-readable name
        string endpoint;          // API endpoint for oracle service
        bool isActive;            // Whether oracle is active
        uint256 reputation;       // Reputation score (0-100)
    }

    // State variables
    mapping(address => Oracle) public oracles;
    mapping(bytes32 => Attestation) public attestations;
    mapping(bytes32 => bool) public processedAttestations; // Prevent double-processing

    address[] public oracleList;

    // Events
    event OracleRegistered(address indexed oracleAddr, string name);
    event OracleActivated(address indexed oracleAddr);
    event OracleDeactivated(address indexed oracleAddr);
    event AttestationSubmitted(bytes32 indexed attestationId, bytes32 indexed invoiceId, uint256 amountPaid);
    event AttestationVerified(bytes32 indexed attestationId, address indexed verifier);

    /**
     * @dev Constructor initializes the oracle gateway
     */
    constructor() Ownable(msg.sender) {}

    /**
     * @dev Register a new oracle
     * @param oracleAddr Address of the oracle
     * @param name Human-readable name
     * @param endpoint API endpoint
     */
    function registerOracle(
        address oracleAddr,
        string memory name,
        string memory endpoint
    ) external onlyOwner {
        require(oracleAddr != address(0), "Invalid oracle address");
        require(!oracles[oracleAddr].isActive, "Oracle already registered");

        oracles[oracleAddr] = Oracle({
            addr: oracleAddr,
            name: name,
            endpoint: endpoint,
            isActive: true,
            reputation: 80 // Default reputation
        });

        oracleList.push(oracleAddr);
        emit OracleRegistered(oracleAddr, name);
    }

    /**
     * @dev Deactivate an oracle
     * @param oracleAddr Address of the oracle to deactivate
     */
    function deactivateOracle(address oracleAddr) external onlyOwner {
        require(oracles[oracleAddr].isActive, "Oracle not active");
        oracles[oracleAddr].isActive = false;
        emit OracleDeactivated(oracleAddr);
    }

    /**
     * @dev Reactivate an oracle
     * @param oracleAddr Address of the oracle to activate
     */
    function activateOracle(address oracleAddr) external onlyOwner {
        require(oracles[oracleAddr].addr != address(0), "Oracle not registered");
        oracles[oracleAddr].isActive = true;
        emit OracleActivated(oracleAddr);
    }

    /**
     * @dev Update oracle reputation
     * @param oracleAddr Oracle address
     * @param newReputation New reputation score (0-100)
     */
    function updateOracleReputation(address oracleAddr, uint256 newReputation) external onlyOwner {
        require(oracles[oracleAddr].isActive, "Oracle not active");
        require(newReputation <= 100, "Reputation must be 0-100");
        oracles[oracleAddr].reputation = newReputation;
    }

    /**
     * @dev Submit a payment attestation (signed by oracle)
     * @param invoiceId Invoice identifier
     * @param amountPaid Amount that was paid
     * @param paymentTimestamp When the payment occurred
     * @param paymentProof Additional proof data
     * @param signature Cryptographic signature from oracle
     * @return attestationId Unique identifier for this attestation
     */
    function submitAttestation(
        bytes32 invoiceId,
        uint256 amountPaid,
        uint256 paymentTimestamp,
        bytes32 paymentProof,
        bytes memory signature
    ) external returns (bytes32) {
        require(oracles[msg.sender].isActive, "Only active oracles can submit attestations");
        require(amountPaid > 0, "Amount paid must be > 0");

        // Create attestation message for verification - must match test structure
        bytes32 message = keccak256(abi.encode(
            "ArcFi Attestation",
            invoiceId,
            amountPaid,
            paymentTimestamp,
            paymentProof,
            address(this),
            block.chainid
        ));

        bytes32 ethSignedMessage = message.toEthSignedMessageHash();
        address signer = ethSignedMessage.recover(signature);

        require(signer == msg.sender, "Invalid signature");

        // Generate attestation ID
        bytes32 attestationId = keccak256(abi.encodePacked(
            invoiceId,
            msg.sender,
            block.timestamp,
            signature
        ));

        require(!attestations[attestationId].used, "Attestation already exists");

        // Store attestation
        attestations[attestationId] = Attestation({
            invoiceId: invoiceId,
            amountPaid: amountPaid,
            timestamp: paymentTimestamp,
            paymentProof: paymentProof,
            oracleAddr: msg.sender,
            signature: signature,
            used: false
        });

        emit AttestationSubmitted(attestationId, invoiceId, amountPaid);
        return attestationId;
    }

    /**
     * @dev Verify and mark attestation as used
     * @param attestationId The attestation to verify
     * @return invoiceId The invoice that was paid
     * @return amountPaid Amount that was paid
     */
    function verifyAndUseAttestation(bytes32 attestationId) external returns (bytes32, uint256) {
        Attestation storage attestation = attestations[attestationId];
        require(!attestation.used, "Attestation already used");
        require(oracles[attestation.oracleAddr].isActive, "Oracle not active");

        // Mark as used
        attestation.used = true;

        emit AttestationVerified(attestationId, msg.sender);

        return (attestation.invoiceId, attestation.amountPaid);
    }

    /**
     * @dev Check if an attestation is valid and unused
     * @param attestationId The attestation ID to check
     * @return isValid Whether the attestation is valid and unused
     */
    function isAttestationValid(bytes32 attestationId) external view returns (bool) {
        Attestation memory attestation = attestations[attestationId];
        if (attestation.used) return false;
        if (!oracles[attestation.oracleAddr].isActive) return false;

        // Re-verify signature - must match test structure
        bytes32 message = keccak256(abi.encode(
            "ArcFi Attestation",
            attestation.invoiceId,
            attestation.amountPaid,
            attestation.timestamp,
            attestation.paymentProof,
            address(this),
            block.chainid
        ));

        bytes32 ethSignedMessage = message.toEthSignedMessageHash();
        address signer = ethSignedMessage.recover(attestation.signature);

        return signer == attestation.oracleAddr;
    }

    /**
     * @dev Get attestation details
     * @param attestationId The attestation ID
     * @return Attestation struct
     */
    function getAttestation(bytes32 attestationId) external view returns (Attestation memory) {
        return attestations[attestationId];
    }

    /**
     * @dev Get all registered oracles
     * @return Array of oracle addresses
     */
    function getAllOracles() external view returns (address[] memory) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < oracleList.length; i++) {
            if (oracles[oracleList[i]].isActive) {
                activeCount++;
            }
        }

        address[] memory activeOracles = new address[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < oracleList.length; i++) {
            if (oracles[oracleList[i]].isActive) {
                activeOracles[index] = oracleList[i];
                index++;
            }
        }

        return activeOracles;
    }

    /**
     * @dev Emergency function to invalidate all attestations from an oracle
     * @param oracleAddr Oracle address to invalidate
     */
    function emergencyInvalidateOracle(address oracleAddr) external onlyOwner {
        require(oracles[oracleAddr].isActive, "Oracle not active");

        // Mark oracle as inactive
        oracles[oracleAddr].isActive = false;

        // Note: In production, you might want to handle pending attestations
        emit OracleDeactivated(oracleAddr);
    }

    /**
     * @dev Oracle self-update endpoint function (for automated systems)
     * Allows oracles to update their endpoint URL
     */
    function updateOracleEndpoint(string memory newEndpoint) external {
        require(oracles[msg.sender].isActive, "Only active oracles can update");
        oracles[msg.sender].endpoint = newEndpoint;
    }
}
