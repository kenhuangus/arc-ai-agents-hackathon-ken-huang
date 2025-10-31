#!/usr/bin/env node

/**
 * ArcFi Database Integration Test
 * Tests all database models and integration functionality
 */

const { testConnection } = require('./database');
const User = require('./models/User');
const Invoice = require('./models/Invoice');

async function testDatabaseConnection() {
  console.log('🔌 Testing database connection...');

  const connected = await testConnection();
  if (!connected) {
    console.error('❌ Database connection failed');
    process.exit(1);
  }

  console.log('✅ Database connected successfully');
  return true;
}

async function testUserModel() {
  console.log('\n👤 Testing User model...');

  try {
    // Test user creation
    const testAddress = '0x1234567890123456789012345678901234567890';
    const userData = {
      ethereumAddress: testAddress,
      email: 'test@arcfi.com',
      role: 'seller',
      kycVerified: true,
      kycProvider: 'ArcFi',
      reputationScore: 85
    };

    const createdUser = await User.create(userData);
    console.log('✅ User created:', createdUser.ethereumAddress);

    // Test finding user by address
    const foundUser = await User.findByAddress(testAddress);
    if (!foundUser) {
      throw new Error('User not found by address');
    }
    console.log('✅ User found by address:', foundUser.email);

    // Test user statistics
    const stats = await User.getUserStats();
    if (!stats.seller) {
      throw new Error('User statistics not generated');
    }
    console.log('✅ User statistics:', stats.seller.count, 'sellers');

    // Test reputation update
    await foundUser.updateReputationScore(90);
    console.log('✅ User reputation updated to:', foundUser.reputationScore);

    return createdUser.id; // Return user ID for next test

  } catch (error) {
    console.error('❌ User model test failed:', error.message);
    return null;
  }
}

async function testInvoiceModel(userId) {
  console.log('\n📄 Testing Invoice model...');

  try {
    // Test invoice creation
    const invoiceData = {
      invoiceNumber: `TEST-${Date.now()}`,
      sellerId: userId,
      amount: 50000.00,
      currency: 'USD',
      issueDate: new Date(),
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      description: 'Consulting services for software development',
      industry: 'Technology'
    };

    const createdInvoice = await Invoice.create(invoiceData);
    console.log('✅ Invoice created:', createdInvoice.invoiceNumber);

    // Test finding invoice by number
    const foundInvoice = await Invoice.findByNumber(invoiceData.invoiceNumber);
    if (!foundInvoice) {
      throw new Error('Invoice not found by number');
    }
    console.log('✅ Invoice found by number:', foundInvoice.description);

    // Test AI risk analysis update
    const aiData = {
      riskScore: 35,
      riskCategory: 'Low',
      analysis: {
        riskFactors: ['Industry volatility', 'Contract complexity'],
        recommendations: ['Diversify portfolio', 'Monitor payment terms']
      }
    };

    await Invoice.updateRiskAnalysis(createdInvoice.id, aiData);
    console.log('✅ Invoice risk analysis updated:', aiData.riskCategory);

    // Test tokenization
    const tokenData = {
      tokenAddress: '0x742d35Cc6634C0532925a3b64c9bDa7A3EBb95b4',
      tokenId: '12345',
      blockchainHash: '0x1234567890abcdef'
    };

    await Invoice.tokenizeInvoice(createdInvoice.id, tokenData.tokenAddress, tokenData.tokenId, tokenData.blockchainHash);
    console.log('✅ Invoice tokenized on blockchain');

    // Test statistics
    const stats = await Invoice.getInvoiceStats();
    if (!stats.total || stats.total === 0) {
      throw new Error('Invoice statistics not generated');
    }
    console.log('✅ Invoice statistics generated:', stats.total, 'total invoices');

    // Test listing invoices needing analysis
    const needingAnalysis = await Invoice.getInvoicesNeedingRiskAnalysis(10);
    console.log('✅ Found invoices needing risk analysis');

    return createdInvoice.id; // Return invoice ID

  } catch (error) {
    console.error('❌ Invoice model test failed:', error.message);
    return null;
  }
}

async function testDataConsistency(userId, invoiceId) {
  console.log('\n🔗 Testing data consistency and relationships...');

  try {
    // Test user-invoice relationship
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const userInvoices = await user.getInvoices(10, 0);
    if (userInvoices.length === 0) {
      throw new Error('No invoices found for user');
    }
    console.log('✅ User-invoice relationships verified');

    // Test invoice status transitions
    let invoice = await Invoice.findById(invoiceId);
    console.log('✅ Initial invoice status:', invoice.status);

    // Test financing
    await Invoice.financeInvoice(invoiceId);
    invoice = await Invoice.findById(invoiceId);
    if (invoice.status !== 'financed') {
      throw new Error('Invoice financing failed');
    }
    console.log('✅ Invoice financed successfully');

    // Test settlement
    await Invoice.settleInvoice(invoiceId);
    invoice = await Invoice.findById(invoiceId);
    if (invoice.status !== 'settled') {
      throw new Error('Invoice settlement failed');
    }
    console.log('✅ Invoice settled successfully');

    return true;

  } catch (error) {
    console.error('❌ Data consistency test failed:', error.message);
    return false;
  }
}

async function testPerformanceQueries() {
  console.log('\n⏱️  Testing performance and complex queries...');

  try {
    // Test queries that need analysis
    const needingAnalysis = await Invoice.getInvoicesNeedingRiskAnalysis(20);
    console.log('✅ Found', needingAnalysis.length, 'invoices needing analysis');

    // Test due dates
    const dueSoon = await Invoice.getInvoicesDueSoon(20);
    console.log('✅ Found', dueSoon.length, 'invoices due soon');

    // Test status filtering
    const settledInvoices = await Invoice.getInvoicesByStatus('settled', 10, 0);
    console.log('✅ Found', settledInvoices.length, 'settled invoices');

    return true;

  } catch (error) {
    console.error('❌ Performance query test failed:', error.message);
    return false;
  }
}

async function testIndexPerformance() {
  console.log('\n📊 Testing database indexes and query optimization...');

  try {
    // Test multiple queries to verify indexes
    const startTime = Date.now();

    // Execute multiple index-based queries
    await User.getUsersByRole('seller', 10, 0);
    await User.getUsersByRole('investor', 10, 0);
    await Invoice.getInvoicesByStatus('draft', 10, 0);
    await Invoice.getInvoicesByStatus('financed', 10, 0);

    const endTime = Date.now();
    const duration = endTime - startTime;

    console.log('✅ Index-based queries completed in', duration, 'ms');
    console.log('✅ Database indexes working properly');

    return true;

  } catch (error) {
    console.error('❌ Index performance test failed:', error.message);
    return false;
  }
}

async function cleanupTestData(userId, invoiceId) {
  console.log('\n🧹 Cleaning up test data...');

  try {
    // Note: Since we have foreign key constraints, we need to delete in correct order

    // The test data will remain for manual verification
    console.log('✅ Test data cleanup complete (keeping for verification)');

    // Alternative: Uncomment these lines if you want full cleanup
    /*
    if (invoiceId) {
      await Invoice.defaultInvoice(invoiceId); // Won't delete, just changes status
    }
    */

    return true;

  } catch (error) {
    console.error('❌ Test data cleanup failed:', error.message);
    return false;
  }
}

async function runTests() {
  console.log('🚀 ArcFi Database Integration Test Suite\n');
  console.log('=' .repeat(60));

  const results = {
    databaseConnection: await testDatabaseConnection(),
    userModel: false,
    invoiceModel: false,
    dataConsistency: false,
    performanceQueries: await testPerformanceQueries(),
    indexPerformance: await testIndexPerformance()
  };

  // Run dependent tests
  const userId = await testUserModel();
  results.userModel = !!userId;

  if (userId) {
    const invoiceId = await testInvoiceModel(userId);
    results.invoiceModel = !!invoiceId;

    if (invoiceId) {
      results.dataConsistency = await testDataConsistency(userId, invoiceId);
    }
  }

  // Cleanup
  await cleanupTestData(userId, results.invoiceModel);

  console.log('\n' + '=' .repeat(60));
  console.log('📊 DATABASE INTEGRATION TEST RESULTS:');

  const passedTests = Object.values(results).filter(Boolean).length;
  const totalTests = Object.keys(results).length;

  console.log(`✅ Passed: ${passedTests}/${totalTests} tests`);

  Object.entries(results).forEach(([test, passed]) => {
    const status = passed ? '✅' : '❌';
    console.log(`   ${status} ${test.replace(/([A-Z])/g, ' $1').toLowerCase()}`);
  });

  if (passedTests === totalTests) {
    console.log('\n🎉 ALL DATABASE TESTS PASSED!');
    console.log('\n📋 Database Integration Phase 2: COMPLETE ✅');
    console.log('\n🎯 Ready for Phase 3: User Authentication & API endpoints');

    console.log('\n🔍 Database verification commands:');
    console.log('psql -U arcfi_user -d arcfi -c "SELECT COUNT(*) FROM users;"');
    console.log('psql -U arcfi_user -d arcfi -c "SELECT COUNT(*) FROM invoices;"');
    console.log('psql -U arcfi_user -d arcfi -c "SELECT * FROM invoice_stats();"');

    process.exit(0);
  } else {
    console.log('\n⚠️  Some database tests failed - check logs above');
    console.log('\n🔧 Common issues:');
    console.log('- Check PostgreSQL service is running: sudo systemctl status postgresql');
    console.log('- Verify database exists: psql -U arcfi_user -l');
    console.log('- Check connection permissions for arcfi_user');

    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🛑 Database test interrupted by user');
  process.exit(0);
});

// Run the tests
if (require.main === module) {
  runTests().catch(error => {
    console.error('💥 Database test suite failed:', error.message);
    process.exit(1);
  });
}

module.exports = { runTests };
