# 🤖 ArcFi - Sovereign AI Agent Platform for Invoice Financing

> **Revolutionary DeFi Platform**: Sovereign AI agents autonomously manage invoice financing, risk assessment, and portfolio optimization in a decentralized ecosystem.

<div align="center">

![ArcFi Logo](https://img.shields.io/badge/ArcFi-AI%20Agent%20Platform-blue?style=for-the-badge)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)
![Solidity](https://img.shields.io/badge/Solidity-0.8.19-blue?style=for-the-badge)
![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=for-the-badge)
![React](https://img.shields.io/badge/React-18+-blue?style=for-the-badge)

[![Discord](https://img.shields.io/badge/Discord-Developer%20Community-5865F2?style=for-the-badge&logo=discord)](https://discord.gg/arcfi)
[![Twitter](https://img.shields.io/badge/Twitter-ArcFi%20Official-1DA1F2?style=for-the-badge&logo=twitter)](https://twitter.com/arc_fi)

</div>

---

## 🔥 **Vision**

ArcFi pioneers the next generation of DeFi by deploying **sovereign AI agents** that autonomously manage complex financial operations. Unlike traditional systems controlled by humans or simple algorithms, ArcFi agents make intelligent, adaptive decisions in real-time, creating a truly autonomous financial ecosystem.

### **Core Innovation**
- **🤖 Sovereign AI Agents**: Self-managing AI entities with complete financial autonomy
- **🔐 Cryptographic Security**: Zero-trust architecture with circuit breakers and emergency controls
- **📊 Intelligent Risk Assessment**: Gemini AI-powered invoice evaluation and portfolio management
- **⚡ Real-time Operations**: Event-driven architecture with blockchain state synchronization
- **🔄 Multi-Wallet Support**: MetaMask, WalletConnect, Coinbase Wallet integration
- **🛡️ Circuit Breaker System**: Enterprise-grade safety mechanisms for autonomous operations

---

## 📋 **Table of Contents**

- [🎯 Key Features](#-key-features)
- [🏗️ Architecture Overview](#️-architecture-overview)
- [🛠️ Technology Stack](#️-technology-stack)
- [🔧 Installation & Setup](#-installation--setup)
- [🚀 Quick Start](#-quick-start)
- [📚 API Documentation](#-api-documentation)
- [🎮 Usage Guide](#-usage-guide)
- [🔐 Security Features](#-security-features)
- [📊 AI Agent Operations](#-ai-agent-operations)
- [⚙️ Smart Contracts](#️-smart-contracts)
- [🔒 Environment Configuration](#-environment-configuration)
- [📈 Deployment](#-deployment)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)
- [🙏 Acknowledgments](#-acknowledgments)

---

## 🎯 **Key Features**

### **AI Agent Ecosystem**
| Agent Type | Function | Autonomy Level | Risk Management |
|:-----------|:---------|:---------------|:---------------|
| **Invoice Processor** | Real-time risk assessment | High | Circuit Breaker + Emergency Stop |
| **Investment Manager** | Portfolio optimization | Medium | Daily Limits + Value Thresholds |
| **Settlement Agent** | Autonomous payouts | High | Multi-sig + Oracle Validation |
| **Monitoring Agent** | System health oversight | Medium | Alert + Recovery Protocols |
| **Trading Agent** | Yield optimization | Medium | Slippage Control + Gas Limits |

### **Core Capabilities**
- ✅ **Autonomous Invoice Financing**: AI agents evaluate and fund invoices in real-time
- ✅ **Multi-Chain Support**: Ethereum, Polygon, Arbitrum, Optimism networks
- ✅ **Cross-Wallet Authentication**: MetaMask, WalletConnect, Coinbase integration
- ✅ **Real-Time Analytics**: Live dashboard with AI decision tracking
- ✅ **Enterprise Security**: Circuit breakers, emergency controls, audit trails
- ✅ **DeFi Integration**: Uniswap, Compound, Aave protocol interactions
- ✅ **Portfolio Management**: AI-optimized asset allocation and yield farming
- ✅ **Risk Assessment**: Gemini AI-powered invoice scoring and market analysis

### **User Experience**
- 🔐 **Web3 Authentication**: Sign-in with your preferred wallet
- 📱 **Progressive Web App**: Works on desktop, tablet, mobile
- 🎨 **Material-UI Design**: Enterprise-grade UI components
- 🔄 **Real-Time Updates**: WebSocket notifications and live data
- 📊 **Business Intelligence**: Comprehensive analytics and reporting
- 🚨 **Emergency Controls**: Software circuit breaker toggles

---

## 🏗️ **Architecture Overview**

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend UI   │◄──►│   Backend API   │◄──►│   AI Agents      │
│   React + TS    │    │   Node.js       │    │   Autonomous     │
│   Material-UI   │    │   Express       │    │   Operations     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                        │                        │
         ▼                        ▼                        ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Wallet Auth   │    │   Database      │    │   Smart         │
│   Web3 Modal    │    │   PostgreSQL    │    │   Contracts     │
│   Sign-In       │    │   Redis Cache   │    │   Solidity      │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                                                           │
                                                           ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Blockchain    │◄──►│   Oracles       │◄──►│   DeFi          │
│   EVM Networks  │    │   Chainlink     │    │   Protocols     │
│   Multi-Chain   │    │   Price Feeds   │    │   Uniswap/Aave  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

### **System Components**

| Component | Technology | Purpose |
|:----------|:-----------|:--------|
| **Frontend** | React 18 + TypeScript | User interface and wallet integration |
| **Backend** | Node.js + Express | API services, authentication, WebSocket |
| **AI Agents** | Custom TypeScript agents | Autonomous financial operations |
| **Smart Contracts** | Solidity 0.8.19 | On-chain invoice pools and tokenization |
| **Database** | PostgreSQL + Redis | Transaction storage and caching |
| **Oracles** | Chainlink + Custom | Price feeds and external data |
| **Frontend State** | Redux Toolkit | Client-side state management |
| **AI Service** | Google Gemini API | Risk assessment and decision making |

---

## 🛠️ **Technology Stack**

### **Frontend Stack**
```json
{
  "React": "18.x",
  "TypeScript": "5.x",
  "Material-UI": "5.x",
  "Redux Toolkit": "2.x",
  "Wagmi": "2.x",
  "Viem": "2.x",
  "TanStack Query": "5.x",
  "Web3Modal": "4.x"
}
```

### **Backend Stack**
```json
{
  "Node.js": "18+",
  "TypeScript": "5.x",
  "Express": "4.x",
  "Socket.IO": "4.x",
  "Sequelize": "6.x",
  "PostgreSQL": "15.x",
  "Redis": "7.x",
  "Google Gemini": "1.x"
}
```

### **Blockchain Stack**
```json
{
  "Solidity": "0.8.19",
  "OpenZeppelin": "5.x",
  "Hardhat": "2.x",
  "Ethers": "6.x",
  "Chainlink": "1.x"
}
```

---

## 🔧 **Installation & Setup**

### **Prerequisites**
- **Node.js** 18+ and npm
- **PostgreSQL** 15+
- **Redis** 7+
- **Git** 2.x+
- **Foundry** (for smart contract development)
- **Git LFS** for large file handling

### **1. Clone Repository**
```bash
git clone https://github.com/kenhuangus/arc-ai-agents-hackathon-ken-huang.git
cd hello-arc
```

### **2. Backend Setup**

#### Database Setup
```bash
# Install PostgreSQL and create database
createdb arcfi_db
psql -d arcfi_db -f backend/schema.sql

# Start Redis
redis-server
```

#### Backend Installation
```bash
cd backend
npm install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
nano .env
```

### **3. Smart Contracts Setup**

#### Install Foundry
```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup

# Compile contracts
forge build

# Run tests
forge test
```

#### Deploy Contracts
```bash
# Set up your RPC URLs in .env
cp .env.example .env

# Deploy contracts
forge script script/DeployArcFi.sol --rpc-url $RPC_URL --private-key $PRIVATE_KEY --broadcast
```

### **4. Frontend Setup**
```bash
cd frontend
npm install

# Copy environment template
cp .env.development .env.local

# Edit with your API keys
nano .env.local
```

### **5. AI Agents Setup**
```bash
# Configure Google Gemini API
export GOOGLE_GEMINI_API_KEY=your_api_key_here

# Configure agent parameters
cd backend/agents
nano config/default.json
```

---

## 🚀 **Quick Start**

### **Development Environment**

```bash
# Start all services (requires tmux/screen or multiple terminals)

# Terminal 1: Backend API + AI Agents
cd backend && npm run dev

# Terminal 2: Smart Contract Development
npx hardhat node

# Terminal 3: Frontend Development
cd frontend && npm start

# Terminal 4: Database monitoring (optional)
psql -d arcfi_db -c "SELECT * FROM invoices LIMIT 5;"
```

### **Access Points**
- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001
- **Database**: postgresql://localhost:5432/arcfi_db
- **Redis**: redis://localhost:6379

### **Wallet Connection**
1. Visit http://localhost:3000
2. Click "Connect Wallet" in the top-right
3. Choose MetaMask, WalletConnect, or Coinbase Wallet
4. Sign the authentication message
5. Access full platform features

---

## 📚 **API Documentation**

### **Authentication Endpoints**

#### Sign In with Wallet
```http
POST /api/auth/signin
Content-Type: application/json

{
  "walletAddress": "0x1234...",
  "signature": "0x5678...",
  "timestamp": 1699123456789,
  "message": "Sign in to ArcFi..."
}
```

Response:
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "walletAddress": "0x1234...",
    "role": "investor"
  }
}
```

#### Invoice Processing
```http
POST /api/invoices/upload
Authorization: Bearer <token>
Content-Type: multipart/form-data

# File upload with invoice data
```

### **AI Agent Endpoints**

#### Agent Status
```http
GET /api/agents/status
```

#### Circuit Breaker Control
```http
POST /api/agents/circuit-breaker
Content-Type: application/json

{
  "action": "enable|disable",
  "agent": "invoice|investment|settlement"
}
```

#### Portfolio Performance
```http
GET /api/agents/portfolio/performance
```

### **WebSocket Events**

```javascript
// Connect to real-time updates
const socket = io('http://localhost:3001');

// AI Agent Decision Notifications
socket.on('ai-agent-decision', (data) => {
  console.log('Invoice approved!', data);
});

// System Health Updates
socket.on('system-health', (status) => {
  console.log('AI agents online:', status.activeAgents);
});

// Emergency Alerts
socket.on('emergency-alert', (alert) => {
  console.error('Circuit breaker activated:', alert.reason);
});
```

---

## 🎮 **Usage Guide**

### **For Invoice Sellers**

#### 1. Wallet Authentication
- Connect your preferred wallet
- Sign verification message
- Access dashboard

#### 2. Upload Invoice
- Drag & drop invoice PDF/image
- AI automatically extracts data
- Manual data verification option
- Submit for AI risk assessment

#### 3. Track Processing
- Real-time AI evaluation progress
- Risk score and funding amount
- Appeal decisions if needed
- Receive funds upon approval

### **For Investors**

#### 1. View Funding Pools
- Browse available invoice pools
- Review risk assessments
- Check expected returns
- Diverse portfolio options

#### 2. Fund Investment
- Select preferred pools
- Confirm transaction
- Real-time portfolio updates
- Automatic yield distribution

### **For Administrators**

#### 1. Monitor AI Agents
- Real-time agent status
- System health metrics
- Portfolio performance
- Risk monitoring

#### 2. Emergency Controls
- Activate circuit breakers
- Emergency stop functions
- Manual override capabilities
- Audit trail management

---

## 🔐 **Security Features**

### **Multi-Layer Security Architecture**

| Layer | Technology | Purpose |
|:------|:-----------|:--------|
| **User Authentication** | Web3 + Message Signing | Zero-trust wallet verification |
| **API Security** | JWT + API Keys | Secured endpoint access |
| **Smart Contract Security** | Circuit Breakers | Emergency stop mechanisms |
| **AI Agent Security** | Daily Limits + Thresholds | Prevent runaway operations |
| **Network Security** | Rate Limiting + DDoS Protection | Infrastructure protection |
| **Data Security** | Encryption + Hashing | Sensitive data protection |

### **Circuit Breaker System**

```typescript
// Emergency stop for AI agents
const emergencyStop = async (agentType: AgentType) => {
  await contract.emergencyStop(agentType);

  // Notify all related systems
  emitEvent('emergency-stop', {
    agent: agentType,
    timestamp: Date.now(),
    admin: adminAddress
  });

  // Halt autonomous operations
  await agentPool.pause();
};
```

### **Audit Trail System**

Every AI decision is logged with:
- Timestamp and agent identifier
- Decision reasoning (AI model confidence scores)
- Risk assessment parameters
- Transaction hash and blockchain verification
- Human oversight flags if applicable

---

## 📊 **AI Agent Operations**

### **Invoice Processing Agent**

```typescript
// AI agent autonomously processes invoices
const invoiceProcessor = new InvoiceProcessorAgent({
  riskThreshold: 0.7,
  maxInvoiceAmount: ethers.utils.parseEther("100000"),
  processingDelay: 30000, // 30 seconds
  emergencyStopEnabled: true
});

// Agent decision flow
invoiceProcessor.onInvoiceUploaded(async (invoiceData) => {
  // 1. Extract data using OCR/document analysis
  const extractedData = await analyzeInvoice(invoiceData);

  // 2. Risk assessment with Gemini AI
  const riskScore = await assessRisk(extractedData);

  // 3. Autonomously decide funding amount
  const fundingAmount = calculateFunding(extractedData, riskScore);

  // 4. Execute funding if within parameters
  if (fundingAmount > 0 && riskScore > threshold) {
    await fundInvoice(invoiceData, fundingAmount);
  }

  // 5. Log decision for audit trail
  await logDecision({
    invoiceId: invoiceData.id,
    decision: fundingAmount > 0 ? 'approve' : 'reject',
    riskScore,
    fundingAmount,
    timestamp: Date.now()
  });
});
```

### **Investment Agent**

```typescript
// Portfolio optimization agent
const investmentAgent = new InvestmentAgent({
  dailyLimit: ethers.utils.parseEther("500000"),
  riskTolerance: 'moderate',
  yieldTarget: 0.08, // 8% APY target
  rebalanceThreshold: 0.05 // 5% deviation trigger
});

// Continuous portfolio management
investmentAgent.startPortfolioOptimization(() => {
  // Monitor pool utilization
  const utilization = getPoolUtilization();

  // Adjust risk parameters based on market conditions
  if (marketVolatility > threshold) {
    reduceExposure();
  }

  // Rebalance portfolio if needed
  if (Math.abs(targetAllocation - currentAllocation) > threshold) {
    rebalancePortfolio();
  }
});
```

### **Circuit Breaker System**

```typescript
const circuitBreaker = new CircuitBreaker({
  failureThreshold: 5,  // 5 failures
  recoveryTimeout: 60000, // 1 minute
  monitoringWindow: 300000 // 5 minutes
});

// Emergency stop logic
circuitBreaker.onCriticalFailure(async (error) => {
  // Immediate halt
  await pauseAllAgents();

  // Notify administrators
  await sendEmergencyAlert(error);

  // Log for audit
  await createAuditLog('circuit_breaker_activated', {
    error: error.message,
    timestamp: Date.now(),
    affectedAgents: getAllAgents()
  });

  // Attempt recovery after timeout
  setTimeout(async () => {
    await attemptRecovery();
  }, recoveryTimeout);
});
```

---

## ⚙️ **Smart Contracts**

### **Core Contracts**

| Contract | Purpose | Key Functions |
|:---------|:--------|:--------------|
| **InvoicePool.sol** | Manages funding pools | `deposit()`, `withdraw()`, `fundInvoice()` |
| **InvoiceToken.sol** | ERC-20 tokenization | `mintTokens()`, `burnTokens()`, `transfer()` |
| **OracleGateway.sol** | Data feeds & settlements | `getPrice()`, `verifySettlement()` |

### **Security Features**
```solidity
contract InvoicePool is
  ReentrancyGuard,
  Pausable,
  AccessControl,
  CircuitBreakerEnabled
{
  // Emergency stop
  function emergencyStop() external onlyAdmin {
    _pause();
    emit EmergencyStop(msg.sender);
  }

  // Circuit breaker modifier
  modifier circuitBreakerCheck() {
    require(!circuitBreakerOpen, "Circuit breaker activated");
    _;
  }

  // Time-locked operations
  function updateRiskParams(
    uint256 newThreshold,
    uint256 delay
  ) external onlyAdmin {
    _scheduleOperation(
      keccak256("riskParams"),
      abi.encode(newThreshold),
      delay
    );
  }
}
```

### **Testing Suite**
```bash
# Run all smart contract tests
forge test

# Test specific functionality
forge test --match-path test/ArcFi.t.sol

# Gas usage analysis
forge test --gas-report

# Fuzz testing
forge test --fuzz-runs 10000
```

---

## 🔒 **Environment Configuration**

### **Frontend Environment (.env.development)**

```env
# Wallet Connection
REACT_APP_WALLETCONNECT_PROJECT_ID=your_walletconnect_id
REACT_APP_INFURA_ID=your_infura_project_id
REACT_APP_ALCHEMY_ID=your_alchemy_api_key

# API Configuration
REACT_APP_API_URL=http://localhost:3001
REACT_APP_WS_URL=ws://localhost:3001

# Application Settings
REACT_APP_NAME=ArcFi AI Agent Platform
REACT_APP_DEFAULT_CHAIN=mainnet
REACT_APP_SUPPORTED_CHAINS=mainnet,goerli,polygon,polygon-mumbai,optimism,arbitrum
```

### **Backend Environment (.env)**

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/arcfi_db
REDIS_URL=redis://localhost:6379

# AI Configuration
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-pro

# Blockchain
RPC_URL=https://mainnet.infura.io/v3/YOUR_PROJECT_ID
PRIVATE_KEY=your_private_key_for_deployment

# Security
JWT_SECRET=your_jwt_secret_key
ADMIN_WALLETS=0x123...,0x456...

# Agent Parameters
INVOICE_PROCESSOR_RISK_THRESHOLD=0.7
INVESTMENT_DAILY_LIMIT=500000000000000000000000
CIRCUIT_BREAKER_THRESHOLD=5
```

---

## 📈 **Deployment**

### **Smart Contract Deployment**

```bash
# Deploy to Ethereum Mainnet
forge script script/DeployArcFi.sol \
  --rpc-url $MAINNET_RPC_URL \
  --private-key $DEPLOYER_PRIVATE_KEY \
  --broadcast \
  --verify \
  --etherscan-api-key $ETHERSCAN_API_KEY

# Deploy to Polygon
forge script script/DeployArcFi.sol \
  --rpc-url $POLYGON_RPC_URL \
  --private-key $DEPLOYER_PRIVATE_KEY \
  --broadcast

# Verify contracts
forge verify-contract \
  --chain-id 1 \
  --contract contracts/InvoicePool.sol:InvoicePool \
  $CONTRACT_ADDRESS \
  src/InvoicePool.sol:InvoicePool
```

### **Backend Deployment**

```bash
# Build and deploy
npm run build
npm run start:prod

# Or using PM2
pm2 ecosystem.config.js
pm2 start ecosystem.config.js
```

### **Frontend Deployment**

```bash
# Build for production
npm run build

# Deploy to Vercel/Netlify/S3
# Configure your deployment platform
```

### **Monitoring Setup**

```bash
# Health checks
curl http://your-api.com/api/health

# AI agent monitoring
curl http://your-api.com/api/agents/status

# Blockchain synchronization check
curl http://your-api.com/api/blockchain/sync
```

---

## 🤝 **Contributing**

### **Development Guidelines**

1. **Fork the repository**
2. **Create a feature branch**: `git checkout -b feature/amazing-feature`
3. **Follow TypeScript standards** and run linting
4. **Write comprehensive tests** for new features
5. **Update documentation** for API changes
6. **Security review** for smart contract modifications
7. **Submit a pull request** with detailed description

### **Code Standards**

```typescript
// Use TypeScript with strict rules
// Follow ESLint configuration
// Write comprehensive unit tests
// Use descriptive commit messages
// Document all public APIs
```

### **Smart Contract Security**

- Use OpenZeppelin's battle-tested contracts
- Implement comprehensive testing
- Use formal verification tools
- Conduct security audits
- Follow Solidity best practices

---

## 📄 **License**

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details.

### **MIT License Summary**
- ✅ Commercial use
- ✅ Private use
- ✅ Modification
- ✅ Distribution
- ❗ Maintain copyright notice
- ❗ No liability for damages

---

## 🙏 **Acknowledgments**

### **Technologies & Libraries**
- **Foundry/OpenZeppelin** for secure smart contracts
- **Google Gemini** for AI-powered risk assessment
- **React/Material-UI** for professional UI/UX
- **Node.js/Express** for scalable backend services
- **PostgreSQL/Redis** for data persistence and caching
- **Wagmi/Viem** for Web3 wallet integration

### **Inspiration & Research**
- **DeFi Protocol Innovation**: Inspired by Compound, MakerDAO, and Uniswap
- **AI Agent Systems**: Research based on autonomous systems in financial markets
- **Blockchain Governance**: Security practices from leading DeFi protocols

### **Community**
- **Ethereum Foundation** for blockchain infrastructure
- **OpenZeppelin Community** for smart contract security
- **DeFi Pulse** and **DeFi Llama** for market intelligence
- **The Graph Protocol** for decentralized data querying

### **Development Tools**
- **Visual Studio Code** for development environment
- **Hardhat** for smart contract development and testing
- **Forge** for fast contract compilation and testing
- **TypeScript** for type-safe development
- **Git LFS** for large file version control

---

## 📞 **Support & Contact**

- **GitHub Issues**: [Bug reports and feature requests](https://github.com/kenhuangus/arc-ai-agents-hackathon-ken-huang/issues)
- **Documentation**: [ArcFi Developer Docs](https://docs.arcfi.ai)
- **Community**: [Discord Server](https://discord.gg/arcfi)
- **Proposals**: [Improvement Proposals](https://github.com/kenhuangus/arc-ai-agents-hackathon-ken-huang/discussions)

### **Security Disclosures**
For security vulnerabilities, please email [security@arcfi.ai](mailto:security@arcfi.ai) instead of opening public issues.

---

## 🎉 **About ArcFi**

ArcFi represents the future of decentralized finance - a world where AI agents autonomously manage complex financial operations, making decisions that benefit all stakeholders while maintaining the highest standards of security, transparency, and efficiency.

**Join us in building the autonomous financial future.** 🚀🤖💰

---

*Last updated: October 31, 2025*

*Built with ❤️ by the ArcFi Team*
