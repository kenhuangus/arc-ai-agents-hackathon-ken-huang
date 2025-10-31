const fs = require('fs');
const path = require('path');

// This script helps update .env with deployed contract addresses
// Usage: node script/UpdateEnv.js <invoice-token-address> <oracle-gateway-address> [usdc-address]

const args = process.argv.slice(2);

if (args.length < 2) {
  console.log('Usage: node script/UpdateEnv.js <invoice-token-address> <oracle-gateway-address> [usdc-address]');
  console.log('Example: node script/UpdateEnv.js 0x123... 0x456... 0x789...');
  process.exit(1);
}

const [invoiceTokenAddr, oracleGatewayAddr, usdcAddr = ''] = args;

const envPath = path.join(__dirname, '..', '.env');
let envContent = fs.readFileSync(envPath, 'utf8');

// Update contract addresses
envContent = envContent.replace(
  /INVOICE_TOKEN_ADDRESS=""/,
  `INVOICE_TOKEN_ADDRESS="${invoiceTokenAddr}"`
);

envContent = envContent.replace(
  /ORACLE_GATEWAY_ADDRESS=""/,
  `ORACLE_GATEWAY_ADDRESS="${oracleGatewayAddr}"`
);

if (usdcAddr) {
  envContent = envContent.replace(
    /USDC_TOKEN_ADDRESS=""/,
    `USDC_TOKEN_ADDRESS="${usdcAddr}"`
  );
}

// Write back to .env
fs.writeFileSync(envPath, envContent, 'utf8');

console.log('✅ .env file updated successfully!');
console.log(`📄 InvoiceToken: ${invoiceTokenAddr}`);
console.log(`📄 OracleGateway: ${oracleGatewayAddr}`);
if (usdcAddr) {
  console.log(`📄 USDC Token: ${usdcAddr}`);
}
console.log('🔄 Ready for frontend/backend integration!');
