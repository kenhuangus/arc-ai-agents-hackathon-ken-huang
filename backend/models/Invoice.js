const { query } = require('../database');

class Invoice {
  constructor(data) {
    this.id = data.id;
    this.invoiceNumber = data.invoice_number;
    this.sellerId = data.seller_id;
    this.buyerId = data.buyer_id;
    this.amount = parseFloat(data.amount);
    this.currency = data.currency;
    this.issueDate = data.issue_date;
    this.dueDate = data.due_date;
    this.description = data.description;
    this.industry = data.industry;
    this.aiRiskScore = data.ai_risk_score;
    this.riskCategory = data.risk_category;
    this.aiAnalysis = data.ai_analysis;
    this.aiProcessedAt = data.ai_processed_at;
    this.status = data.status;
    this.tokenAddress = data.token_address;
    this.tokenId = data.token_id;
    this.blockchainHash = data.blockchain_hash;
    this.ipfsHash = data.ipfs_hash;
    this.attachments = data.attachments;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  // Create a new invoice
  static async create(invoiceData) {
    const sql = `
      INSERT INTO invoices (
        invoice_number, seller_id, buyer_id, amount, currency,
        issue_date, due_date, description, industry
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      invoiceData.invoiceNumber,
      invoiceData.sellerId,
      invoiceData.buyerId,
      invoiceData.amount,
      invoiceData.currency || 'USD',
      invoiceData.issueDate,
      invoiceData.dueDate,
      invoiceData.description,
      invoiceData.industry
    ];

    try {
      const result = await query(sql, values);
      return new Invoice(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        throw new Error('Invoice number already exists');
      }
      throw error;
    }
  }

  // Find invoice by ID
  static async findById(id) {
    const sql = 'SELECT * FROM invoices WHERE id = $1';
    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      return null;
    }

    return new Invoice(result.rows[0]);
  }

  // Find invoice by invoice number
  static async findByNumber(invoiceNumber) {
    const sql = 'SELECT * FROM invoices WHERE invoice_number = $1';
    const result = await query(sql, [invoiceNumber]);

    if (result.rows.length === 0) {
      return null;
    }

    return new Invoice(result.rows[0]);
  }

  // Get invoices for a user (as seller or buyer)
  static async getUserInvoices(userId, role = 'seller', limit = 20, offset = 0) {
    const column = role === 'seller' ? 'seller_id' : 'buyer_id';
    const sql = `
      SELECT * FROM invoices
      WHERE ${column} = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await query(sql, [userId, limit, offset]);
    return result.rows.map(row => new Invoice(row));
  }

  // Update AI risk analysis
  static async updateRiskAnalysis(invoiceId, aiData) {
    const sql = `
      UPDATE invoices
      SET
        ai_risk_score = $1,
        risk_category = $2,
        ai_analysis = $3,
        ai_processed_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $4
      RETURNING *
    `;

    const values = [
      aiData.riskScore,
      aiData.riskCategory,
      JSON.stringify(aiData.analysis || {}),
      invoiceId
    ];

    const result = await query(sql, values);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found');
    }

    return new Invoice(result.rows[0]);
  }

  // Tokenize invoice (update blockchain status)
  static async tokenizeInvoice(invoiceId, tokenAddress, tokenId, blockchainHash) {
    const sql = `
      UPDATE invoices
      SET
        status = 'tokenized',
        token_address = $2,
        token_id = $3,
        blockchain_hash = $4,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status = 'draft'
      RETURNING *
    `;

    const values = [invoiceId, tokenAddress, tokenId, blockchainHash];
    const result = await query(sql, values);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found or not in draft status');
    }

    return new Invoice(result.rows[0]);
  }

  // Finance invoice (completed funding)
  static async financeInvoice(invoiceId, fundingPoolId) {
    // Update invoice status
    const invoiceSql = `
      UPDATE invoices
      SET status = 'financed', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status = 'tokenized'
      RETURNING *
    `;

    const invoiceResult = await query(invoiceSql, [invoiceId]);

    if (invoiceResult.rows.length === 0) {
      throw new Error('Invoice not found or not tokenized');
    }

    return new Invoice(invoiceResult.rows[0]);
  }

  // Settle invoice (completed payment)
  static async settleInvoice(invoiceId) {
    const sql = `
      UPDATE invoices
      SET status = 'settled', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND status = 'financed'
      RETURNING *
    `;

    const result = await query(sql, [invoiceId]);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found or not financed');
    }

    return new Invoice(result.rows[0]);
  }

  // Default invoice (payment failed)
  static async defaultInvoice(invoiceId) {
    const sql = `
      UPDATE invoices
      SET status = 'defaulted', updated_at = CURRENT_TIMESTAMP
      WHERE id = $1
      RETURNING *
    `;

    const result = await query(sql, [invoiceId]);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found');
    }

    return new Invoice(result.rows[0]);
  }

  // Update invoice status (generic method for status updates)
  static async updateInvoiceStatus(invoiceId, newStatus) {
    const validStatuses = ['draft', 'tokenizing', 'approved', 'rejected', 'financed', 'settled', 'defaulted'];
    if (!validStatuses.includes(newStatus)) {
      throw new Error(`Invalid status: ${newStatus}`);
    }

    const sql = `
      UPDATE invoices
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    const result = await query(sql, [newStatus, invoiceId]);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found');
    }

    return new Invoice(result.rows[0]);
  }

  // Get invoices by status
  static async getInvoicesByStatus(status, limit = 50, offset = 0) {
    const sql = `
      SELECT * FROM invoices
      WHERE status = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await query(sql, [status, limit, offset]);
    return result.rows.map(row => new Invoice(row));
  }

  // Get invoices due soon (within next 30 days)
  static async getInvoicesDueSoon(limit = 50) {
    const sql = `
      SELECT * FROM invoices
      WHERE due_date >= CURRENT_DATE
        AND due_date <= CURRENT_DATE + INTERVAL '30 days'
        AND status IN ('draft', 'tokenized', 'financed')
      ORDER BY due_date ASC
      LIMIT $1
    `;

    const result = await query(sql, [limit]);
    return result.rows.map(row => new Invoice(row));
  }

  // Get invoices requiring risk analysis
  static async getInvoicesNeedingRiskAnalysis(limit = 50) {
    const sql = `
      SELECT * FROM invoices
      WHERE ai_risk_score IS NULL
        AND status = 'draft'
        AND due_date > CURRENT_DATE + INTERVAL '7 days'
      ORDER BY created_at DESC
      LIMIT $1
    `;

    const result = await query(sql, [limit]);
    return result.rows.map(row => new Invoice(row));
  }

  // Get invoice statistics
  static async getInvoiceStats() {
    const sql = `
      SELECT
        status,
        COUNT(*) as count,
        SUM(amount) as total_amount,
        AVG(amount) as avg_amount,
        AVG(ai_risk_score) as avg_risk_score
      FROM invoices
      GROUP BY status
      ORDER BY count DESC
    `;

    const result = await query(sql);

    const stats = {
      total: 0,
      byStatus: {},
      totals: {
        totalAmount: 0,
        avgAmount: 0,
        avgRiskScore: 0
      }
    };

    result.rows.forEach(row => {
      const status = row.status;
      stats.byStatus[status] = {
        count: parseInt(row.count),
        totalAmount: parseFloat(row.total_amount || 0),
        avgAmount: parseFloat(row.avg_amount || 0),
        avgRiskScore: row.avg_risk_score ? Math.round(parseFloat(row.avg_risk_score) * 100) / 100 : null
      };
      stats.total += parseInt(row.count);
    });

    return stats;
  }

  // Save attachments metadata
  async updateAttachments(attachments) {
    const sql = `
      UPDATE invoices
      SET attachments = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    const result = await query(sql, [JSON.stringify(attachments), this.id]);

    if (result.rows.length === 0) {
      throw new Error('Invoice not found');
    }

    // Update instance
    this.attachments = attachments;
    this.updatedAt = result.rows[0].updated_at;

    return this;
  }

  // Convert to JSON-safe object
  toJSON() {
    return {
      id: this.id,
      invoiceNumber: this.invoiceNumber,
      sellerId: this.sellerId,
      buyerId: this.buyerId,
      amount: this.amount,
      currency: this.currency,
      issueDate: this.issueDate,
      dueDate: this.dueDate,
      description: this.description,
      industry: this.industry,
      aiRiskScore: this.aiRiskScore,
      riskCategory: this.riskCategory,
      aiAnalysis: this.aiAnalysis,
      aiProcessedAt: this.aiProcessedAt,
      status: this.status,
      tokenAddress: this.tokenAddress,
      tokenId: this.tokenId,
      blockchainHash: this.blockchainHash,
      ipfsHash: this.ipfsHash,
      attachments: this.attachments,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = Invoice;
