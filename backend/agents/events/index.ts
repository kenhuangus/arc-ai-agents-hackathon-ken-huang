// Event listeners for AI agent integration
import { ethers } from 'ethers';
import { AIAgentWallet } from '../wallet';
import { ArcFiState } from '../types';

export interface BlockchainEvent {
  contractAddress: string;
  eventName: string;
  args: any[];
  blockNumber: number;
  transactionHash: string;
  timestamp: number;
}

export interface DatabaseEvent {
  table: string;
  operation: 'INSERT' | 'UPDATE' | 'DELETE';
  data: any;
  oldData?: any;
  timestamp: number;
}

export class BlockchainEventListener {
  private providers: Map<string, ethers.Provider> = new Map();
  private contracts: Map<string, ethers.Contract> = new Map();
  private eventQueue: BlockchainEvent[] = [];
  private listeners: Map<string, Function> = new Map();
  private isRunning: boolean = false;

  constructor(
    private agentWallet: AIAgentWallet,
    private contractAddresses: Record<string, string>
  ) {
    this.initializeProviders();
    this.initializeContracts();
  }

  private initializeProviders(): void {
    const rpcUrl = process.env.ETH_RPC_URL || 'https://mainnet.infura.io/v3/demo';

    try {
      this.providers.set('mainnet', new ethers.JsonRpcProvider(rpcUrl));
      console.log('✅ Blockchain provider initialized');
    } catch (error) {
      console.error('❌ Failed to initialize blockchain provider:', error);
    }
  }

  private initializeContracts(): void {
    const provider = this.providers.get('mainnet');
    if (!provider) return;

    // InvoiceToken contract
    this.contracts.set('invoiceToken', new ethers.Contract(
      this.contractAddresses.invoiceToken,
      [
        'event InvoiceTokenized(uint256 indexed tokenId, bytes32 indexed invoiceHash, uint256 amount, uint32 dueDate, bytes32 sellerId, uint8 riskScore)',
        'event InvoiceSettled(uint256 indexed tokenId, address indexed settlementWallet, uint256 amountPaid)'
      ],
      provider
    ));

    // InvoicePool contract
    this.contracts.set('invoicePool', new ethers.Contract(
      this.contractAddresses.invoicePool,
      [
        'event PoolCreated(uint256 indexed poolId, bytes32 indexed invoiceId, address creator, uint256 goalAmount)',
        'event PoolFunded(uint256 indexed poolId, address indexed investor, uint256 amount)',
        'event PoolCompleted(uint256 indexed poolId, uint256 totalFunded)',
        'event FundsReclaimed(uint256 indexed poolId, address indexed investor, uint256 amount)'
      ],
      provider
    ));

    // OracleGateway contract
    this.contracts.set('oracleGateway', new ethers.Contract(
      this.contractAddresses.oracleGateway,
      [
        'event AttestationSubmitted(bytes32 indexed attestationId, bytes32 indexed invoiceId, uint256 amountPaid, address indexed oracle)',
        'event AttestationVerified(bytes32 indexed attestationId, address indexed verifier, uint256 amountPaid)',
        'event CircuitBreakerActivated(address indexed activator)',
        'event EmergencyModeActivated(address indexed activator)'
      ],
      provider
    ));

    console.log('✅ Smart contract listeners initialized');
  }

  async startListening(): Promise<void> {
    if (this.isRunning) return;

    this.isRunning = true;
    console.log('🎧 Starting blockchain event listeners...');

    for (const [contractName, contract] of this.contracts) {
      await this.setupContractListeners(contractName, contract);
    }
  }

  private async setupContractListeners(contractName: string, contract: ethers.Contract): Promise<void> {
    contract.on('*', (event: any) => {
      this.handleContractEvent(contractName, event);
    });

    console.log(`📡 Listening to ${contractName} events`);
  }

  private handleContractEvent(contractName: string, event: any): void {
    const blockchainEvent: BlockchainEvent = {
      contractAddress: event.address,
      eventName: event.eventName,
      args: event.args || [],
      blockNumber: event.blockNumber,
      transactionHash: event.transactionHash,
      timestamp: Date.now()
    };

    this.eventQueue.push(blockchainEvent);
    this.processBlockchainEvent(blockchainEvent);

    console.log(`🔥 ${contractName} event: ${event.eventName}`);
  }

  private processBlockchainEvent(event: BlockchainEvent): void {
    switch (event.contractAddress.toLowerCase()) {
      case this.contractAddresses.invoiceToken.toLowerCase():
        this.handleInvoiceTokenEvent(event);
        break;
      case this.contractAddresses.invoicePool.toLowerCase():
        this.handleInvoicePoolEvent(event);
        break;
      case this.contractAddresses.oracleGateway.toLowerCase():
        this.handleOracleGatewayEvent(event);
        break;
    }
  }

  private handleInvoiceTokenEvent(event: BlockchainEvent): void {
    switch (event.eventName) {
      case 'InvoiceTokenized':
        this.notifyAgents('invoice_tokenized', {
          tokenId: event.args[0],
          invoiceId: event.args[1],
          amount: event.args[2],
          dueDate: event.args[3],
          sellerId: event.args[4],
          riskScore: event.args[5]
        });
        break;
      case 'InvoiceSettled':
        this.notifyAgents('invoice_settled', {
          tokenId: event.args[0],
          settlementWallet: event.args[1],
          amountPaid: event.args[2]
        });
        break;
    }
  }

  private handleInvoicePoolEvent(event: BlockchainEvent): void {
    switch (event.eventName) {
      case 'PoolCreated':
        this.notifyAgents('pool_created', {
          poolId: event.args[0],
          invoiceId: event.args[1],
          creator: event.args[2],
          goalAmount: event.args[3]
        });
        break;
      case 'PoolFunded':
        this.notifyAgents('pool_funded', {
          poolId: event.args[0],
          investor: event.args[1],
          amount: event.args[2]
        });
        break;
      case 'PoolCompleted':
        this.notifyAgents('pool_completed', {
          poolId: event.args[0],
          totalFunded: event.args[1]
        });
        break;
      case 'FundsReclaimed':
        this.notifyAgents('funds_reclaimed', {
          poolId: event.args[0],
          investor: event.args[1],
          amount: event.args[2]
        });
        break;
    }
  }

  private handleOracleGatewayEvent(event: BlockchainEvent): void {
    switch (event.eventName) {
      case 'AttestationSubmitted':
        this.notifyAgents('attestation_submitted', {
          attestationId: event.args[0],
          invoiceId: event.args[1],
          amountPaid: event.args[2],
          oracle: event.args[3]
        });
        break;
      case 'AttestationVerified':
        this.notifyAgents('attestation_verified', {
          attestationId: event.args[0],
          verifier: event.args[1],
          amountPaid: event.args[2]
        });
        break;
      case 'CircuitBreakerActivated':
        this.notifyAgents('circuit_breaker_activated', { activator: event.args[0] });
        this.handleEmergencyEvent('CIRCUIT_BREAKER_ACTIVATED');
        break;
      case 'EmergencyModeActivated':
        this.notifyAgents('emergency_mode_activated', { activator: event.args[0] });
        this.handleEmergencyEvent('EMERGENCY_MODE_ACTIVATED');
        break;
    }
  }

  private notifyAgents(eventType: string, eventData: any): void {
    console.log(`📢 Notifying agents: ${eventType}`, eventData);
  }

  private handleEmergencyEvent(eventType: string): void {
    console.error(`🚨 EMERGENCY: ${eventType}`);
  }

  async registerAgentNotifier(notifier: Function): Promise<void> {
    this.listeners.set('agentNotifier', notifier);
  }

  async stopListening(): Promise<void> {
    this.isRunning = false;
    for (const contract of this.contracts.values()) {
      contract.removeAllListeners();
    }
    console.log('🛑 Blockchain event listeners stopped');
  }

  getStatus(): any {
    const contractStatuses: Record<string, boolean> = {};
    for (const [name] of this.contracts) {
      contractStatuses[name] = true;
    }
    return {
      isRunning: this.isRunning,
      contracts: contractStatuses,
      queueSize: this.eventQueue.length,
      lastEvent: this.eventQueue[this.eventQueue.length - 1]?.timestamp
    };
  }
}

export class DatabaseEventListener {
  private listeners: Map<string, Function> = new Map();
  private pollingInterval: number = 5000;
  private isRunning: boolean = false;
  private lastChecked: Record<string, number> = {};

  constructor() {}

  async startListening(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;
    console.log('📊 Starting database event listeners...');
    this.pollingLoop();
  }

  private async pollingLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        await this.checkForDatabaseEvents();
        await new Promise(resolve => setTimeout(resolve, this.pollingInterval));
      } catch (error) {
        console.error('Database polling error:', error);
        await new Promise(resolve => setTimeout(resolve, this.pollingInterval));
      }
    }
  }

  private async checkForDatabaseEvents(): Promise<void> {
    const invoiceEvents = await this.checkInvoiceStatusChanges();
    for (const event of invoiceEvents) {
      this.handleDatabaseEvent(event);
    }

    const poolEvents = await this.checkPoolStatusChanges();
    for (const event of poolEvents) {
      this.handleDatabaseEvent(event);
    }

    const userEvents = await this.checkUserActivity();
    for (const event of userEvents) {
      this.handleDatabaseEvent(event);
    }
  }

  private async checkInvoiceStatusChanges(): Promise<DatabaseEvent[]> {
    return [];
  }

  private async checkPoolStatusChanges(): Promise<DatabaseEvent[]> {
    return [];
  }

  private async checkUserActivity(): Promise<DatabaseEvent[]> {
    return [];
  }

  private handleDatabaseEvent(event: DatabaseEvent): void {
    console.log(`📊 Database event: ${event.table} ${event.operation}`, event.data);

    switch (event.table) {
      case 'invoices':
        this.handleInvoiceEvent(event);
        break;
      case 'funding_pools':
        this.handlePoolEvent(event);
        break;
      case 'users':
        this.handleUserEvent(event);
        break;
      case 'transactions':
        this.handleTransactionEvent(event);
        break;
    }
  }

  private handleInvoiceEvent(event: DatabaseEvent): void {
    switch (event.data.status) {
      case 'approved':
        this.notifyAgents('invoice_approved', event.data);
        break;
      case 'tokenizing':
        this.notifyAgents('invoice_tokenizing', event.data);
        break;
      case 'financed':
        this.notifyAgents('invoice_financed', event.data);
        break;
      case 'settled':
        this.notifyAgents('invoice_settled', event.data);
        break;
    }
  }

  private handlePoolEvent(event: DatabaseEvent): void {
    switch (event.operation) {
      case 'INSERT':
        this.notifyAgents('pool_created_db', event.data);
        break;
      case 'UPDATE':
        if (event.data.status === 'fully_funded') {
          this.notifyAgents('pool_fully_funded', event.data);
        }
        break;
    }
  }

  private handleUserEvent(event: DatabaseEvent): void {
    switch (event.operation) {
      case 'INSERT':
        this.notifyAgents('user_registered', event.data);
        break;
      case 'UPDATE':
        if (event.data.last_activity) {
          this.notifyAgents('user_active', event.data);
        }
        break;
    }
  }

  private handleTransactionEvent(event: DatabaseEvent): void {
    this.notifyAgents('transaction_completed', event.data);
  }

  private notifyAgents(eventType: string, eventData: any): void {
    console.log(`📢 Notifying agents (DB): ${eventType}`, eventData);
  }

  async registerAgentNotifier(notifier: Function): Promise<void> {
    this.listeners.set('agentNotifier', notifier);
  }

  async stopListening(): Promise<void> {
    this.isRunning = false;
    console.log('🛑 Database event listeners stopped');
  }

  getStatus(): any {
    return {
      isRunning: this.isRunning,
      pollingInterval: this.pollingInterval,
      lastChecked: this.lastChecked,
      listeners: Array.from(this.listeners.keys())
    };
  }
}
