// Core types for ArcFi AI Agent System
import { z } from 'zod';

// ====================
// BASE AGENT TYPES
// ====================

export enum AgentRole {
  ORCHESTRATOR = 'orchestrator',
  RISK_ASSESSOR = 'risk_assessor',
  TRADING_AGENT = 'trading_agent',
  YIELD_OPTIMIZER = 'yield_optimizer',
  INVOICE_PROCESSOR = 'invoice_processor',
  INVESTMENT_MANAGER = 'investment_manager',
  SETTLEMENT_EXECUTOR = 'settlement_executor',
  MONITOR = 'monitor'
}

export enum AgentStatus {
  ACTIVE = 'active',
  PAUSED = 'paused',
  ERROR = 'error',
  MAINTENANCE = 'maintenance'
}

// ====================
// WALLET & ASSET TYPES
// ====================

export const AssetBalanceSchema = z.object({
  token: z.string(),
  symbol: z.string(),
  balance: z.string(),
  usdValue: z.number().optional(),
  lastUpdated: z.string()
});

export const PortfolioAllocationSchema = z.object({
  USDC: z.number(),
  USDT: z.number(),
  DAI: z.number(),
  FRAX: z.number()
});

export const DailyLimitSchema = z.object({
  asset: z.string(),
  dailyLimit: z.string(),
  usedToday: z.string(),
  lastReset: z.string()
});

export const TransactionRequestSchema = z.object({
  to: z.string(),
  value: z.string().optional(),
  data: z.string().optional(),
  gasLimit: z.string().optional(),
  reason: z.string(),
  riskLevel: z.enum(['Low', 'Medium', 'High']),
  expectedOutcome: z.string()
});

export const TransactionResponseSchema = z.object({
  hash: z.string(),
  blockNumber: z.number().optional(),
  gasUsed: z.string().optional(),
  effectiveGasPrice: z.string().optional(),
  status: z.enum(['pending', 'confirmed', 'failed']),
  timestamp: z.string()
});

export const CircuitBreakerSchema = z.object({
  name: z.string(),
  type: z.enum(['daily_loss_limit', 'single_transaction_limit', 'position_concentration', 'impermanent_loss', 'liquidity_ratio']),
  threshold: z.union([z.number(), z.string()]),
  action: z.enum(['pause', 'rebalance', 'reduce_exposure', 'emergency_stop']),
  isActive: z.boolean(),
  lastTriggered: z.string().optional(),
  cooldownPeriod: z.number()
});

// Export inferred types
export type AssetBalance = z.infer<typeof AssetBalanceSchema>;
export type PortfolioAllocation = z.infer<typeof PortfolioAllocationSchema>;
export type DailyLimit = z.infer<typeof DailyLimitSchema>;
export type TransactionRequest = z.infer<typeof TransactionRequestSchema>;
export type TransactionResponse = z.infer<typeof TransactionResponseSchema>;
export type CircuitBreaker = z.infer<typeof CircuitBreakerSchema>;

// ====================
// ARCFI STATE & SCHEMAS
// ====================

export const InvoiceDataSchema = z.object({
  id: z.string(),
  invoiceNumber: z.string(),
  sellerId: z.string(),
  buyerId: z.string().optional(),
  amount: z.number(),
  currency: z.string(),
  issueDate: z.string(),
  dueDate: z.string(),
  description: z.string(),
  industry: z.string(),
  attachments: z.array(z.string()).optional()
});

export const ArcFiStateSchema = z.object({
  invoiceId: z.string().optional(),
  invoiceData: InvoiceDataSchema.optional(),
  status: z.enum(['draft', 'analyzing', 'approved', 'rejected', 'tokenizing', 'funded', 'settled', 'failed']),
  errors: z.array(z.string()),
  metadata: z.record(z.any()),
  createdAt: z.string(),
  updatedAt: z.string()
});

// ====================
// MONITORING & SYSTEM TYPES
// ====================

export const AgentPerformanceSchema = z.object({
  agentId: AgentRole,
  uptime: z.number(),
  transactionsProcessed: z.number(),
  successRate: z.number(),
  averageResponseTime: z.number(),
  errorCount: z.number(),
  lastActivity: z.string(),
  performanceScore: z.number()
});

export const SystemHealthSchema = z.object({
  agents: z.record(AgentPerformanceSchema),
  wallet: z.object({
    balance: z.string(),
    dailyLimits: z.record(z.number()),
    circuitBreakers: z.array(CircuitBreakerSchema)
  }),
  market: z.object({
    dataFreshness: z.number(),
    connectivity: z.boolean(),
    rateLimits: z.record(z.boolean())
  }),
  blockchain: z.object({
    lastBlock: z.number(),
    gasPrice: z.string(),
    networkStatus: z.string()
  }),
  timestamp: z.string()
});

// Export all types
export type InvoiceData = z.infer<typeof InvoiceDataSchema>;
export type ArcFiState = z.infer<typeof ArcFiStateSchema>;
export type AgentPerformance = z.infer<typeof AgentPerformanceSchema>;
export type SystemHealth = z.infer<typeof SystemHealthSchema>;
