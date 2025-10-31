-- ArcFi Database Schema
-- PostgreSQL 16+ Compatible

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create custom types
CREATE TYPE user_role AS ENUM ('buyer', 'seller', 'investor', 'oracle');
CREATE TYPE risk_category AS ENUM ('Very Low', 'Low', 'Moderate', 'High', 'Very High');
CREATE TYPE invoice_status AS ENUM ('draft', 'tokenized', 'financed', 'settled', 'defaulted');
CREATE TYPE pool_status AS ENUM ('draft', 'funding', 'funded', 'settled', 'defaulted');
CREATE TYPE attestation_status AS ENUM ('pending', 'verified', 'rejected');

-- ================================
-- USER MANAGEMENT TABLES
-- ================================

CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ethereum_address VARCHAR(42) UNIQUE NOT NULL,
    email VARCHAR(255),
    role user_role NOT NULL DEFAULT 'investor',
    kyc_verified BOOLEAN DEFAULT FALSE,
    kyc_provider VARCHAR(100),
    kyc_verified_at TIMESTAMP,
    reputation_score INTEGER DEFAULT 50 CHECK (reputation_score >= 0 AND reputation_score <= 100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Password-less authentication (Web3 wallet based)
CREATE TABLE user_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ================================
-- INVOICE MANAGEMENT TABLES
-- ================================

CREATE TABLE invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    seller_id UUID REFERENCES users(id),
    buyer_id UUID REFERENCES users(id),

    -- Invoice details
    amount DECIMAL(20,2) NOT NULL CHECK (amount > 0),
    currency VARCHAR(10) DEFAULT 'USD',
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    description TEXT,
    industry VARCHAR(100),

    -- AI Risk analysis
    ai_risk_score INTEGER CHECK (ai_risk_score >= 0 AND ai_risk_score <= 100),
    risk_category risk_category,
    ai_analysis JSONB,
    ai_processed_at TIMESTAMP,

    -- Blockchain status
    status invoice_status DEFAULT 'draft',
    token_address VARCHAR(42), -- ERC-721 contract address
    token_id VARCHAR(78), -- Token ID
    blockchain_hash VARCHAR(66), -- Transaction hash

    -- Metadata
    ipfs_hash VARCHAR(66), -- IPFS hash of original document
    attachments JSONB, -- Array of file hashes/URLs

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Invoice payment terms
CREATE TABLE invoice_terms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID REFERENCES invoices(id) ON DELETE CASCADE,
    payment_terms TEXT,
    penalty_rate DECIMAL(5,2), -- Late payment penalty %
    discount_rate DECIMAL(5,2), -- Early payment discount %
    discount_days INTEGER -- Days for discount eligibility
);

-- ================================
-- FUNDING POOL TABLES
-- ================================

CREATE TABLE funding_pools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID REFERENCES invoices(id) UNIQUE,

    -- Pool configuration
    pool_name VARCHAR(255),
    funding_goal DECIMAL(20,2) NOT NULL,
    funding_deadline TIMESTAMP NOT NULL,
    min_investment DECIMAL(20,2) DEFAULT 100.00,
    max_investment DECIMAL(20,2),
    service_fee_bps INTEGER DEFAULT 500, -- 5% = 500 basis points

    -- Status & blockchain
    status pool_status DEFAULT 'draft',
    contract_address VARCHAR(42), -- ERC-20 pool contract
    blockchain_chain INTEGER, -- Chain ID
    oracle_address VARCHAR(42), -- Designated oracle

    -- Financials
    funded_amount DECIMAL(20,2) DEFAULT 0,
    investor_count INTEGER DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Individual investments
CREATE TABLE investments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pool_id UUID REFERENCES funding_pools(id),
    investor_id UUID REFERENCES users(id),

    -- Investment details
    amount DECIMAL(20,2) NOT NULL,
    shares_minted DECIMAL(20,18), -- ERC-20 shares

    -- Transaction details
    investment_tx_hash VARCHAR(66),
    investment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    -- Returns status
    repayment_amount DECIMAL(20,2) DEFAULT 0,
    repayment_tx_hash VARCHAR(66),
    repayment_date TIMESTAMP,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ================================
-- ORACLE SYSTEM TABLES
-- ================================

CREATE TABLE oracles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) UNIQUE,
    ethereum_address VARCHAR(42) UNIQUE NOT NULL,

    -- Oracle credentials
    name VARCHAR(255) NOT NULL,
    endpoint VARCHAR(500),
    webhook_url VARCHAR(500),

    -- Status & reputation
    is_active BOOLEAN DEFAULT TRUE,
    reputation_score INTEGER DEFAULT 80 CHECK (reputation_score >= 0 AND reputation_score <= 100),
    success_rate DECIMAL(5,2) DEFAULT 100.00,
    total_attestations INTEGER DEFAULT 0,
    successful_attestations INTEGER DEFAULT 0,

    -- Financial
    staking_amount DECIMAL(20,2) DEFAULT 0, -- Amount staked for oracle role
    rewards_earned DECIMAL(20,2) DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Payment attestations
CREATE TABLE attestations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    pool_id UUID REFERENCES funding_pools(id),
    oracle_id UUID REFERENCES oracles(id),

    -- Attestation details
    payment_amount DECIMAL(20,2) NOT NULL,
    payment_date TIMESTAMP NOT NULL,
    payment_proof VARCHAR(500), -- Evidence/documentation
    transaction_reference VARCHAR(255),

    -- Status
    status attestation_status DEFAULT 'pending',
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP,

    -- Crypto verification
    signature VARCHAR(132), -- Ethereum signature

    -- Blockchain
    blockchain_tx_hash VARCHAR(66),
    settlement_tx_hash VARCHAR(66),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ================================
-- ANALYTICS & REPORTING TABLES
-- ================================

CREATE TABLE ai_analysis_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID REFERENCES invoices(id),
    user_id UUID REFERENCES users(id),

    -- AI processing details
    model_version VARCHAR(50),
    api_key_hash VARCHAR(64), -- Hashed for security
    processing_time_ms INTEGER,
    tokens_used INTEGER,
    api_cost_usd DECIMAL(8,4),

    -- Results
    risk_score INTEGER,
    risk_category risk_category,
    full_response JSONB,
    processing_cost_decimal DECIMAL(12,8),

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System performance metrics
CREATE TABLE system_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    metric_name VARCHAR(100),
    metric_value DECIMAL(20,4),
    metric_unit VARCHAR(20),

    measurement_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    service_component VARCHAR(100)
);

-- ================================
-- AUDIT & COMPLIANCE TABLES
-- ================================

CREATE TABLE audit_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    entity_type VARCHAR(50), -- invoice, pool, attestation, etc.
    entity_id UUID,
    old_values JSONB,
    new_values JSONB,
    reason TEXT,

    blockchain_tx_hash VARCHAR(66),
    ip_address INET,
    user_agent TEXT,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ================================
-- INDEXES FOR PERFORMANCE
-- ================================

-- User management indexes
CREATE INDEX idx_users_ethereum_address ON users(ethereum_address);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);

-- Invoice indexes
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);
CREATE INDEX idx_invoices_seller_id ON invoices(seller_id);
CREATE INDEX idx_invoices_buyer_id ON invoices(buyer_id);

-- Pool indexes
CREATE INDEX idx_funding_pools_status ON funding_pools(status);
CREATE INDEX idx_funding_pools_funding_deadline ON funding_pools(funding_deadline);

-- Investment indexes
CREATE INDEX idx_investments_pool_id ON investments(pool_id);
CREATE INDEX idx_investments_investor_id ON investments(investor_id);

-- Oracle indexes
CREATE INDEX idx_oracles_user_id ON oracles(user_id);
CREATE INDEX idx_oracles_active ON oracles(is_active);

-- Attestation indexes
CREATE INDEX idx_attestations_status ON attestations(status);
CREATE INDEX idx_attestations_pool_id ON attestations(pool_id);

-- ================================
-- TRIGGERS FOR CONSISTENCY
-- ================================

-- Update timestamps
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to all tables with updated_at
CREATE TRIGGER users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER invoices_updated_at BEFORE UPDATE ON invoices FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER funding_pools_updated_at BEFORE UPDATE ON funding_pools FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER oracles_updated_at BEFORE UPDATE ON oracles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER attestations_updated_at BEFORE UPDATE ON attestations FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ================================
-- SAMPLE DATA (FOR DEVELOPMENT)
-- ================================

-- Insert a sample user
INSERT INTO users (ethereum_address, email, role, kyc_verified)
VALUES ('0x742d35Cc6634C0532925a3b64c9bDa7A3EBb95b4', 'sample@arcfi.com', 'seller', true);

-- Note: In production, run this through psql:
-- psql -U arcfi_user -d arcfi -f backend/schema.sql

-- ================================
-- END OF SCHEMA
-- ================================
