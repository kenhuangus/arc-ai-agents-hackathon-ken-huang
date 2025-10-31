const { query } = require('../database');

class InvoicePool {
  constructor(data) {
    this.id = data.id;
    this.invoiceId = data.invoice_id;
    this.poolName = data.pool_name;
    this.fundingGoal = parseFloat(data.funding_goal);
    this.fundingDeadline = data.funding_deadline;
    this.serviceFee = parseFloat(data.service_fee);
    this.oracleAddr = data.oracle_addr;
    this.status = data.status;
    this.fundedAmount = parseFloat(data.funded_amount || 0);
    this.investorCount = data.investor_count;
    this.contractAddr = data.contract_addr;
    this.emergencyOracle = data.emergency_oracle;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  // Create funding pool for invoice
  static async createForInvoice(invoiceId, poolConfig) {
    // Get invoice details for pool naming
    const invoice = await query('SELECT * FROM invoices WHERE id = $1', [invoiceId]);
    if (invoice.rows.length === 0) {
      throw new Error('Invoice not found');
    }

    const invoiceData = invoice.rows[0];
    const poolName = `ArcFi Pool: ${invoiceData.invoice_number}`;

    const sql = `
      INSERT INTO funding_pools (
        invoice_id, pool_name, funding_goal, funding_deadline,
        service_fee_bps, oracle_addr, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      invoiceId,
      poolName,
      poolConfig.fundingGoal,
      poolConfig.fundingDeadline,
      poolConfig.serviceFee || 500, // 5% default
      poolConfig.oracleAddr,
      'draft'
    ];

    const result = await query(sql, values);
    return new InvoicePool(result.rows[0]);
  }

  // Find pool by ID
  static async findById(id) {
    const sql = 'SELECT * FROM funding_pools WHERE id = $1';
    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      return null;
    }

    return new InvoicePool(result.rows[0]);
  }

  // Find pool by invoice ID
  static async findByInvoiceId(invoiceId) {
    const sql = 'SELECT * FROM funding_pools WHERE invoice_id = $1';
    const result = await query(sql, [invoiceId]);

    if (result.rows.length === 0) {
      return null;
    }

    return new InvoicePool(result.rows[0]);
  }

  // Update pool status
  async updateStatus(newStatus, contractAddress = null) {
    const sql = `
      UPDATE funding_pools
      SET status = $1, contract_addr = COALESCE($2, contract_addr), updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `;

    const result = await query(sql, [newStatus, contractAddress, this.id]);

    if (result.rows.length === 0) {
      throw new Error('Pool not found');
    }

    // Update instance
    Object.assign(this, result.rows[0]);
    return this;
  }

  // Update funded amount
  async updateFundedAmount(newAmount, newInvestorCount = null) {
    const sql = `
      UPDATE funding_pools
      SET funded_amount = $1, investor_count = COALESCE($2, investor_count), updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `;

    const result = await query(sql, [newAmount, newInvestorCount, this.id]);

    if (result.rows.length === 0) {
      throw new Error('Pool not found');
    }

    Object.assign(this, result.rows[0]);
    return this;
  }

  // Get active pools
  static async getActivePools(statusFilter = ['funding'], limit = 20, offset = 0) {
    const placeholders = statusFilter.map((_, i) => `$${i + 2}`).join(',');
    const sql = `
      SELECT fp.*, i.invoice_number, i.amount, i.due_date, i.ai_risk_score, i.industry
      FROM funding_pools fp
      JOIN invoices i ON fp.invoice_id = i.id
      WHERE fp.status IN (${placeholders})
      ORDER BY fp.created_at DESC
      LIMIT $${statusFilter.length + 2} OFFSET $${statusFilter.length + 3}
    `;

    const values = [...statusFilter, limit, offset];
    const result = await query(sql, values);
    return result.rows;
  }

  // Get pool performance metrics
  static async getPoolMetrics(poolId) {
    // Get pool details with invoice information
    const poolSql = `
      SELECT
        fp.*,
        i.invoice_number,
        i.amount as invoice_amount,
        i.due_date,
        i.ai_risk_score,
        i.industry,
        i.seller_id,
        i.buyer_id
      FROM funding_pools fp
      JOIN invoices i ON fp.invoice_id = i.id
      WHERE fp.id = $1
    `;

    const poolResult = await query(poolSql, [poolId]);
    if (poolResult.rows.length === 0) {
      throw new Error('Pool not found');
    }

    const pool = poolResult.rows[0];

    // Get investment breakdown
    const investmentSql = `
      SELECT
        COUNT(*) as total_investments,
        AVG(amount) as avg_investment,
        SUM(amount) as total_invested,
        COUNT(DISTINCT investor_id) as unique_investors
      FROM investments
      WHERE pool_id = $1
    `;

    const investmentResult = await query(investmentSql, [poolId]);
    const investments = investmentResult.rows[0];

    // Calculate metrics
    const fundedPercent = pool.invoice_amount > 0 ? (pool.funded_amount / pool.invoice_amount) * 100 : 0;
    const timeToFund = pool.funded_amount > 0 ?
      (new Date(pool.updated_at) - new Date(pool.created_at)) / (1000 * 60 * 60 * 24) : null; // days

    return {
      poolId: pool.id,
      invoiceNumber: pool.invoice_number,
      invoiceAmount: parseFloat(pool.invoice_amount),
      fundingGoal: parseFloat(pool.funding_goal),
      fundedAmount: parseFloat(pool.funded_amount),
      fundedPercent: Math.round(fundedPercent * 100) / 100,
      status: pool.status,
      riskScore: pool.ai_risk_score,
      industry: pool.industry,
      deadline: pool.funding_deadline,
      createdAt: pool.created_at,
      investmentStats: {
        totalInvestments: parseInt(investments.total_investments),
        uniqueInvestors: parseInt(investments.unique_investors),
        avgInvestment: parseFloat(investments.avg_investment || 0),
        timeToFund: timeToFund ? Math.round(timeToFund * 100) / 100 : null
      }
    };
  }

  // Calculate expected yield for investors
  static async calculateExpectedYield(poolId, investmentAmount) {
    const metrics = await this.getPoolMetrics(poolId);

    const riskScore = metrics.riskScore;
    const timeToMaturity = Math.max(1, Math.ceil(
      (new Date(metrics.deadline) - new Date()) / (1000 * 60 * 60 * 24 * 30)
    )); // months

    // Base yield calculation (simplified for demo)
    const baseYield = 0.05; // 5% base
    const riskPremium = (100 - riskScore) / 1000; // Higher risk = higher yield
    const timePremium = Math.min(timeToMaturity / 12, 0.02); // Max 2% for long term

    const expectedYield = baseYield + riskPremium + timePremium;
    const expectedReturn = investmentAmount * expectedYield * (timeToMaturity / 12);

    return {
      investmentAmount,
      expectedAPY: Math.round(expectedYield * 10000) / 100, // percentage
      timeToMaturity,
      expectedReturn: Math.round(expectedReturn * 100) / 100,
      riskAdjustment: Math.round(riskPremium * 10000) / 100,
      confidence: riskScore > 70 ? 'High' : riskScore > 50 ? 'Medium' : 'Low'
    };
  }

  // Get pools requiring attention (expiring soon, underfunded, etc.)
  static async getPoolsRequiringAttention() {
    const sql = `
      SELECT
        fp.*,
        i.invoice_number,
        i.amount as invoice_amount,
        i.due_date,
        i.ai_risk_score,
        CASE
          WHEN fp.funding_deadline < CURRENT_DATE + INTERVAL '1 day' AND fp.funded_amount < fp.funding_goal THEN 'expiring_soon'
          WHEN fp.funded_amount = 0 AND fp.funding_deadline < CURRENT_DATE + INTERVAL '7 days' THEN 'no_funding'
          WHEN fp.funded_amount > 0 AND fp.funded_amount < (fp.funding_goal * 0.1) THEN 'low_funding'
          ELSE 'normal'
        END as attention_type
      FROM funding_pools fp
      JOIN invoices i ON fp.invoice_id = i.id
      WHERE fp.status = 'funding'
        AND (
          fp.funding_deadline < CURRENT_DATE + INTERVAL '7 days'
          OR fp.funded_amount < (fp.funding_goal * 0.5)
        )
      ORDER BY
        CASE attention_type
          WHEN 'expiring_soon' THEN 1
          WHEN 'no_funding' THEN 2
          WHEN 'low_funding' THEN 3
          ELSE 4
        END,
        fp.funding_deadline ASC
      LIMIT 20
    `;

    const result = await query(sql);
    return result.rows;
  }

  // Convert to JSON-safe object
  toJSON() {
    return {
      id: this.id,
      invoiceId: this.invoiceId,
      poolName: this.poolName,
      fundingGoal: this.fundingGoal,
      fundingDeadline: this.fundingDeadline,
      serviceFee: this.serviceFee,
      oracleAddr: this.oracleAddr,
      emergencyOracle: this.emergencyOracle,
      status: this.status,
      fundedAmount: this.fundedAmount,
      investorCount: this.investorCount,
      contractAddr: this.contractAddr,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = InvoicePool;
