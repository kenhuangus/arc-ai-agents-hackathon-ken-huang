#!/usr/bin/env node

/**
 * ArcFi AI Risk Scoring Service - Test Script
 * Tests the Gemini-powered AI risk assessment functionality
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:3001';

// Test invoice data
const testInvoiceData = {
  invoiceData: {
    amount: "50000.00",
    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30 days from now
    description: "Custom software development services for e-commerce platform including API integration, database design, and frontend components.",
    industry: "Technology",
    invoiceNumber: "INV-2024-TEST-001"
  },
  sellerInfo: {
    businessType: "LLC",
    operatingHistory: 5,
    creditRating: "Good",
    previousTransactions: 150
  },
  buyerInfo: {
    businessType: "Corporation",
    paymentHistory: "Excellent",
    previousRelationships: 3,
    financialHealth: "Strong"
  }
};

const testInvoiceExtraction = {
  rawText: `
  INVOICE #00123
  From: TechSolutions LLC
  Date: December 15, 2024
  Total Amount: $45,000
  Due Date: January 15, 2025
  Services: Marketing consulting and brand strategy development
  `,
  fileType: "pdf"
};

async function testHealthCheck() {
  console.log('🏥 Testing Health Check...');

  try {
    const response = await axios.get(`${BASE_URL}/health`);
    console.log('✅ Health Check Successful:');
    console.log('   Status:', response.data.status);
    console.log('   Service:', response.data.service);
    console.log('   Version:', response.data.version);
    return true;
  } catch (error) {
    console.log('❌ Health Check Failed:', error.response?.data || error.message);
    return false;
  }
}

async function testRiskScoring() {
  console.log('\n🤖 Testing AI Risk Scoring...');

  try {
    const response = await axios.post(`${BASE_URL}/api/ai/score-invoice`, testInvoiceData);

    console.log('✅ Risk Assessment Successful:');
    console.log('   Invoice ID:', response.data.invoiceId);
    console.log('   Risk Score:', response.data.analysis.riskScore);
    console.log('   Risk Category:', response.data.analysis.riskCategory);
    console.log('   Confidence Level:', response.data.analysis.confidenceLevel);
    console.log('   Processing Time:', Math.round(response.data.analysis.processingTimeMs), 'ms');

    console.log('\n📊 Analysis Details:');
    response.data.analysis.keyRiskFactors.forEach((factor, index) => {
      console.log(`   ${index + 1}. ${factor}`);
    });

    console.log('\n💡 Recommended Strategy:');
    console.log('   ', response.data.analysis.recommendedStrategy);

    return true;
  } catch (error) {
    console.log('❌ Risk Scoring Failed:', error.response?.data?.message || error.message);

    if (error.response?.data?.error === 'Invalid API key') {
      console.log('💡 Note: Add valid GEMINI_API_KEY to .env to enable AI analysis');
      console.log('   For now, showing fallback scoring mechanism...');
    }

    return false;
  }
}

async function testInvoiceExtraction() {
  console.log('\n📄 Testing Invoice Extraction...');

  try {
    const response = await axios.post(`${BASE_URL}/api/ai/extract-invoice`, testInvoiceExtraction);

    console.log('✅ Invoice Extraction Successful:');
    console.log('   Amount:', response.data.extraction.amount);
    console.log('   Due Date:', response.data.extraction.dueDate);
    console.log('   Industry:', response.data.extraction.industry);
    console.log('   Confidence:', response.data.extraction.confidence + '%');
    console.log('   Processing Time:', new Date(response.data.extraction.processingTimestamp).toLocaleTimeString());

    return true;
  } catch (error) {
    console.log('❌ Invoice Extraction Failed:', error.response?.data?.message || error.message);
    return false;
  }
}

async function testRateLimiting() {
  console.log('\n🚦 Testing Rate Limiting...');

  // Make multiple requests quickly
  const requests = [];
  for (let i = 0; i < 105; i++) {
    requests.push(axios.get(`${BASE_URL}/health`).catch(() => ({ status: 429 })));
  }

  try {
    const responses = await Promise.all(requests);
    const rateLimitedCount = responses.filter(r => r.status === 429).length;

    if (rateLimitedCount > 0) {
      console.log('✅ Rate Limiting Working:', rateLimitedCount, 'requests were blocked');
      return true;
    } else {
      console.log('⚠️  Rate Limiting Not Triggered (may need more requests or different timing)');
      return false;
    }
  } catch (error) {
    console.log('Rate limiting test error:', error.message);
    return false;
  }
}

async function testInvalidRequests() {
  console.log('\n🛡️  Testing Input Validation...');

  // Test missing required fields
  try {
    await axios.post(`${BASE_URL}/api/ai/score-invoice`, {});
    console.log('❌ Should have failed validation');
    return false;
  } catch (error) {
    if (error.response?.status === 400) {
      console.log('✅ Input Validation Working: Properly rejected invalid request');
      return true;
    } else {
      console.log('❌ Unexpected validation error:', error.response?.data || error.message);
      return false;
    }
  }
}

async function runTests() {
  console.log('🚀 ArcFi AI Risk Scoring Service - Comprehensive Testing\n');
  console.log('='.repeat(60));

  const results = {
    healthCheck: await testHealthCheck(),
    riskScoring: await testRiskScoring(),
    invoiceExtraction: await testInvoiceExtraction(),
    inputValidation: await testInvalidRequests(),
    rateLimiting: await testRateLimiting()
  };

  console.log('\n' + '='.repeat(60));
  console.log('📊 TEST RESULTS SUMMARY:');

  const passedTests = Object.values(results).filter(Boolean).length;
  const totalTests = Object.keys(results).length;

  console.log(`✅ Passed: ${passedTests}/${totalTests} tests`);

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? '✅' : '❌';
    console.log(`   ${status} ${test.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
  });

  if (passedTests === totalTests) {
    console.log('\n🎉 ALL TESTS PASSED! AI Service is fully operational.');
    console.log('\n📚 Next Steps:');
    console.log('1. Add real GEMINI_API_KEY to .env for full AI functionality');
    console.log('2. Integrate with frontend invoice upload flow');
    console.log('3. Connect with smart contract risk score integration');
    process.exit(0);
  } else {
    console.log('\n⚠️  Some tests failed - check configuration and API keys');
    console.log('\n🔧 Troubleshooting:');
    console.log('- Ensure GEMINI_API_KEY is set in .env');
    console.log('- Check backend service is running: npm start');
    console.log('- Verify port 3001 is available');
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Test suite interrupted by user');
  process.exit(0);
});

// Run the tests
if (require.main === module) {
  runTests().catch(error => {
    console.error('❌ Test suite failed:', error.message);
    process.exit(1);
  });
}

module.exports = { runTests, testInvoiceData };
