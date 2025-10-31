const { query } = require('../database');

class User {
  constructor(data) {
    this.id = data.id;
    this.ethereumAddress = data.ethereum_address;
    this.email = data.email;
    this.role = data.role;
    this.kycVerified = data.kyc_verified;
    this.kycProvider = data.kyc_provider;
    this.kycVerifiedAt = data.kyc_verified_at;
    this.reputationScore = data.reputation_score;
    this.createdAt = data.created_at;
    this.updatedAt = data.updated_at;
  }

  // Create a new user
  static async create(userData) {
    const sql = `
      INSERT INTO users (
        ethereum_address, email, role, kyc_verified,
        kyc_provider, kyc_verified_at, reputation_score
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const values = [
      userData.ethereumAddress,
      userData.email,
      userData.role || 'investor',
      userData.kycVerified || false,
      userData.kycProvider,
      userData.kycVerifiedAt,
      userData.reputationScore || 50
    ];

    try {
      const result = await query(sql, values);
      return new User(result.rows[0]);
    } catch (error) {
      if (error.code === '23505') { // Unique constraint violation
        throw new Error('User with this Ethereum address already exists');
      }
      throw error;
    }
  }

  // Find user by Ethereum address
  static async findByAddress(ethereumAddress) {
    const sql = 'SELECT * FROM users WHERE ethereum_address = $1';
    const result = await query(sql, [ethereumAddress]);

    if (result.rows.length === 0) {
      return null;
    }

    return new User(result.rows[0]);
  }

  // Find user by ID
  static async findById(id) {
    const sql = 'SELECT * FROM users WHERE id = $1';
    const result = await query(sql, [id]);

    if (result.rows.length === 0) {
      return null;
    }

    return new User(result.rows[0]);
  }

  // Get users by role
  static async getUsersByRole(role, limit = 50, offset = 0) {
    const sql = 'SELECT * FROM users WHERE role = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3';
    const result = await query(sql, [role, limit, offset]);

    return result.rows.map(row => new User(row));
  }

  // Update user profile
  static async updateUserProfile(id, updateData) {
    const fields = [];
    const values = [];
    let paramIndex = 1;

    Object.keys(updateData).forEach(key => {
      const dbKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      fields.push(`${dbKey} = $${paramIndex}`);
      values.push(updateData[key]);
      paramIndex++;
    });

    if (fields.length === 0) {
      throw new Error('No fields to update');
    }

    const sql = `
      UPDATE users
      SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    values.push(id);

    const result = await query(sql, values);

    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    return new User(result.rows[0]);
  }

  // Get user statistics
  static async getUserStats() {
    const sql = `
      SELECT
        role,
        COUNT(*) as count,
        AVG(reputation_score) as avg_reputation,
        COUNT(CASE WHEN kyc_verified THEN 1 END) as kyc_verified_count
      FROM users
      GROUP BY role
      ORDER BY count DESC
    `;

    const result = await query(sql);

    const stats = {};
    result.rows.forEach(row => {
      stats[row.role] = {
        count: parseInt(row.count),
        avgReputation: Math.round(parseFloat(row.avg_reputation) * 100) / 100,
        kycVerifiedCount: parseInt(row.kyc_verified_count)
      };
    });

    return stats;
  }

  // Update reputation score
  async updateReputationScore(newScore) {
    const sql = `
      UPDATE users
      SET reputation_score = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    const result = await query(sql, [newScore, this.id]);

    if (result.rows.length === 0) {
      throw new Error('User not found');
    }

    // Update instance properties
    this.reputationScore = newScore;
    this.updatedAt = result.rows[0].updated_at;

    return this;
  }

  // Get user's invoices (as seller or buyer)
  async getInvoices(limit = 20, offset = 0) {
    const sql = `
      SELECT i.* FROM invoices i
      WHERE i.seller_id = $1 OR i.buyer_id = $1
      ORDER BY i.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await query(sql, [this.id, limit, offset]);
    return result.rows;
  }

  // Get user's investments
  async getInvestments(limit = 20, offset = 0) {
    const sql = `
      SELECT i.*, fp.pool_name, fp.status as pool_status
      FROM investments i
      JOIN funding_pools fp ON i.pool_id = fp.id
      WHERE i.investor_id = $1
      ORDER BY i.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await query(sql, [this.id, limit, offset]);
    return result.rows;
  }

  // Convert to JSON-safe object
  toJSON() {
    return {
      id: this.id,
      ethereumAddress: this.ethereumAddress,
      email: this.email,
      role: this.role,
      kycVerified: this.kycVerified,
      kycProvider: this.kycProvider,
      kycVerifiedAt: this.kycVerifiedAt,
      reputationScore: this.reputationScore,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt
    };
  }
}

module.exports = User;
