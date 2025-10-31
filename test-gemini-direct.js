#!/usr/bin/env node

/**
 * Direct Gemini API Test - No UI, reads from .env
 * Tests the Google Gemini AI integration directly
 */

require('dotenv').config({ path: './.env' });
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Check if API key exists
if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === '') {
  console.error('❌ GEMINI_API_KEY not found in .env file');
  console.error('💡 Please add GEMINI_API_KEY="your-api-key" to .env');
  console.error('🔗 Get key from: https://aistudio.google.com/');
  process.exit(1);
}

// Initialize Gemini AI with key from .env
console.log('🔑 Reading GEMINI_API_KEY from .env file... ✅');
console.log('🤖 Initializing Gemini-2.0-flash model...');

// Use gemini-2.5-pro (which is gemini-2.0-flash-exp in the SDK)
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp' });

const testInvoiceData = {
  invoiceAmount: '$75,000',
  dueDate: 'February 15, 2025',
  description: 'Advanced software development and integration services for e-commerce platform',
  industry: 'Technology',
  sellerInfo: 'LLC with 7 years operating history, excellent credit rating',
  buyerInfo: 'Large corporation with proven payment history'
};

const prompt = `
Analyze this invoice for investment risk. Consider amount, payment timeline, industry, and counterparty information.

${Object.entries(testInvoiceData).map(([key, value]) => `${key.charAt(0).toUpperCase() + key.slice(1)}: ${value}`).join('\n')}

Provide:
1. Risk Score (0-100)
2. Risk Category (Very Low/Low/Moderate/High/Very High)
3. Key Risk Factors
4. Investment Recommendation

Format as JSON:
{
  "riskScore": number,
  "riskCategory": "string",
  "keyRiskFactors": ["factor1", "factor2"],
  "recommendation": "brief advice"
}
`;

async function testGemini() {
  try {
    console.log('📤 Sending risk analysis request to Gemini...');

    const startTime = Date.now();
    const result = await model.generateContent(prompt);
    const response = await result.response;
    const aiResponse = response.text();
    const endTime = Date.now();

    console.log('✅ Gemini API Response Received!');
    console.log('⏱️  Processing time:', (endTime - startTime), 'ms');
    console.log('📊 AI Analysis Results:');

    // Try to parse the JSON response
    try {
      const cleanJson = aiResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const analysis = JSON.parse(cleanJson);

      console.log('🎯 Risk Score:', analysis.riskScore + '/100');
      console.log('📈 Risk Category:', analysis.riskCategory);
      console.log('⚠️  Key Risk Factors:');
      analysis.keyRiskFactors.forEach((factor, index) => {
        console.log(`   ${index + 1}. ${factor}`);
      });
      console.log('💡 Recommendation:', analysis.recommendation);

    } catch (jsonError) {
      console.log('📄 Raw Gemini Response:');
      console.log(aiResponse);
    }

    console.log('\n🎉 Gemini AI Integration: SUCCESS!');
    console.log('🔐 API Key loaded from .env: ✅');
    console.log('🤖 Model: gemini-2.0-flash-exp ✅');
    console.log('📡 API communication: ✅');

  } catch (error) {
    console.error('❌ Gemini API Test Failed:', error.message);

    if (error.message.includes('API_KEY')) {
      console.error('🔐 API Key Issue - Check GEMINI_API_KEY in .env');
    } else if (error.message.includes('model')) {
      console.error('🤖 Model Issue - Verify model name');
    } else {
      console.error('🌐 Network Issue - Check internet connection');
    }

    process.exit(1);
  }
}

// Run the test
console.log('🚀 Starting Gemini AI Direct Test...\n');
console.log('=' .repeat(50));

testGemini().catch(error => {
  console.error('💥 Test crashed:', error.message);
  process.exit(1);
});
