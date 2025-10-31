// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/**
 * @title OracleGateway
 * @dev Enhanced gateway contract for managing oracle attestations in the ArcFi platform
 * Features enterprise-grade security with role-based access controls, emergency circuits,
 * and advanced reputation management
 */
contract OracleGateway is Ownable, AccessControl, Pausable, ReentrancyGuard {
    using ECDSA for bytes32;
    using MessageHashUtils for bytes32;

    // Role definitions for access control
    bytes32 public constant ORACLE_MANAGER_ROLE = keccak256("ORACLE_MANAGER_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");

    // Constants for gas optimization and security
    uint256 private constant MAX_REPUTATION_SCORE = 1000; // Precision to 0.1 points
    uint256 private constant BASE_REPUTATION = 800; // 80.0 starting reputation
    uint256 private constant MAX_CONFIDENCE_PENALTY = 300; // Max reputation penalty
    uint256 private constant MIN_CONFIDENCE_THRESHOLD = 500; // Minimum required reputation
    uint256 private constant REPUTATION_DECAY_RATE = 1; // Reputation decay per day
    uint256 private constant SECONDS_PER_DAY = 86400;

    // Circuit breaker and emergency controls
    bool public circuitBreakerActive;
    bool public emergencyMode;
    address public emergencyOracle; // Backup oracle for emergencies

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

    // Enhanced events for better monitoring
    event OracleRegistered(address indexed oracleAddr, string name, address indexed registeredBy);
    event OracleActivated(address indexed oracleAddr, address indexed activatedBy);
    event OracleDeactivated(address indexed oracleAddr, address indexed deactivatedBy);
    event OracleReputationUpdated(address indexed oracleAddr, uint256 oldReputation, uint256 newReputation);
    event AttestationSubmitted(bytes32 indexed attestationId, bytes32 indexed invoiceId, uint256 amountPaid, address indexed oracle);
    event AttestationVerified(bytes32 indexed attestationId, address indexed verifier, uint256 amountPaid);
    event AttestationUsed(bytes32 indexed attestationId, address indexed user);
    event EmergencyModeActivated(address indexed activator);
    event EmergencyModeDeactivated(address indexed activator);
    event CircuitBreakerActivated(address indexed activator);
    event CircuitBreakerDeactivated(address indexed activator);
    event EmergencyOracleSet(address indexed oldOracle, address indexed newOracle);

    // Custom errors for gas efficiency
    error ContractPaused();
    error CircuitBreakerActive();
    error EmergencyModeRequired();
    error InvalidOracleAddress();
    error OracleAlreadyRegistered();
    error OracleNotActive();
    error OracleAlreadyActive();
    error InvalidReputationScore();
    error ReputationBelowMinimum();
    error AttestationAlreadyExists();
    error AttestationAlreadyUsed();
    error AttestationInvalid();
    error InvalidSignature();
    error AmountMustBePositive();
    error OnlyAuthorizedOracle();
    error OracleBlacklisted();

    // Oracle blacklist for security
    mapping(address => bool) public oracleBlacklist;

    /**
     * @dev Enhanced constructor with role initialization
     */
    constructor() Ownable(msg.sender) {
        // Initialize access control roles
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(ORACLE_MANAGER_ROLE, msg.sender);
        _grantRole(AUDITOR_ROLE, msg.sender);
        _grantRole(EMERGENCY_ROLE, msg.sender);

        // Grant oracle manager role to owner for initial setup
        _setRoleAdmin(ORACLE_MANAGER_ROLE, DEFAULT_ADMIN_ROLE);
    }

    /**
     * @dev Enhanced oracle registration with comprehensive validation
     * @param oracleAddr Address of the oracle
     * @param name Human-readable name
     * @param endpoint API endpoint
     */
    function registerOracle(
        address oracleAddr,
        string memory name,
        string memory endpoint
    ) external onlyRole(ORACLE_MANAGER_ROLE) whenNotPaused {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (oracleAddr == address(0)) revert InvalidOracleAddress();
        if (oracleBlacklist[oracleAddr]) revert OracleBlacklisted();
        if (oracles[oracleAddr].isActive) revert OracleAlreadyRegistered();

        oracles[oracleAddr] = Oracle({
            addr: oracleAddr,
            name: name,
            endpoint: endpoint,
            isActive: true,
            reputation: BASE_REPUTATION // Enhanced precision reputation
        });

        oracleList.push(oracleAddr);
        emit OracleRegistered(oracleAddr, name, msg.sender);
    }

    /**
     * @dev Enhanced oracle deactivation with access controls
     * @param oracleAddr Address of the oracle to deactivate
     */
    function deactivateOracle(address oracleAddr) external onlyRole(ORACLE_MANAGER_ROLE) whenNotPaused {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (!oracles[oracleAddr].isActive) revert OracleNotActive();

        oracles[oracleAddr].isActive = false;
        emit OracleDeactivated(oracleAddr, msg.sender);
    }

    /**
     * @dev Enhanced oracle reactivation with validation
     * @param oracleAddr Address of the oracle to activate
     */
    function activateOracle(address oracleAddr) external onlyRole(ORACLE_MANAGER_ROLE) whenNotPaused {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (oracles[oracleAddr].addr == address(0)) revert InvalidOracleAddress();
        if (oracles[oracleAddr].isActive) revert OracleAlreadyActive();
        if (oracleBlacklist[oracleAddr]) revert OracleBlacklisted();

        oracles[oracleAddr].isActive = true;
        emit OracleActivated(oracleAddr, msg.sender);
    }

    /**
     * @dev Automated reputation adjustment based on performance
     * @param oracleAddr Oracle address
     * @param success True if attestation was successfully verified and used
     */
    function adjustReputation(address oracleAddr, bool success) external onlyRole(AUDITOR_ROLE) {
        if (!oracles[oracleAddr].isActive) revert OracleNotActive();

        uint256 currentReputation = oracles[oracleAddr].reputation;

        if (success) {
            // Increase reputation for successful attestations (up to 10 points)
            uint256 reward = currentReputation < MAX_REPUTATION_SCORE - 10 ? currentReputation + 10 : MAX_REPUTATION_SCORE;
            oracles[oracleAddr].reputation = reward;
        } else {
            // Decrease reputation for failed attestations (20 point penalty)
            if (currentReputation >= 20) {
                oracles[oracleAddr].reputation = currentReputation - 20;
                // Check if reputation drops below minimum threshold
                if (oracles[oracleAddr].reputation < MIN_CONFIDENCE_THRESHOLD) {
                    // Auto-deactivate oracle if reputation is too low
                    oracles[oracleAddr].isActive = false;
                    emit OracleDeactivated(oracleAddr, address(this));
                }
            }
        }
    }

    /**
     * @dev Update oracle reputation
     * @param oracleAddr Oracle address
     * @param newReputation New reputation score (0-100)
     */
    function updateOracleReputation(address oracleAddr, uint256 newReputation) external onlyRole(AUDITOR_ROLE) {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (!oracles[oracleAddr].isActive) revert OracleNotActive();
        if (newReputation > MAX_REPUTATION_SCORE) revert InvalidReputationScore();

        uint256 oldReputation = oracles[oracleAddr].reputation;
        oracles[oracleAddr].reputation = newReputation;

        emit OracleReputationUpdated(oracleAddr, oldReputation, newReputation);
    }

    /**
     * @dev Enhanced attestation submission with security validations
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
    ) external nonReentrant whenNotPaused returns (bytes32) {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (!oracles[msg.sender].isActive) revert OnlyAuthorizedOracle();
        if (oracleBlacklist[msg.sender]) revert OracleBlacklisted();
        if (oracles[msg.sender].reputation < MIN_CONFIDENCE_THRESHOLD) revert ReputationBelowMinimum();
        if (amountPaid == 0) revert AmountMustBePositive();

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

        if (signer != msg.sender) revert InvalidSignature();

        // Check for duplicate attestations (prevent double-submission)
        bytes32 attestationId = keccak256(abi.encodePacked(
            invoiceId,
            msg.sender,
            block.timestamp,
            signature
        ));

        if (attestations[attestationId].used) revert AttestationAlreadyExists();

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

        emit AttestationSubmitted(attestationId, invoiceId, amountPaid, msg.sender);
        return attestationId;
    }

    /**
     * @dev Enhanced attestation verification with security checks
     * @param attestationId The attestation to verify
     * @return invoiceId The invoice that was paid
     * @return amountPaid Amount that was paid
     */
    function verifyAndUseAttestation(bytes32 attestationId) external nonReentrant whenNotPaused returns (bytes32, uint256) {
        if (circuitBreakerActive) revert CircuitBreakerActive();

        Attestation storage attestation = attestations[attestationId];
        if (attestation.used) revert AttestationAlreadyUsed();
        if (!oracles[attestation.oracleAddr].isActive) revert OnlyAuthorizedOracle();
        if (oracleBlacklist[attestation.oracleAddr]) revert OracleBlacklisted();

        // Mark as used first to prevent reentrancy
        attestation.used = true;

        // Emit events
        emit AttestationUsed(attestationId, msg.sender);
        emit AttestationVerified(attestationId, msg.sender, attestation.amountPaid);

        // Inline reputation adjustment for successful usage
        uint256 currentReputation = oracles[attestation.oracleAddr].reputation;
        if (currentReputation < MAX_REPUTATION_SCORE - 10) {
            oracles[attestation.oracleAddr].reputation = currentReputation + 10;
        } else {
            oracles[attestation.oracleAddr].reputation = MAX_REPUTATION_SCORE;
        }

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
        emit OracleDeactivated(oracleAddr, msg.sender);
    }

    /**
     * @dev Enhanced oracle self-update with security checks
     * Allows oracles to update their endpoint URL
     */
    function updateOracleEndpoint(string memory newEndpoint) external whenNotPaused {
        if (circuitBreakerActive) revert CircuitBreakerActive();
        if (!oracles[msg.sender].isActive) revert OnlyAuthorizedOracle();
        if (oracleBlacklist[msg.sender]) revert OracleBlacklisted();

        oracles[msg.sender].endpoint = newEndpoint;
    }

    // ===========================================
    // EMERGENCY CONTROLS & SECURITY FUNCTIONS
    // ===========================================

    /**
     * @dev Activate emergency mode (only emergency role)
     * Enables fallback oracle operations and bypasses some restrictions
     */
    function activateEmergencyMode() external onlyRole(EMERGENCY_ROLE) {
        emergencyMode = true;
        emit EmergencyModeActivated(msg.sender);
    }

    /**
     * @dev Deactivate emergency mode
     */
    function deactivateEmergencyMode() external onlyRole(EMERGENCY_ROLE) {
        emergencyMode = false;
        emergencyOracle = address(0);
        emit EmergencyModeDeactivated(msg.sender);
    }

    /**
     * @dev Set emergency backup oracle
     * @param backupOracle Address of emergency oracle
     */
    function setEmergencyOracle(address backupOracle) external onlyRole(EMERGENCY_ROLE) {
        if (backupOracle == address(0)) revert InvalidOracleAddress();

        address oldOracle = emergencyOracle;
        emergencyOracle = backupOracle;

        emit EmergencyOracleSet(oldOracle, backupOracle);
    }

    /**
     * @dev Submit attestation in emergency mode (simplified)
     * @param invoiceId Invoice identifier
     * @param amountPaid Amount that was paid
     * @return attestationId Unique identifier
     */
    function submitEmergencyAttestation(bytes32 invoiceId, uint256 amountPaid) external returns (bytes32) {
        if (!emergencyMode) revert EmergencyModeRequired();
        if (msg.sender != emergencyOracle && !hasRole(EMERGENCY_ROLE, msg.sender)) revert OnlyAuthorizedOracle();
        if (amountPaid == 0) revert AmountMustBePositive();

        bytes32 attestationId = keccak256(abi.encodePacked(
            invoiceId,
            msg.sender,
            "emergency",
            block.timestamp
        ));

        // Store simplified emergency attestation
        attestations[attestationId] = Attestation({
            invoiceId: invoiceId,
            amountPaid: amountPaid,
            timestamp: block.timestamp,
            paymentProof: keccak256("emergency"),
            oracleAddr: msg.sender,
            signature: "", // No signature in emergency mode
            used: false
        });

        emit AttestationSubmitted(attestationId, invoiceId, amountPaid, msg.sender);
        return attestationId;
    }

    /**
     * @dev Activate circuit breaker (only emergency role)
     * Completely halts all contract operations
     */
    function activateCircuitBreaker() external onlyRole(EMERGENCY_ROLE) {
        circuitBreakerActive = true;
        _pause();
        emit CircuitBreakerActivated(msg.sender);
    }

    /**
     * @dev Deactivate circuit breaker
     */
    function deactivateCircuitBreaker() external onlyRole(EMERGENCY_ROLE) {
        circuitBreakerActive = false;
        _unpause();
        emit CircuitBreakerDeactivated(msg.sender);
    }

    // ===========================================
    // ORACLE BLACKLIST MANAGEMENT
    // ===========================================

    /**
     * @dev Add oracle to blacklist (only emergency role)
     * @param oracleAddr Address to blacklist
     */
    function blacklistOracle(address oracleAddr) external onlyRole(EMERGENCY_ROLE) {
        oracleBlacklist[oracleAddr] = true;

        // Deactivate if currently active
        if (oracles[oracleAddr].isActive) {
            oracles[oracleAddr].isActive = false;
            emit OracleDeactivated(oracleAddr, msg.sender);
        }
    }

    /**
     * @dev Remove oracle from blacklist
     * @param oracleAddr Address to remove from blacklist
     */
    function unblacklistOracle(address oracleAddr) external onlyRole(EMERGENCY_ROLE) {
        oracleBlacklist[oracleAddr] = false;
    }

    // ===========================================
    // REPUTATION DECAY & MONITORING
    // ===========================================

    /**
     * @dev Apply reputation decay to all oracles (gas intensive - call periodically)
     * Gradual reputation decrease over time to encourage active participation
     */
    function applyReputationDecay() external onlyRole(AUDITOR_ROLE) {
        for (uint256 i = 0; i < oracleList.length; i++) {
            address oracleAddr = oracleList[i];

            if (oracles[oracleAddr].isActive && oracles[oracleAddr].reputation > REPUTATION_DECAY_RATE) {
                uint256 oldReputation = oracles[oracleAddr].reputation;
                oracles[oracleAddr].reputation -= REPUTATION_DECAY_RATE;

                emit OracleReputationUpdated(oracleAddr, oldReputation, oracles[oracleAddr].reputation);
            }
        }
    }

    // ===========================================
    // ADMINISTRATIVE CONTROLS
    // ===========================================

    /**
     * @dev Emergency pause (only emergency role)
     */
    function emergencyPause() external onlyRole(EMERGENCY_ROLE) {
        _pause();
    }

    /**
     * @dev Emergency unpause
     */
    function emergencyUnpause() external onlyRole(EMERGENCY_ROLE) {
        _unpause();
    }

    /**
     * @dev Bulk deactivate oracles by reputation threshold
     * @param minReputation Minimum reputation required to stay active
     */
    function bulkDeactivateLowReputation(uint256 minReputation) external onlyRole(AUDITOR_ROLE) {
        for (uint256 i = 0; i < oracleList.length; i++) {
            address oracleAddr = oracleList[i];

            if (oracles[oracleAddr].isActive && oracles[oracleAddr].reputation < minReputation) {
                oracles[oracleAddr].isActive = false;
                emit OracleDeactivated(oracleAddr, msg.sender);
            }
        }
    }

    // ===========================================
    // VIEW FUNCTIONS & MONITORING
    // ===========================================

    /**
     * @dev Get oracle health status
     * @param oracleAddr Oracle address
     * @return isActive Whether oracle is active
     * @return reputation Current reputation score
     * @return isBlacklisted Whether oracle is blacklisted
     * @return isEmergencyOracle Whether this is the emergency oracle
     */
    function getOracleStatus(address oracleAddr) external view returns (
        bool isActive,
        uint256 reputation,
        bool isBlacklisted,
        bool isEmergencyOracle
    ) {
        return (
            oracles[oracleAddr].isActive,
            oracles[oracleAddr].reputation,
            oracleBlacklist[oracleAddr],
            emergencyOracle == oracleAddr
        );
    }

    /**
     * @dev Get contract health status
     * @return isPaused Whether contract is paused
     * @return circuitBreaker Active circuit breaker status
     * @return emergency Active emergency mode status
     * @return totalOracles Total registered oracles
     * @return activeOracles Currently active oracles
     */
    function getContractHealth() external view returns (
        bool isPaused,
        bool circuitBreaker,
        bool emergency,
        uint256 totalOracles,
        uint256 activeOracles
    ) {
        uint256 activeCount = 0;
        for (uint256 i = 0; i < oracleList.length; i++) {
            if (oracles[oracleList[i]].isActive) {
                activeCount++;
            }
        }

        return (
            paused(),
            circuitBreakerActive,
            emergencyMode,
            oracleList.length,
            activeCount
        );
    }

    /**
     * @dev Check if attestation can be trusted based on oracle reputation
     * @param attestationId The attestation to check
     * @param minReputation Minimum reputation required
     * @return isTrusted Whether the attestation meets trust criteria
     */
    function isAttestationTrusted(bytes32 attestationId, uint256 minReputation) external view returns (bool) {
        Attestation memory attestation = attestations[attestationId];

        if (attestation.used || !oracles[attestation.oracleAddr].isActive) {
            return false;
        }

        if (oracleBlacklist[attestation.oracleAddr]) {
            return false;
        }

        return oracles[attestation.oracleAddr].reputation >= minReputation;
    }

    /**
     * @dev Override supportsInterface for AccessControl + Pausable integration
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        virtual
        override(AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
