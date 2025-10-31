// Base AI Agent Framework using LangGraph
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { StateGraph } from '@langchain/langgraph';
import { z } from 'zod';
import {
  AgentRole,
  AgentStatus,
  ArcFiState,
  SystemHealth,
  AgentPerformance
} from './types';
import { AIAgentWallet } from './wallet';

export abstract class BaseAgent {
  protected role: AgentRole;
  protected status: AgentStatus = AgentStatus.ACTIVE;
  protected wallet: AIAgentWallet;
  protected llm: ChatGoogleGenerativeAI;
  protected graph: StateGraph<ArcFiState>;
  protected tools: Map<string, Function> = new Map();
  protected performance: AgentPerformance;

  // Agent configuration
  protected maxConcurrentOperations: number = 5;
  protected riskTolerance: 'low' | 'medium' | 'high' = 'medium';
  protected cooldownPeriods: Record<string, number> = {};
  protected lastOperations: Map<string, number> = new Map();

  constructor(
    role: AgentRole,
    wallet: AIAgentWallet,
    geminiApiKey: string,
    modelName: string = 'gemini-2.0-flash-exp'
  ) {
    this.role = role;
    this.wallet = wallet;

    // Initialize LangGraph LLM
    this.llm = new ChatGoogleGenerativeAI({
      apiKey: geminiApiKey,
      modelName: modelName,
      temperature: 0.3, // Balanced creativity vs consistency
      maxOutputTokens: 2048
    });

    // Initialize performance tracking
    this.performance = {
      agentId: role,
      uptime: 100,
      transactionsProcessed: 0,
      successRate: 100,
      averageResponseTime: 0,
      errorCount: 0,
      lastActivity: new Date().toISOString(),
      performanceScore: 95
    };

    this.initializeTools();
    this.buildWorkflow();
  }

  // ====================
  // ABSTRACT METHODS (must be implemented by subclasses)
  // ====================

  /**
   * Process state and return partial state update
   */
  abstract process(state: ArcFiState): Promise<Partial<ArcFiState>>;

  /**
   * Get available actions for current state
   */
  abstract getAvailableActions(state: ArcFiState): string[];

  /**
   * Handle agent-specific events
   */
  abstract handleEvent(eventType: string, data: any): Promise<Partial<ArcFiState>>;

  // ====================
  // COMMON AGENT METHODS
  // ====================

  /**
   * Main processing method - called by LangGraph workflow
   */
  async invoke(state: ArcFiState): Promise<Partial<ArcFiState>> {
    const startTime = Date.now();

    try {
      this.updatePerformance({ lastActivity: new Date().toISOString() });

      // Check if agent can operate
      if (!this.canOperate()) {
        console.warn(`${this.role} cannot operate - status: ${this.status}`);
        return { errors: [...(state.errors || []), `${this.role} cannot operate`] };
      }

      // Validate state transitions
      if (!this.validateStateTransition(state)) {
        return {
          errors: [...(state.errors || []),
            `${this.role} cannot process state: ${state.status}`]
        };
      }

      // Process the state
      const result = await this.process(state);

      // Update performance metrics
      const responseTime = Date.now() - startTime;
      this.updatePerformance({
        transactionsProcessed: this.performance.transactionsProcessed + 1,
        averageResponseTime: (this.performance.averageResponseTime + responseTime) / 2
      });

      return result;

    } catch (error) {
      // Handle errors gracefully
      const errorMsg = `${this.role} processing error: ${error instanceof Error ? error.message : 'Unknown error'}`;
      console.error(errorMsg, error);

      this.updatePerformance({ errorCount: this.performance.errorCount + 1 });

      return {
        errors: [...(state.errors || []), errorMsg],
        metadata: {
          ...state.metadata,
          lastError: errorMsg,
          errorTimestamp: new Date().toISOString()
        }
      };
    }
  }

  /**
   * Execute transaction via AI wallet
   */
  protected async executeTransaction(
    to: string,
    value?: string,
    data?: string,
    reason: string = 'AI agent operation'
  ): Promise<any> {
    // Check cooldown periods
    if (!this.checkCooldown('transaction')) {
      throw new Error(`${this.role} transaction on cooldown`);
    }

    const txRequest = {
      to,
      value,
      data,
      reason,
      riskLevel: this.riskTolerance === 'low' ? 'Low' : this.riskTolerance === 'high' ? 'High' : 'Medium',
      expectedOutcome: 'Successful blockchain transaction'
    };

    const response = await this.wallet.executeTransaction(txRequest);
    this.updateCooldown('transaction');

    if (response.status !== 'confirmed') {
      throw new Error(`Transaction failed: ${response.hash || 'unknown hash'}`);
    }

    return response;
  }

  /**
   * Query database through agent tools
   */
  protected async queryDatabase(
    table: string,
    conditions: Record<string, any> = {},
    limit: number = 20
  ): Promise<any[]> {
    const dbTool = this.tools.get('database_query');
    if (!dbTool) {
      throw new Error('Database query tool not available');
    }

    return await dbTool({ table, conditions, limit });
  }

  /**
   * Get latest market data
   */
  protected async getMarketData(symbols: string[] = ['USDC', 'USDT', 'DAI', 'FRAX']): Promise<any> {
    const marketTool = this.tools.get('market_data');
    if (!marketTool) {
      throw new Error('Market data tool not available');
    }

    return await marketTool({ symbols });
  }

  /**
   * AI reasoning with LangGraph LLM
   */
  protected async reason(
    prompt: string,
    context: Record<string, any> = {}
  ): Promise<string> {
    const fullPrompt = `
You are a specialized ${this.role} AI agent in the ArcFi platform.

Role: ${this.role}
Risk Tolerance: ${this.riskTolerance}
Current Context: ${JSON.stringify(context, null, 2)}

${prompt}

Provide a reasoned, actionable response considering your role and risk tolerance.
`;

    const response = await this.llm.invoke(fullPrompt);
    return response.content as string;
  }

  // ====================
  // TOOL MANAGEMENT
  // ====================

  private initializeTools(): void {
    // Common tools available to all agents
    this.tools.set('database_query', this.databaseQueryTool.bind(this));
    this.tools.set('market_data', this.marketDataTool.bind(this));
    this.tools.set('blockchain_call', this.blockchainCallTool.bind(this));
    this.tools.set('wallet_balance', this.walletBalanceTool.bind(this));

    // Add agent-specific tools
    this.addAgentSpecificTools();
  }

  private async databaseQueryTool(params: {
    table: string;
    conditions: Record<string, any>;
    limit: number
  }): Promise<any[]> {
    // Implement database querying logic
    // This is a placeholder - actual implementation would connect to PostgreSQL
    return [];
  }

  private async marketDataTool(params: { symbols: string[] }): Promise<any> {
    // Implement market data retrieval
    // This is a placeholder - actual implementation would use price feeds
    return {
      USDC: { price: 1.00, volume: 1000000 },
      USDT: { price: 1.00, volume: 2000000 },
      DAI: { price: 1.00, volume: 1500000 },
      FRAX: { price: 1.00, volume: 800000 }
    };
  }

  private async blockchainCallTool(params: {
    to: string;
    method: string;
    args: any[]
  }): Promise<any> {
    // Implement blockchain contract calls
    // This is a placeholder - actual implementation would use ethers.js
    return { success: true, result: 'mock_result' };
  }

  private async walletBalanceTool(params: { symbol?: string }): Promise<any> {
    return await this.wallet.getPortfolio();
  }

  // Override this method to add agent-specific tools
  protected addAgentSpecificTools(): void {
    // To be implemented by subclasses
  }

  // ====================
  // WORKFLOW MANAGEMENT
  // ====================

  private buildWorkflow(): void {
    // Initialize LangGraph state graph
    this.graph = new StateGraph<ArcFiState>();

    // Add the agent as a node in the graph
    this.graph.addNode(this.role.toString(), this.invoke.bind(this));

    // Add common conditional edges
    this.addWorkflowEdges();
  }

  protected addWorkflowEdges(): void {
    // Define common workflow transitions
    // To be customized by subclasses
  }

  // ====================
  // VALIDATION & CONTROL
  // ====================

  private canOperate(): boolean {
    return this.status === AgentStatus.ACTIVE &&
           this.wallet &&
           !this.wallet.isEmergencyMode();
  }

  private validateStateTransition(state: ArcFiState): boolean {
    // Validate that the agent can process this state
    const availableActions = this.getAvailableActions(state);

    // Basic validation - check if there are any available actions
    return availableActions.length > 0;
  }

  private checkCooldown(operation: string): boolean {
    const lastOp = this.lastOperations.get(operation);
    const cooldown = this.cooldownPeriods[operation] || 0;

    if (!lastOp) return true;

    const timeSinceLastOp = Date.now() - lastOp;
    return timeSinceLastOp >= cooldown * 1000;
  }

  private updateCooldown(operation: string): void {
    this.lastOperations.set(operation, Date.now());
  }

  private updatePerformance(updates: Partial<AgentPerformance>): void {
    this.performance = { ...this.performance, ...updates };

    // Recalculate success rate
    if (this.performance.transactionsProcessed > 0) {
      const totalProcessed = this.performance.transactionsProcessed;
      const successful = totalProcessed - this.performance.errorCount;
      this.performance.successRate = (successful / totalProcessed) * 100;
    }

    // Calculate performance score based on success rate and response time
    const successScore = this.performance.successRate;
    const responseScore = Math.max(0, 100 - (this.performance.averageResponseTime / 100)); // Better if faster
    this.performance.performanceScore = (successScore + responseScore) / 2;
  }

  // ====================
  // STATUS & MONITORING
  // ====================

  /**
   * Get agent performance metrics
   */
  getPerformance(): AgentPerformance {
    return { ...this.performance };
  }

  /**
   * Update agent status
   */
  setStatus(status: AgentStatus): void {
    const oldStatus = this.status;
    this.status = status;

    console.log(`${this.role} status changed: ${oldStatus} → ${status}`);
  }

  /**
   * Get current agent status
   */
  getStatus(): AgentStatus {
    return this.status;
  }

  /**
   * Emergency pause
   */
  emergencyPause(): void {
    this.status = AgentStatus.ERROR;
    console.warn(`${this.role} emergency paused`);
  }

  /**
   * Resume operations
   */
  resume(): void {
    this.status = AgentStatus.ACTIVE;
    console.log(`${this.role} resumed operations`);
  }

  /**
   * Get agent health information
   */
  getHealth(): any {
    return {
      role: this.role,
      status: this.status,
      performance: this.performance,
      walletActive: !!this.wallet,
      emergencyMode: this.wallet.isEmergencyMode(),
      toolsCount: this.tools.size,
      lastActivity: new Date().toISOString()
    };
  }
}
