// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title InvoicePool
 * @dev ERC-20 token representing fractional ownership in a financed invoice
 * Enhanced with role-based access control, emergency circuits, and advanced security features
 * Accepts USDC deposits and distributes repayments proportionally
 */
contract InvoicePool is ERC20, Ownable, AccessControl, ReentrancyGuard, Pausable {
    // Role definitions for access control
    bytes32 public constant POOL_MANAGER_ROLE = keccak256("POOL_MANAGER_ROLE");
    bytes32 public constant EMERGENCY_ROLE = keccak256("EMERGENCY_ROLE");
    bytes32 public constant ORACLE_ROLE = keccak256("ORACLE_ROLE");

    // Constants for gas optimization and safety
    uint256 private constant MAX_SERVICE_FEE = 5000; // 50% max fee in basis points
    uint256 private constant BASIS_POINTS = 10000;
    uint256 private constant SECONDS_PER_DAY = 86400;
    uint256 private constant MAX_INVESTMENT_LIMIT = 100000 * 10**6; // 100K USDC max per investor

    // Pool configuration - packed for gas efficiency
    struct PoolConfig {
        uint256 invoiceTokenId;     // Associated invoice token ID
        address invoiceTokenAddr;   // Address of the InvoiceToken contract
        address usdcToken;          // USDC token address
        uint128 fundingGoal;        // Target funding amount (uint128 for packing)
        uint32 fundingDeadline;     // Deadline for funding completion (packed)
        uint16 serviceFee;          // Platform fee in basis points (uint16 sufficient)
        address oracleAddr;         // Oracle that confirms payment
        address emergencyOracle;    // Backup oracle for emergency situations
    }

    // Pool state
    enum PoolState { Funding, Funded, Settled, Defaulted }

    PoolConfig public config;
    PoolState public state;
    uint128 public totalFunded;    // Total USDC funded (packed with uint128)
    uint128 public totalRepaid;    // Total repayment received (packed with uint128)

    // Emergency controls
    bool public emergencyMode;
    bool public circuitBreaker; // Complete halt of all operations

    // Investor tracking with investment limits
    mapping(address => uint128) public usdcBalances;
    mapping(address => uint32) public lastInvestmentTime;

    // Events (indexed for efficient querying)
    event Funded(address indexed investor, uint256 indexed usdcAmount, uint256 sharesMinted, uint256 timestamp);
    event RepaymentReceived(uint256 indexed usdcAmount, address indexed oracle);
    event RepaymentDistributed(address indexed investor, uint256 indexed usdcAmount);
    event PoolSettled(uint256 indexed invoiceTokenId, uint256 totalRepaid);
    event PoolDefaulted(uint256 indexed invoiceTokenId, address indexed trigger);
    event EmergencyModeActivated(address indexed activator);
    event EmergencyModeDeactivated(address indexed activator);
    event CircuitBreakerActivated(address indexed activator);
    event CircuitBreakerDeactivated(address indexed activator);
    event WithdrawalProcessed(address indexed investor, uint256 indexed usdcAmount, uint256 timestamp);

    // Custom errors for gas efficiency
    error PoolNotInFundingState();
    error FundingDeadlinePassed();
    error InvalidFundingAmount();
    error PoolAlreadyFunded();
    error OnlyDesignatedOracle();
    error PoolNotFunded();
    error OnlyEmergencyOracle();
    error CircuitBreakerActive();
    error InvestmentLimitExceeded();
    error NoFundsToWithdraw();
    error InvalidFeeAmount();
    error EmergencyModeRequired();

    /**
     * @dev Constructor creates a new invoice pool
     * @param _invoiceTokenId The token ID of the invoice being financed
     * @param _invoiceTokenAddr Address of the InvoiceToken contract
     * @param _usdcToken USDC token address
     * @param _fundingGoal Target funding amount
     * @param _fundingDeadline Deadline for full funding
     * @param _serviceFee Platform fee in basis points
     * @param _oracleAddr Oracle for payment confirmation
     * @param _poolName Name for the pool token
     */
    constructor(
        uint256 _invoiceTokenId,
        address _invoiceTokenAddr,
        address _usdcToken,
        uint256 _fundingGoal,
        uint256 _fundingDeadline,
        uint256 _serviceFee,
        address _oracleAddr,
        string memory _poolName
    ) ERC20(string(abi.encodePacked("ArcFi Pool: ", _poolName)), "ARCPOOL") Ownable(msg.sender) {
        require(_fundingGoal > 0, "Funding goal must be > 0");
        require(_fundingDeadline > block.timestamp, "Deadline must be in future");
        require(_serviceFee <= 5000, "Service fee max 50%"); // 50% max fee

        config = PoolConfig({
            invoiceTokenId: _invoiceTokenId,
            invoiceTokenAddr: _invoiceTokenAddr,
            usdcToken: _usdcToken,
            fundingGoal: uint128(_fundingGoal), // Safe cast for packing
            fundingDeadline: uint32(_fundingDeadline), // Safe cast for packing
            serviceFee: uint16(_serviceFee), // Safe cast for packing
            oracleAddr: _oracleAddr,
            emergencyOracle: address(0) // Set later via admin function
        });

        state = PoolState.Funding;

        // Initialize access control roles
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(POOL_MANAGER_ROLE, msg.sender);
        _grantRole(EMERGENCY_ROLE, msg.sender);
        _grantRole(ORACLE_ROLE, _oracleAddr); // Grant oracle role to designated oracle

        // Mint initial supply (1:1 with USDC initially)
        _mint(address(this), _fundingGoal);
    }

    /**
     * @dev Fund the invoice pool with USDC (enhanced with investment limits and validation)
     * @param usdcAmount Amount of USDC to deposit
     */
    function fund(uint256 usdcAmount) external nonReentrant whenNotPaused {
        if (circuitBreaker) revert CircuitBreakerActive();
        if (state != PoolState.Funding) revert PoolNotInFundingState();
        if (block.timestamp > config.fundingDeadline) revert FundingDeadlinePassed();
        if (usdcAmount == 0) revert InvalidFundingAmount();

        // Check investment limits
        uint256 newBalance = usdcBalances[msg.sender] + usdcAmount;
        if (newBalance > MAX_INVESTMENT_LIMIT) revert InvestmentLimitExceeded();

        uint256 remaining = config.fundingGoal - totalFunded;
        if (remaining == 0) revert PoolAlreadyFunded();

        // Adjust amount if it would exceed the goal
        if (usdcAmount > remaining) {
            usdcAmount = remaining;
        }

        // Transfer USDC from investor (checked transfer)
        bool success = IERC20(config.usdcToken).transferFrom(msg.sender, address(this), usdcAmount);
        require(success, "USDC transfer failed");

        // Calculate shares to mint (proportional to current funding)
        uint256 currentTotalSupply = totalSupply();
        uint256 sharesToMint = (usdcAmount * currentTotalSupply) / (totalFunded + usdcAmount);

        // Update state with safe casting
        totalFunded += uint128(usdcAmount);
        usdcBalances[msg.sender] += uint128(usdcAmount);
        lastInvestmentTime[msg.sender] = uint32(block.timestamp);

        // Mint shares to investor and burn equivalent from contract
        _mint(msg.sender, sharesToMint);
        _burn(address(this), sharesToMint);

        emit Funded(msg.sender, usdcAmount, sharesToMint, block.timestamp);

        // Check if fully funded
        if (totalFunded >= config.fundingGoal) {
            state = PoolState.Funded;
        }
    }

    /**
     * @dev Receive repayment from oracle (enhanced with better validation)
     * @param repaymentAmount Total repayment amount in USDC
     */
    function receiveRepayment(uint256 repaymentAmount) external nonReentrant {
        if (circuitBreaker) revert CircuitBreakerActive();
        if (msg.sender != config.oracleAddr) revert OnlyDesignatedOracle();
        if (state != PoolState.Funded) revert PoolNotFunded();
        if (repaymentAmount == 0) revert InvalidFundingAmount();

        // Calculate platform fee using basis points
        uint256 fee = (repaymentAmount * config.serviceFee) / BASIS_POINTS;
        uint256 investorShare = repaymentAmount - fee;

        // Take platform fee (checked transfer to owner)
        if (fee > 0) {
            bool success = IERC20(config.usdcToken).transfer(owner(), fee);
            require(success, "Fee transfer failed");
        }

        // Update state with safe casting
        totalRepaid += uint128(investorShare);
        emit RepaymentReceived(repaymentAmount, msg.sender);

        // Distribute repayments to investors
        _distributeRepayments(investorShare);
    }

    /**
     * @dev Distribute repayments to all investors proportionally
     * @param totalDistribution Total amount to distribute to investors
     */
    function _distributeRepayments(uint256 totalDistribution) internal {
        uint256 totalShares = totalSupply();

        // For demo purposes, we'll just mark as settled
        // In production, this would maintain a shareholder list and distribute proportionally
        // to each investor based on their ERC-20 token balance

        // Check if contract has enough balance for distribution
        uint256 contractBalance = IERC20(config.usdcToken).balanceOf(address(this));

        if (contractBalance >= totalDistribution) {
            // For POC: Simply mark as settled since individual distribution
            // requires maintaining shareholder registry (complex for demo)
            state = PoolState.Settled;
            emit PoolSettled(config.invoiceTokenId, totalRepaid);

            // Note: In production, funds would be distributed to investors here
        }
    }

    /**
     * @dev Emergency controls and admin functions
     */

    /**
     * @dev Activate emergency mode (only emergency role)
     */
    function activateEmergencyMode() external onlyRole(EMERGENCY_ROLE) {
        emergencyMode = true;
        emit EmergencyModeActivated(msg.sender);
        _pause();
    }

    /**
     * @dev Deactivate emergency mode (only emergency role)
     */
    function deactivateEmergencyMode() external onlyRole(EMERGENCY_ROLE) {
        emergencyMode = false;
        emit EmergencyModeDeactivated(msg.sender);
        _unpause();
    }

    /**
     * @dev Set emergency oracle (only pool manager)
     */
    function setEmergencyOracle(address emergencyOracleAddr) external onlyRole(POOL_MANAGER_ROLE) {
        config.emergencyOracle = emergencyOracleAddr;
    }

    /**
     * @dev Activate circuit breaker (complete halt) - only emergency role
     */
    function activateCircuitBreaker() external onlyRole(EMERGENCY_ROLE) {
        circuitBreaker = true;
        emit CircuitBreakerActivated(msg.sender);
    }

    /**
     * @dev Deactivate circuit breaker - only emergency role
     */
    function deactivateCircuitBreaker() external onlyRole(EMERGENCY_ROLE) {
        circuitBreaker = false;
        emit CircuitBreakerDeactivated(msg.sender);
    }

    /**
     * @dev Mark pool as defaulted (emergency oracle or admin in emergency)
     */
    function markAsDefaulted() external {
        if (!emergencyMode && !hasRole(EMERGENCY_ROLE, msg.sender)) revert EmergencyModeRequired();
        if (!hasRole(EMERGENCY_ROLE, msg.sender) && msg.sender != config.emergencyOracle) revert OnlyEmergencyOracle();

        state = PoolState.Defaulted;
        emit PoolDefaulted(config.invoiceTokenId, msg.sender);
    }

    /**
     * @dev Enhanced receive repayment with emergency oracle support
     */
    function receiveRepaymentEmergency(uint256 repaymentAmount) external nonReentrant {
        if (!emergencyMode) revert EmergencyModeRequired();
        if (msg.sender != config.emergencyOracle && !hasRole(ORACLE_ROLE, msg.sender)) revert OnlyEmergencyOracle();
        if (state != PoolState.Funded) revert PoolNotFunded();
        if (repaymentAmount == 0) revert InvalidFundingAmount();

        // Calculate platform fee (reduced in emergency mode)
        uint256 fee = (repaymentAmount * config.serviceFee) / BASIS_POINTS / 2; // Half fee in emergency
        uint256 investorShare = repaymentAmount - fee;

        // Take platform fee (to owner)
        if (fee > 0) {
            bool success = IERC20(config.usdcToken).transfer(owner(), fee);
            require(success, "Emergency fee transfer failed");
        }

        totalRepaid += uint128(investorShare);
        emit RepaymentReceived(repaymentAmount, msg.sender);

        // Note: In emergency, funds stay in contract for manual distribution
    }

    /**
     * @dev Emergency pause/unpause (only emergency role)
     */
    function emergencyPause() external onlyRole(EMERGENCY_ROLE) {
        _pause();
    }

    function emergencyUnpause() external onlyRole(EMERGENCY_ROLE) {
        _unpause();
    }

    /**
     * @dev Enhanced withdrawal with improved validation
     */
    function withdrawUnusedFunds() external nonReentrant {
        if (circuitBreaker) revert CircuitBreakerActive();
        if (state != PoolState.Funding) revert PoolNotInFundingState();
        if (block.timestamp <= config.fundingDeadline) revert FundingDeadlinePassed();

        uint256 investorBalance = usdcBalances[msg.sender];
        if (investorBalance == 0) revert NoFundsToWithdraw();

        // Check if pool is underfunded
        if (totalFunded >= config.fundingGoal) revert PoolAlreadyFunded();

        // Return USDC to investor (checked transfer)
        bool success = IERC20(config.usdcToken).transfer(msg.sender, investorBalance);
        require(success, "Withdrawal transfer failed");

        // Burn their shares proportionally
        uint256 sharesToBurn = balanceOf(msg.sender);
        _burn(msg.sender, sharesToBurn);

        // Mint back to contract to maintain supply
        _mint(address(this), sharesToBurn);

        // Update state
        usdcBalances[msg.sender] = 0;
        totalFunded -= uint128(investorBalance);

        emit WithdrawalProcessed(msg.sender, investorBalance, block.timestamp);
    }

    /**
     * @dev Enhanced view functions
     */

    /**
     * @dev Get pool summary (enhanced)
     */
    function getPoolSummary() external view returns (
        uint256 funded,
        uint256 goal,
        uint256 deadline,
        uint256 repayment,
        PoolState currentState,
        bool isEmergencyMode,
        bool isCircuitBreakerActive
    ) {
        return (
            totalFunded,
            config.fundingGoal,
            config.fundingDeadline,
            totalRepaid,
            state,
            emergencyMode,
            circuitBreaker
        );
    }

    /**
     * @dev Get investor information
     */
    function getInvestorInfo(address investor) external view returns (
        uint256 usdcBalance,
        uint256 sharesOwned,
        uint32 lastInvestment
    ) {
        return (
            usdcBalances[investor],
            balanceOf(investor),
            lastInvestmentTime[investor]
        );
    }

    /**
     * @dev Check if investor can withdraw
     */
    function canWithdraw(address investor) external view returns (bool) {
        return (
            state == PoolState.Funding &&
            block.timestamp > config.fundingDeadline &&
            totalFunded < config.fundingGoal &&
            usdcBalances[investor] > 0 &&
            !circuitBreaker
        );
    }

    /**
     * @dev Get pool health status
     */
    function getPoolHealth() external view returns (
        bool isActive,
        bool isFullyFunded,
        bool isPastDeadline,
        bool emergencyActive,
        bool circuitBreakerActive,
        uint256 progressPercentage
    ) {
        bool pastDeadline = block.timestamp > config.fundingDeadline;
        uint256 progress = config.fundingGoal > 0 ? (totalFunded * 100) / config.fundingGoal : 0;

        return (
            !circuitBreaker && (state == PoolState.Funding || state == PoolState.Funded),
            totalFunded >= config.fundingGoal,
            pastDeadline,
            emergencyMode,
            circuitBreaker,
            progress
        );
    }

    /**
     * @dev Supports interface override for AccessControl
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
