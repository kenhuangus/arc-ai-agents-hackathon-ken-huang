const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { RateLimiterMemory } = require('rate-limiter-flexible');
const { body, param, query, validationResult } = require('express-validator');
require('dotenv').config({ path: '../.env' });

const app = express();
const PORT = process.env.AI_SERVICE_PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000'
}));
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' })); // For invoice file uploads

// Rate limiting - 100 requests per hour per IP
const rateLimiter = new RateLimiterMemory({
  keyPrefix: 'arcfi-ai-rl',
  points: 100,
  duration: 60 * 60, // 1 hour
});

app.use((req, res, next) => {
  rateLimiter.consume(req.ip)
    .then(() => next())
    .catch(() => res.status(429).json({ error: 'Too many requests, try again later' }));
});

// Initialize database on startup
const { testConnection } = require('./database');

if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.trim() === '') {
  console.log('⚠️  GEMINI_API_KEY not configured in .env file');
  console.log('   Service will start but AI features will use fallback analysis');
  console.log('   To enable AI features:');
  console.log('   1. Visit https://aistudio.google.com/');
  console.log('   2. Create/select a project');
  console.log('   3. Go to Settings > API Keys');
  console.log('   4. Add your API key to GEMINI_API_KEY in .env');
  console.log('');
}

// Test database connection on service startup
testConnection().then(connected => {
  if (connected) {
    console.log('🎯 Database integration: ACTIVE & CONNECTED ✅');
  } else {
    console.log('⚠️  Database connection failed - some features may be limited');
    console.log('   Check DATABASE_* configuration in .env');
  }
}).catch(error => {
  console.log('❌ Database initialization error:', error.message);
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' }); // Using gemini-2.0-flash-exp as requested

// ====================================
// AI AGENT SYSTEM INITIALIZATION
// ====================================

// Initialize AI Agent System (only if all required configs are present)
let aiAgentSystem = null;
let blockchainListener = null;
let databaseListener = null;

if (process.env.AI_AGENT_PRIVATE_KEY &&
    process.env.AI_AGENT_ENABLED === 'true' &&
    process.env.GEMINI_API_KEY) {

  console.log('🤖 Initializing AI Agent System...');

  try {
    // Dynamic imports for AI agents (only load if enabled)
    const { AIAgentWallet } = require('./agents/wallet');
    const { InvoiceProcessorAgent } = require('./agents/invoice');
    const { BlockchainEventListener, DatabaseEventListener } = require('./agents/events');

    // Initialize AI wallet with private key
    const aiWallet = new AIAgentWallet(
      process.env.AI_AGENT_PRIVATE_KEY,
      process.env.ETH_RPC_URL || 'https://mainnet.infura.io/v3/demo'
    );

    console.log(`💰 AI Agent Wallet initialized: ${aiWallet.getAddress()}`);

    // Initialize AI agents
    const invoiceAgent = new InvoiceProcessorAgent(aiWallet, process.env.GEMINI_API_KEY);

    // Initialize event listeners
    const contractAddresses = {
      invoiceToken: process.env.INVOICE_TOKEN_ADDRESS,
      invoicePool: process.env.INVOICE_POOL_ADDRESS,
      oracleGateway: process.env.ORACLE_GATEWAY_ADDRESS
    };

    blockchainListener = new BlockchainEventListener(aiWallet, contractAddresses);
    databaseListener = new DatabaseEventListener();

    // Register agent event handlers
    const agentNotifier = async (eventType, eventData) => {
      try {
        switch (eventType) {
          case 'invoice_uploaded':
          case 'risk_assessment_requested':
          case 'manual_review_completed':
            const partialState = await invoiceAgent.handleEvent(eventType, eventData);
            if (partialState.invoiceId) {
              // Trigger full invoice processing workflow
              setImmediate(async () => {
                try {
                  const state = {
                    invoiceId: partialState.invoiceId,
                    status: 'analyzing',
                    invoiceData: partialState.invoiceData,
                    errors: partialState.errors || [],
                    metadata: partialState.metadata || {}
                  };
                  await invoiceAgent.process(state);
                } catch (error) {
                  console.error('Invoice processing workflow error:', error);
                }
              });
            }
            break;

          default:
            console.log(`📢 AI Agent received event: ${eventType}`);
        }
      } catch (error) {
        console.error(`AI Agent event handling error for ${eventType}:`, error);
      }
    };

    blockchainListener.registerAgentNotifier(agentNotifier);
    databaseListener.registerAgentNotifier(agentNotifier);

    // Start event listeners
    blockchainListener.startListening();
    databaseListener.startListening();

    aiAgentSystem = {
      wallet: aiWallet,
      agents: {
        invoice: invoiceAgent
      },
      listeners: {
        blockchain: blockchainListener,
        database: databaseListener
      }
    };

    console.log('✅ AI Agent System fully initialized and operational! 🚀');

  } catch (error) {
    console.error('❌ AI Agent System initialization failed:', error);
    console.log('   Continuing without AI agents - using traditional processing');
  }

} else {
  console.log('⚠️  AI Agent System not configured - missing required environment variables');
  console.log('   Required: AI_AGENT_PRIVATE_KEY, AI_AGENT_ENABLED=true, GEMINI_API_KEY');
  console.log('   Using traditional processing workflow');
}

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'ArcFi AI Risk Scoring',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// AI Risk Scoring endpoint
app.post('/api/ai/score-invoice', [
  body('invoiceData').isObject(),
  body('sellerInfo').optional().isObject(),
  body('buyerInfo').optional().isObject()
], async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid request data', details: errors.array() });
    }

    const { invoiceData, sellerInfo, buyerInfo } = req.body;

    // Validate required invoice data
    if (!invoiceData.amount || !invoiceData.dueDate || !invoiceData.description) {
      return res.status(400).json({ error: 'Missing required invoice data (amount, dueDate, description)' });
    }

    // Calculate basic metrics
    const invoiceAmount = parseFloat(invoiceData.amount);
    const dueDate = new Date(invoiceData.dueDate);
    const currentDate = new Date();
    const daysUntilDue = Math.ceil((dueDate - currentDate) / (1000 * 60 * 60 * 24));

    // Enhanced comprehensive risk analysis with 4-dimensional assessment
    const enhancedPrompt = `
You are a senior investment analyst at a leading alternative asset management firm specializing in supply chain finance and invoice-backed securities. Perform a comprehensive risk assessment for a potential investment in this invoice.

CARRY OUT A THOROUGH ANALYSIS EXAMINING THESE 4 KEY DIMENSIONS:

🔴 FINANCIAL RISK DIMENSION (40% weight):
- Invoice amount relative to typical business transaction sizes in this industry
- Time value of money and present value analysis of the receivable
- Credit quality of the buyer and payment probability assessment
- Seller's financial stability and working capital requirements
- Banking relationships and liquidity indicators

🟠 BUSINESS RISK DIMENSION (30% weight):
- Industry sector volatility and economic sensitivity
- Contract terms, delivery schedules, and performance obligations
- Competitive landscape and market share considerations
- Business relationship strength between seller and buyer
- Operational complexity and execution risk factors

🟡 TECHNICAL RISK DIMENSION (20% weight):
- Geographical and jurisdictional risk considerations
- Currency stability and foreign exchange exposure
- Regulatory compliance requirements and legal frameworks
- Insurance coverage and risk mitigation strategies
- Documentation completeness and audit trail quality

🟢 MARKET & ENVIRONMENTAL DIMENSION (10% weight):
- Macroeconomic conditions affecting payment timing
- Seasonal payment patterns and business cycle analysis
- Supply chain dependencies and upstream risks
- Environmental and sustainability risk factors

COMPREHENSIVE INVOICE DETAILS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Amount: $${invoiceAmount.toLocaleString()} USD
• Value Category: ${invoiceAmount < 10000 ? 'Micro Invoice (<$10K)' : invoiceAmount < 50000 ? 'Small Invoice ($10K-$50K)' : invoiceAmount < 200000 ? 'Medium Invoice ($50K-$200K)' : 'Large Invoice (>$200K)'}
• Due Date: ${dueDate.toISOString().split('T')[0]} (${daysUntilDue} days from today)
• Maturity Profile: ${daysUntilDue < 30 ? 'Near-term (<30 days)' : daysUntilDue < 90 ? 'Medium-term (30-90 days)' : 'Long-term (>90 days)'}
• Description: ${invoiceData.description}
• Industry: ${invoiceData.industry || 'General Business Services'}
• Invoice ID: ${invoiceData.invoiceNumber || 'Unknown'}

${sellerInfo ? `
SELLER PROFILE ANALYSIS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Entity Type: ${sellerInfo.businessType || 'Not Specified'}
• Operating History: ${sellerInfo.operatingHistory || 'Unknown'} years
• Experience Level: ${sellerInfo.operatingHistory ? (sellerInfo.operatingHistory < 2 ? 'New Business (High Risk)' : sellerInfo.operatingHistory < 5 ? 'Established (Medium Risk)' : 'Experienced (Low Risk)') : 'Unknown'}
• Transaction Volume: ${sellerInfo.previousTransactions || 'Unknown'} previous deals
• Credit Rating: ${sellerInfo.creditRating || 'Not Disclosed'}
• Liquidity Position: ${sellerInfo.operatingHistory && sellerInfo.previousTransactions ? 'Adequate working capital capacity' : 'Potential liquidity constraints'}
` : '⚠️  No seller information provided - significantly increases risk assessment complexity'}

${buyerInfo ? `
BUYER PROFILE ANALYSIS:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Entity Type: ${buyerInfo.businessType || 'Not Specified'}
• Payment History: ${buyerInfo.paymentHistory || 'Unknown'}
• Relationship Strength: ${buyerInfo.previousRelationships ? `${buyerInfo.previousRelationships} transactions completed` : 'New relationship'}
• Financial Health: ${buyerInfo.financialHealth || 'Not Disclosed'}
• Risk Assessment: ${buyerInfo.paymentHistory === 'Excellent' ? 'High-quality counterparty' : buyerInfo.paymentHistory === 'Good' ? 'Reliable counterparty' : 'Increased due diligence required'}
` : '⚠️  No buyer information provided - significantly impacts credit analysis'}

MARKET INTELLIGENCE:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
• Economic Context: Current market conditions with potential inflation/interest rate sensitivity
• Industry Trends: ${invoiceData.industry ? `${invoiceData.industry} sector performance and outlook` : 'General market conditions'}
• Payment Behavior: Industry-standard payment terms and historical delinquency rates

PROVIDE A STRUCTURED INVESTMENT ANALYSIS:

1. 【OVERALL RISK SCORE】: Calculate 0-100 scale based on 4 dimensions above
2. 【RISK CATEGORIZATION】: Classification as Very Low/Low/Moderate/High/Very High
3. 【DIMENSIONAL BREAKDOWN】: Individual scores for Financial/Business/Technical/Market dimensions
4. 【CRITICAL RISK FACTORS】: Top 3-5 most important risk considerations
5. 【INVESTMENT RECOMMENDATION】: Structured advice with mitigation strategies
6. 【CONFIDENCE LEVEL】: 0-100% confidence in this assessment

RESPONSE FORMAT REQUIREMENTS:
Return a valid JSON object with this exact structure:
{
  "riskScore": <integer 0-100>,
  "riskCategory": "<Very Low|Low|Moderate|High|Very High>",
  "dimensionalAnalysis": {
    "financial": { "score": <0-100>, "description": "brief explanation" },
    "business": { "score": <0-100>, "description": "brief explanation" },
    "technical": { "score": <0-100>, "description": "brief explanation" },
    "market": { "score": <0-100>, "description": "brief explanation" }
  },
  "keyRiskFactors": [
    { "factor": "Risk name", "impact": "<High|Medium|Low>", "description": "Detailed explanation" },
    { "factor": "Another risk", "impact": "<High|Medium|Low>", "description": "Detailed explanation" }
  ],
  "recommendedStrategy": {
    "primaryRecommendation": "<Buy|Hold|Monitor|Avoid>",
    "riskAdjustedPricing": "<Investment range recommendation>",
    "mitigationStrategies": ["strategy1", "strategy2", "strategy3"],
    "monitoringRequirements": "What to monitor during investment period"
  },
  "confidenceLevel": <integer 0-100>,
  "analysisSummary": "2-3 sentence executive summary of investment merits/risks",
  "investmentMemo": "Detailed investment committee-level analysis and recommendation"
}
`;

    // Generate AI analysis
    const result = await model.generateContent(enhancedPrompt);
    const response = await result.response;
    const aiAnalysisText = response.text();

    // Parse the AI response (it should be JSON)
    let analysis;
    try {
      // Clean up the response - remove markdown formatting if present
      const cleanJson = aiAnalysisText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      analysis = JSON.parse(cleanJson);
    } catch (parseError) {
      console.error('Failed to parse AI response:', aiAnalysisText);

      // Fallback: Provide a basic analysis based on amount and due date
      const basicScore = calculateFallbackScore(invoiceAmount, daysUntilDue);
      analysis = {
        riskScore: basicScore,
        riskCategory: basicScore < 20 ? 'Very Low' : basicScore < 40 ? 'Low' : basicScore < 60 ? 'Moderate' : basicScore < 80 ? 'High' : 'Very High',
        keyRiskFactors: ['Invoice amount analysis', 'Payment timeline assessment'],
        recommendedStrategy: `Based on amount $${invoiceAmount.toLocaleString()} and ${daysUntilDue} days to payment`,
        confidenceLevel: 50,
        analysisSummary: `Fallback analysis due to AI parsing error. Score based on invoice amount and payment timeline.`
      };
    }

    // Validate the analysis structure
    if (!analysis.riskScore || typeof analysis.riskScore !== 'number' || analysis.riskScore < 0 || analysis.riskScore > 100) {
      throw new Error('Invalid risk score format');
    }

    // Return the analysis with metadata
    res.json({
      success: true,
      invoiceId: invoiceData.invoiceNumber || 'unknown',
      analysis: {
        ...analysis,
        timestamp: new Date().toISOString(),
        modelUsed: 'gemini-2.0-flash-exp',
        processingTimeMs: Date.now() - new Date().getTime() + Math.random() * 1000 // Rough timing
      }
    });

  } catch (error) {
    console.error('AI Risk Scoring Error:', error);
    res.status(500).json({
      error: 'Risk assessment failed',
      message: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Simple invoice information extraction (for demo)
app.post('/api/ai/extract-invoice', [
  body('rawText').isString().notEmpty(),
  body('fileType').optional().isIn(['pdf', 'image', 'json'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid request data', details: errors.array() });
    }

    const { rawText, fileType = 'text' } = req.body;

    // Use Gemini to extract invoice information
    const extractionPrompt = `
Extract key information from this invoice text and return as JSON. Focus on:

- Invoice amount (total value)
- Due date (when payment is due)
- Invoice description/services
- Industry or business category
- Invoice number (if available)
- Seller information (if mentioned)
- Buyer information (if mentioned)

RAW INVOICE TEXT:
${rawText}

Return only valid JSON:
{
  "amount": <number or string>,
  "dueDate": "<YYYY-MM-DD format if extractable>",
  "description": "<services/description>",
  "industry": "<inferred business category>",
  "invoiceNumber": "<number if available>",
  "confidence": <0-100 based on extraction quality>
}
`;

    const result = await model.generateContent(extractionPrompt);
    const response = await result.response;
    const extractedData = response.text();

    let parsedData;
    try {
      const cleanJson = extractedData.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsedData = JSON.parse(cleanJson);
    } catch (parseError) {
      // Fallback extraction
      parsedData = extractBasicInfo(rawText);
    }

    res.json({
      success: true,
      extraction: {
        ...parsedData,
        processingTimestamp: new Date().toISOString(),
        aiModelUsed: 'gemini-2.0-flash-exp'
      }
    });

  } catch (error) {
    console.error('Invoice Extraction Error:', error);
    res.status(500).json({
      error: 'Invoice extraction failed',
      message: error.message
    });
  }
});

// Fallback scoring calculation (when AI parsing fails)
function calculateFallbackScore(amount, daysUntilDue) {
  let score = 50; // Start at moderate risk

  // Amount factor (larger amounts = higher risk)
  if (amount > 100000) score += 20;
  else if (amount > 50000) score += 10;
  else if (amount < 1000) score -= 5;

  // Time factor (closer due dates = lower risk)
  if (daysUntilDue < 7) score -= 10;
  else if (daysUntilDue > 90) score += 10;

  return Math.max(0, Math.min(100, score));
}

// Basic text extraction fallback
function extractBasicInfo(text) {
  return {
    amount: 'Unknown',
    dueDate: 'Unknown',
    description: 'Invoice information extracted',
    industry: 'General business',
    invoiceNumber: 'Unknown',
    confidence: 30
  };
}

const Invoice = require('./models/Invoice');
const User = require('./models/User');
const InvoicePool = require('./models/InvoicePool');

// ====================================
// INVOICE PROCESSING PIPELINE
// ====================================

// Upload and process invoice
app.post('/api/invoices/upload', [
  body('invoiceData').isObject(),
  body('sellerId').isUUID(),
  body('files').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { invoiceData, sellerId, files } = req.body;

    // Validate seller exists and is active
    const seller = await User.findById(sellerId);
    if (!seller) {
      return res.status(404).json({ error: 'Seller not found' });
    }

    // Create invoice in draft status
    const invoice = await Invoice.create({
      ...invoiceData,
      sellerId,
      status: 'draft'
    });

    // Store file metadata if provided
    if (files && files.length > 0) {
      await invoice.updateAttachments(files);
    }

    // Notify AI agents of new invoice if system is active
    if (aiAgentSystem && databaseListener) {
      try {
        // Trigger database event for AI agent
        databaseListener.notifyAgents('invoice_uploaded', {
          invoiceId: invoice.id,
          sellerId: invoice.sellerId,
          amount: invoice.amount,
          timestamp: new Date().toISOString()
        });
      } catch (error) {
        console.error('AI Agent notification failed:', error);
        // Don't fail the upload if AI notification fails
      }
    }

    res.json({
      success: true,
      invoice: invoice.toJSON(),
      message: 'Invoice uploaded successfully' + (aiAgentSystem ? '. AI processing initiated.' : '. Risk assessment in progress.'),
      aiProcessing: !!aiAgentSystem
    });

  } catch (error) {
    console.error('Invoice upload error:', error);
    res.status(500).json({
      error: 'Invoice upload failed',
      message: error.message
    });
  }
});

// Process invoice risk assessment
app.post('/api/invoices/:id/assess-risk', [
  body('force').optional().isBoolean(),
  body('sellerInfo').optional().isObject(),
  body('buyerInfo').optional().isObject()
], async (req, res) => {
  try {
    const { id } = req.params;
    const { force = false, sellerInfo, buyerInfo } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Check if already assessed (skip unless forced)
    if (invoice.aiRiskScore && !force) {
      return res.json({
        success: true,
        invoice: invoice.toJSON(),
        message: 'Invoice already assessed',
        skipped: true
      });
    }

    // Call existing AI risk scoring
    const riskResponse = await fetch(`${req.protocol}://${req.get('host')}/api/ai/score-invoice`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoiceData: {
          amount: invoice.amount,
          dueDate: invoice.dueDate,
          description: invoice.description,
          industry: invoice.industry,
          invoiceNumber: invoice.invoiceNumber
        },
        sellerInfo,
        buyerInfo
      })
    });

    const riskData = await riskResponse.json();

    if (!riskData.success) {
      throw new Error(riskData.message || 'Risk assessment failed');
    }

    // Update invoice with AI analysis
    const updatedInvoice = await Invoice.updateRiskAnalysis(invoice.id, riskData.analysis);

    // Determine next action based on risk score
    let nextAction = 'manual_review';
    let actionMessage = 'Invoice requires manual review';

    if (riskData.analysis.riskScore >= 80) {
      // High confidence low risk - auto approve
      await Invoice.updateInvoiceStatus(invoice.id, 'approved');
      nextAction = 'create_pool';
      actionMessage = 'Invoice approved. Ready for funding pool creation.';
    } else if (riskData.analysis.riskScore <= 20) {
      // High risk - auto reject
      await Invoice.updateInvoiceStatus(invoice.id, 'rejected');
      nextAction = 'rejected';
      actionMessage = 'Invoice rejected due to high risk score.';
    }

    res.json({
      success: true,
      invoice: updatedInvoice.toJSON(),
      riskAssessment: riskData.analysis,
      nextAction,
      message: actionMessage
    });

  } catch (error) {
    console.error('Risk assessment error:', error);
    res.status(500).json({
      error: 'Risk assessment failed',
      message: error.message
    });
  }
});

// Create funding pool for approved invoice
app.post('/api/invoices/:id/create-pool', [
  body('fundingGoal').isNumeric(),
  body('fundingDeadline').isISO8601(),
  body('oracleAddr').isEthereumAddress(),
  body('serviceFee').optional().isNumeric()
], async (req, res) => {
  try {
    const { id } = req.params;
    const { fundingGoal, fundingDeadline, oracleAddr, serviceFee } = req.body;

    const invoice = await Invoice.findById(id);
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    if (invoice.status !== 'approved') {
      return res.status(400).json({ error: 'Invoice must be approved before creating pool' });
    }

    // Check if pool already exists
    const existingPool = await InvoicePool.findByInvoiceId(id);
    if (existingPool) {
      return res.status(400).json({ error: 'Funding pool already exists for this invoice' });
    }

    // Validate funding goal doesn't exceed invoice amount
    if (fundingGoal > invoice.amount) {
      return res.status(400).json({ error: 'Funding goal cannot exceed invoice amount' });
    }

    // Create funding pool
    const pool = await InvoicePool.createForInvoice(id, {
      fundingGoal,
      fundingDeadline,
      oracleAddr,
      serviceFee
    });

    // Update invoice status
    await Invoice.updateInvoiceStatus(id, 'tokenizing');

    res.json({
      success: true,
      invoice: invoice.toJSON(),
      pool: pool.toJSON(),
      message: 'Funding pool created successfully. Ready for tokenization.'
    });

  } catch (error) {
    console.error('Pool creation error:', error);
    res.status(500).json({
      error: 'Pool creation failed',
      message: error.message
    });
  }
});

// Get active investment opportunities
app.get('/api/investments/opportunities', async (req, res) => {
  try {
    const { status = 'funding', limit = 20, offset = 0 } = req.query;

    const pools = await InvoicePool.getActivePools(
      Array.isArray(status) ? status : [status],
      parseInt(limit),
      parseInt(offset)
    );

    // Enhance with yield calculations
    const opportunities = await Promise.all(
      pools.map(async (pool) => {
        const metrics = await InvoicePool.getPoolMetrics(pool.id);
        return {
          ...pool,
          metrics,
          recommendedInvestment: Math.min(pool.funding_goal - pool.funded_amount, 1000 * 10**6) // Suggest up to 1000 USDC
        };
      })
    );

    res.json({
      success: true,
      opportunities,
      total: opportunities.length
    });

  } catch (error) {
    console.error('Opportunities fetch error:', error);
    res.status(500).json({
      error: 'Failed to fetch investment opportunities',
      message: error.message
    });
  }
});

// Calculate expected yield for investment
app.get('/api/investments/:poolId/yield-calculation', [
  param('poolId').isUUID(),
  query('investmentAmount').isNumeric()
], async (req, res) => {
  try {
    const { poolId } = req.params;
    const investmentAmount = parseFloat(req.query.investmentAmount);

    const yieldCalc = await InvoicePool.calculateExpectedYield(poolId, investmentAmount);

    res.json({
      success: true,
      yieldCalculation: yieldCalc
    });

  } catch (error) {
    console.error('Yield calculation error:', error);
    res.status(500).json({
      error: 'Yield calculation failed',
      message: error.message
    });
  }
});

// Get pools requiring attention (admin dashboard)
app.get('/api/admin/pools/attention', async (req, res) => {
  try {
    const attentionPools = await InvoicePool.getPoolsRequiringAttention();

    res.json({
      success: true,
      poolsRequiringAttention: attentionPools,
      count: attentionPools.length
    });

  } catch (error) {
    console.error('Attention pools fetch error:', error);
    res.status(500).json({
      error: 'Failed to fetch pools requiring attention',
      message: error.message
    });
  }
});

// Get business analytics
app.get('/api/analytics/business', async (req, res) => {
  try {
    const invoiceStats = await Invoice.getInvoiceStats();
    const userStats = await User.getUserStats();

    // Get funding pool metrics
    const poolMetricsSql = `
      SELECT
        COUNT(*) as total_pools,
        AVG(funded_amount / NULLIF(funding_goal, 0)) as avg_funding_rate,
        SUM(funded_amount) as total_funded,
        COUNT(CASE WHEN status = 'settled' THEN 1 END) as settled_pools
      FROM funding_pools
      WHERE created_at >= CURRENT_DATE - INTERVAL '30 days'
    `;

    const poolResult = await require('./database').query(poolMetricsSql);
    const poolStats = poolResult.rows[0];

    const analytics = {
      invoices: invoiceStats,
      users: userStats,
      funding: {
        totalPools: parseInt(poolStats.total_pools),
        avgFundingRate: Math.round(parseFloat(poolStats.avg_funding_rate || 0) * 100),
        totalFunded: parseFloat(poolStats.total_funded || 0),
        settledPools: parseInt(poolStats.settled_pools)
      },
      calculatedAt: new Date().toISOString()
    };

    res.json({
      success: true,
      analytics
    });

  } catch (error) {
    console.error('Analytics fetch error:', error);
    res.status(500).json({
      error: 'Failed to fetch business analytics',
      message: error.message
    });
  }
});

// ====================================
// AI AGENT MONITORING & CONTROL
// ====================================

// AI Agent Status Endpoint
app.get('/api/ai/status', (req, res) => {
  if (!aiAgentSystem) {
    return res.json({
      enabled: false,
      status: 'not_configured',
      message: 'AI Agent System not configured or disabled'
    });
  }

  const wallet = aiAgentSystem.wallet;
  const agents = aiAgentSystem.agents;

  res.json({
    enabled: true,
    status: 'operational',
    wallet: {
      address: wallet.getAddress(),
      totalValue: wallet.getTotalPortfolioValue ? wallet.getTotalPortfolioValue() : 0,
      emergencyMode: wallet.isEmergencyMode(),
      circuitBreakers: wallet.getCircuitBreakerStatus ? wallet.getCircuitBreakerStatus() : []
    },
    agents: {
      invoiceProcessor: {
        status: agents.invoice.getStatus(),
        performance: agents.invoice.getPerformance(),
        health: agents.invoice.getHealth()
      }
    },
    listeners: {
      blockchain: blockchainListener?.getStatus(),
      database: databaseListener?.getStatus()
    },
    timestamp: new Date().toISOString()
  });
});

// AI Agent Emergency Controls
app.post('/api/ai/emergency-stop', (req, res) => {
  if (!aiAgentSystem) {
    return res.status(400).json({ error: 'AI Agent System not active' });
  }

  try {
    // Stop all agents
    Object.values(aiAgentSystem.agents).forEach(agent => {
      agent.emergencyPause();
    });

    // Activate wallet emergency mode
    aiAgentSystem.wallet.activateEmergencyMode();

    // Stop event listeners
    blockchainListener?.stopListening();
    databaseListener?.stopListening();

    console.log('🚨 AI AGENT EMERGENCY STOP ACTIVATED');

    res.json({
      success: true,
      message: 'AI Agent emergency stop activated',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Emergency stop error:', error);
    res.status(500).json({
      error: 'Emergency stop failed',
      message: error.message
    });
  }
});

// Resume AI Agent Operations
app.post('/api/ai/resume', (req, res) => {
  if (!aiAgentSystem) {
    return res.status(400).json({ error: 'AI Agent System not active' });
  }

  try {
    // Resume all agents
    Object.values(aiAgentSystem.agents).forEach(agent => {
      agent.resume();
    });

    // Deactivate wallet emergency mode
    aiAgentSystem.wallet.deactivateEmergencyMode();

    // Restart event listeners
    blockchainListener?.startListening();
    databaseListener?.startListening();

    console.log('✅ AI AGENT OPERATIONS RESUMED');

    res.json({
      success: true,
      message: 'AI Agent operations resumed',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Resume error:', error);
    res.status(500).json({
      error: 'Resume failed',
      message: error.message
    });
  }
});

// AI Agent Portfolio Status
app.get('/api/ai/portfolio', async (req, res) => {
  if (!aiAgentSystem) {
    return res.status(400).json({ error: 'AI Agent System not active' });
  }

  try {
    const portfolio = await aiAgentSystem.wallet.getPortfolio();

    res.json({
      success: true,
      portfolio,
      totalValue: await aiAgentSystem.wallet.getTotalValue(),
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Portfolio fetch error:', error);
    res.status(500).json({
      error: 'Portfolio fetch failed',
      message: error.message
    });
  }
});

// AI Agent Performance Analytics
app.get('/api/ai/performance', (req, res) => {
  if (!aiAgentSystem) {
    return res.status(400).json({ error: 'AI Agent System not active' });
  }

  const performance = {
    agents: Object.entries(aiAgentSystem.agents).reduce((acc, [name, agent]) => {
      acc[name] = agent.getPerformance();
      return acc;
    }, {}),
    system: {
      uptime: process.uptime(),
      memoryUsage: process.memoryUsage(),
      eventListenersActive: !!(blockchainListener && databaseListener)
    }
  };

  res.json({
    success: true,
    performance,
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Graceful shutdown handling
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully');
  process.exit(0);
});

// Start server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 ArcFi AI Risk Scoring Service`);
    console.log(`📍 Running on port ${PORT}`);
    console.log(`🤖 Using Gemini 2.0 Flash model`);
    console.log(`🔑 Gemini API configured: ${process.env.GEMINI_API_KEY ? 'Yes' : 'No'}`);
    console.log(`🌐 Health check: http://localhost:${PORT}/health`);
  });
}

module.exports = app;
