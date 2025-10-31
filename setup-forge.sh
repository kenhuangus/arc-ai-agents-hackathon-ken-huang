#!/bin/bash

# ArcFi Setup Script - Configure Foundry PATH

echo "🔧 Setting up Foundry for ArcFi..."
echo "=================================="

# Check if Foundry is installed
if [ -x "/home/ken/.foundry/bin/forge" ]; then
    echo "✅ Foundry found at: /home/ken/.foundry/bin/forge"

    # Add to current PATH
    export PATH="$PATH:/home/ken/.foundry/bin"

    # Test forge command
    if forge --version &>/dev/null; then
        echo "✅ Forge command is now available!"
        echo "📋 Version: $(forge --version | head -1)"
    else
        echo "❌ Forge PATH setup failed - try running:"
        echo "   export PATH=\"\$PATH:/home/ken/.foundry/bin\""
    fi
else
    echo "❌ Foundry not found at expected location"
    echo "💡 Install Foundry first: https://book.getfoundry.sh/getting-started/installation"
fi

# Test ArcFi project
echo ""
echo "🧪 Testing ArcFi contracts..."
if forge test --match-path test/ArcFi.t.sol &>/dev/null; then
    echo "✅ ArcFi tests passing!"
else
    echo "❌ ArcFi tests failing - check contracts"
fi

echo ""
echo "🎯 Ready for deployment!"
echo "forge script script/DeployArcFi.sol --rpc-url \$ARC_TESTNET_RPC_URL --private-key \$PRIVATE_KEY --broadcast --verify"
