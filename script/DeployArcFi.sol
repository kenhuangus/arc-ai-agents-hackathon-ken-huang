// SPDX-License-Identifier: MIT
pragma solidity ^0.8.25;

import "forge-std/Script.sol";
import "../src/InvoiceToken.sol";
import "../src/InvoicePool.sol";
import "../src/OracleGateway.sol";

contract DeployArcFi is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");

        vm.startBroadcast(deployerPrivateKey);

        // Deploy contracts
        InvoiceToken invoiceToken = new InvoiceToken(msg.sender);
        console.log("InvoiceToken deployed at:", address(invoiceToken));

        OracleGateway oracleGateway = new OracleGateway();
        console.log("OracleGateway deployed at:", address(oracleGateway));

        // Note: InvoicePool is created dynamically per invoice
        // This script just deploys the core infrastructure

        vm.stopBroadcast();

        // Log deployment addresses for .env
        console.log("DEPLOYMENT COMPLETE!");
        console.log("Contract Addresses:");
        console.log("InvoiceToken:", address(invoiceToken));
        console.log("OracleGateway:", address(oracleGateway));

        console.log("Next Steps:");
        console.log("1. Copy the addresses above");
        console.log("2. Update your .env file with these addresses");
        console.log("   OR run: node script/UpdateEnv.js", address(invoiceToken), address(oracleGateway));
        console.log("3. Add USDC token address to .env (get from Arc testnet explorer)");
        console.log("4. Ready for frontend/backend integration!");
        console.log("Note: InvoicePool contracts are created dynamically per invoice");
    }
}
