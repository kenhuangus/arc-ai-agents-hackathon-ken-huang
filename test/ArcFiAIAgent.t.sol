// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "forge-std/Test.sol";
import "../src/InvoiceToken.sol";
import "../src/InvoicePool.sol";
import "../src/OracleGateway.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

// Mock USDC for testing
contract MockUSDC is ERC20 {
    constructor() ERC20("USD Coin", "USDC") {
        _mint(msg.sender, 1000000 * 10**6); // 1M USDC
    }

    function decimals() public pure override returns (uint8) {
        return 6;
    }

    function mint(address to, uint256 amount) public {
        _mint(to, amount);
    }
}

contract ArcFiAIAgentTest is Test {
    InvoiceToken public invoiceToken;
    InvoicePool public invoicePool;
    OracleGateway public oracleGateway;
    MockUSDC public mockUSDC;

    address public owner = address(1);
    address public seller = address(2);
    address public buyer = address(3);
    address public investor1 = address(4);
    address public investor2 = address(5);
    address public aiAgent = address(6);

    // AI Agent roles for access control testing
    bytes32 public constant ORACLE_MANAGER_ROLE = keccak256("ORACLE_MANAGER_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");

    uint256 public constant INVOICE_AMOUNT = 50000 * 10**6; // 50,000 USDC
    uint256 public constant FUNDING_GOAL = 40000 * 10**6;  // 40,000 USDC

    function setUp() public {
        vm.startPrank(owner);

        // Deploy contracts
        invoiceToken = new InvoiceToken(owner);
        mockUSDC = new MockUSDC();

        // Deploy OracleGateway with enhanced security
        oracleGateway = new OracleGateway();

        // Deploy InvoicePool (needs different constructor parameters)
        // Skip pool deployment for now, focus on other tests

        // Setup roles for AI agent
        oracleGateway.grantRole(ORACLE_MANAGER_ROLE, aiAgent);
        oracleGateway.grantRole(AUDITOR_ROLE, aiAgent);
        oracleGateway.grantRole(EMERGENCY_ROLE, aiAgent);

        // Fund test accounts
        mockUSDC.mint(seller, INVOICE_AMOUNT);
        mockUSDC.mint(investor1, FUNDING_GOAL / 2);
        mockUSDC.mint(investor2, FUNDING_GOAL / 2);
        mockUSDC.mint(aiAgent, 100000 * 10**6); // 100K USDC for AI agent

        vm.stopPrank();
    }

    // ====================
    // ENHANCED ORACLE GATEWAY SECURITY TESTS
    // ====================

    function testEnhancedOracleRegistration() public {
        vm.startPrank(aiAgent);

        // Register new oracle with AI agent
        address newOracle = address(7);
        oracleGateway.registerOracle(
            newOracle,
            "AI-Oracle-1",
            "https://api.ai-oracle-1.com"
        );

        // Verify oracle is registered and active (getOracleStatus returns 4 values)
        (bool isActive, uint256 reputation, bool isBlacklisted, bool isEmergencyOracle) = oracleGateway.getOracleStatus(newOracle);
        assertTrue(isActive, "Oracle should be active after registration");
        assertFalse(isEmergencyOracle, "Regular oracle should not be emergency oracle");
        assertFalse(isBlacklisted, "Oracle should not be blacklisted");
        assertGt(reputation, 0, "Oracle should have positive reputation");

        vm.stopPrank();
    }

    function testOracleBlacklistFunctionality() public {
        vm.startPrank(aiAgent);

        address testOracle = address(8);

        // Register oracle
        oracleGateway.registerOracle(testOracle, "Test Oracle", "https://test.com");

        // Verify active
        (bool isActive, , bool isBlacklisted,) = oracleGateway.getOracleStatus(testOracle);
        assertTrue(isActive, "Oracle should be active initially");
        assertFalse(isBlacklisted, "Oracle should not be blacklisted initially");

        // Blacklist oracle (Emergency role)
        oracleGateway.blacklistOracle(testOracle);

        // Verify blacklisted and deactivated
        (bool stillActive, , bool isBlacklistedNow,) = oracleGateway.getOracleStatus(testOracle);
        assertFalse(stillActive, "Oracle should be deactivated when blacklisted");
        assertTrue(isBlacklistedNow, "Oracle should be marked as blacklisted");

        vm.stopPrank();
    }

    function testReputationManagement() public {
        vm.startPrank(aiAgent);

        address testOracle = address(9);
        oracleGateway.registerOracle(testOracle, "Reputation Test Oracle", "https://reputation.com");

        // Update reputation
        oracleGateway.updateOracleReputation(testOracle, 900); // 90.0 score

        // Verify reputation updated (4 values returned: isActive, reputation, isBlacklisted, isEmergencyOracle)
        (, uint256 reputation, ,) = oracleGateway.getOracleStatus(testOracle);
        assertEq(reputation, 900, "Reputation should be updated to 900");

        vm.stopPrank();
    }

    function testEmergencyControls() public {
        vm.startPrank(aiAgent);

        // Test emergency mode activation
        oracleGateway.activateEmergencyMode();
        bool emergencyMode = oracleGateway.emergencyMode();
        assertTrue(emergencyMode, "Emergency mode should be activated");

        // Set emergency oracle
        address emergencyOracle = address(10);
        oracleGateway.setEmergencyOracle(emergencyOracle);

        (,,, bool isEmergencyOracle) = oracleGateway.getOracleStatus(emergencyOracle);
        assertTrue(isEmergencyOracle, "Oracle should be set as emergency oracle");
        vm.stopPrank();

        // Switch to emergency oracle for attestation test
        vm.startPrank(emergencyOracle);

        // Test submitting emergency attestation
        bytes32 invoiceId = keccak256("emergency-invoice");
        oracleGateway.submitEmergencyAttestation(invoiceId, 1000 * 10**6);

        // Verify emergency attestation exists and can be verified
        (bytes32 returnedInvoiceId, uint256 amount) = oracleGateway.verifyAndUseAttestation(
            keccak256(abi.encodePacked(invoiceId, emergencyOracle, "emergency", block.timestamp))
        );
        assertEq(uint256(returnedInvoiceId), uint256(invoiceId), "Emergency attestation should work");

        vm.stopPrank();
    }

    function testCircuitBreakerSystem() public {
        vm.startPrank(aiAgent);

        // Activate circuit breaker
        oracleGateway.activateCircuitBreaker();
        bool circuitActive = oracleGateway.circuitBreakerActive();
        assertTrue(circuitActive, "Circuit breaker should be active");

        // Verify operations are blocked (circuit breaker also pauses the contract)
        vm.expectRevert("EnforcedPause()");
        oracleGateway.registerOracle(address(11), "Blocked Oracle", "https://blocked.com");

        // Deactivate circuit breaker
        oracleGateway.deactivateCircuitBreaker();
        bool circuitStillActive = oracleGateway.circuitBreakerActive();
        assertFalse(circuitStillActive, "Circuit breaker should be deactivated");

        vm.stopPrank();
    }

    // ====================
    // AI WALLET SECURITY TESTS (Placeholder)
    // ====================

    function testAIAgentWalletCircuitBreakers() public {
        // This would test the AI wallet's circuit breaker functionality
        // Since the wallet is implemented in TypeScript, these tests would be
        // integration tests in the backend test suite
    }

    // ====================
    // REPUTATION MANAGEMENT TESTS
    // ====================

    function testBulkReputationManagement() public {
        vm.startPrank(aiAgent);

        // Create multiple oracles with varying reputations
        address oracle1 = address(11);
        address oracle2 = address(12);
        address oracle3 = address(13);

        oracleGateway.registerOracle(oracle1, "Oracle1", "https://1.com");
        oracleGateway.registerOracle(oracle2, "Oracle2", "https://2.com");
        oracleGateway.registerOracle(oracle3, "Oracle3", "https://3.com");

        // Set reputations
        oracleGateway.updateOracleReputation(oracle1, 950); // High
        oracleGateway.updateOracleReputation(oracle2, 600); // Medium
        oracleGateway.updateOracleReputation(oracle3, 300); // Low

        // Bulk deactivate low reputation oracles
        oracleGateway.bulkDeactivateLowReputation(500);

        // Verify results
        (bool oracle1Active, , , ) = oracleGateway.getOracleStatus(oracle1);
        (bool oracle2Active, , , ) = oracleGateway.getOracleStatus(oracle2);
        (bool oracle3Active, , , ) = oracleGateway.getOracleStatus(oracle3);

        assertTrue(oracle1Active, "High reputation oracle should remain active");
        assertTrue(oracle2Active, "Medium reputation oracle should remain active");
        assertFalse(oracle3Active, "Low reputation oracle should be deactivated");

        vm.stopPrank();
    }

    function testReputationDecaySystem() public {
        vm.startPrank(aiAgent);

        // Create oracle and set high reputation
        address testOracle = address(15);
        oracleGateway.registerOracle(testOracle, "Reputation Test", "https://test.com");
        oracleGateway.updateOracleReputation(testOracle, 1000); // Max reputation

        (, uint256 initialReputation, , ) = oracleGateway.getOracleStatus(testOracle);
        assertEq(initialReputation, 1000, "Initial reputation should be 1000");

        // Apply reputation decay
        oracleGateway.applyReputationDecay();

        // Verify reputation decayed (should decrease by REPUTATION_DECAY_RATE = 1)
        (, uint256 decayedReputation, , ) = oracleGateway.getOracleStatus(testOracle);
        assertEq(decayedReputation, 999, "Reputation should decay by 1 point");

        vm.stopPrank();
    }

    // ====================
    // SYSTEM HEALTH TESTS
    // ====================

    function testSystemHealthMonitoring() public {
        vm.startPrank(aiAgent);

        // Register a few oracles
        oracleGateway.registerOracle(address(16), "Oracle4", "https://4.com");
        oracleGateway.registerOracle(address(17), "Oracle5", "https://5.com");

        // Check system health
        (bool isPaused, bool circuitBreaker, bool emergency, uint256 totalOracles, uint256 activeOracles) = oracleGateway.getContractHealth();

        assertFalse(isPaused, "System should not be paused initially");
        assertFalse(circuitBreaker, "Circuit breaker should not be active");
        assertFalse(emergency, "Emergency mode should not be active");
        assertEq(totalOracles, 2, "Should have 2 total oracles");
        assertEq(activeOracles, 2, "Should have 2 active oracles");

        vm.stopPrank();
    }
}
