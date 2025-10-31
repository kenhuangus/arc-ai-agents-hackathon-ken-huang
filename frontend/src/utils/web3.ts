import { createWeb3Modal, defaultWagmiConfig } from '@web3modal/wagmi/react';
import { mainnet, goerli, polygon, polygonMumbai, optimism, arbitrum } from 'viem/chains';
import { WagmiConfig, createConfig, configureChains } from 'wagmi';
import { publicProvider } from 'wagmi/providers/public';
import { infuraProvider } from 'wagmi/providers/infura';
import { alchemyProvider } from 'wagmi/providers/alchemy';
import { MetaMaskConnector } from 'wagmi/connectors/metaMask';
import { WalletConnectConnector } from 'wagmi/connectors/walletConnect';
import { CoinbaseWalletConnector } from 'wagmi/connectors/coinbaseWallet';
import { InjectedConnector } from 'wagmi/connectors/injected';

// Get RPC URLs from environment variables
const infuraId = process.env.REACT_APP_INFURA_ID || 'demo';
const alchemyId = process.env.REACT_APP_ALCHEMY_ID;

// Supported chains
const chains = [
  mainnet,
  goerli,
  polygon,
  polygonMumbai,
  optimism,
  arbitrum
];

// Configure chains and providers
const { publicClient, webSocketPublicClient } = configureChains(
  chains,
  [
    infuraProvider({ apiKey: infuraId }),
    alchemyProvider({ apiKey: alchemyId || 'demo' }),
    publicProvider(),
  ],
);

// Wagmi configuration
const config = createConfig({
  autoConnect: true,
  connectors: [
    new MetaMaskConnector({ chains }),
    new CoinbaseWalletConnector({
      chains,
      options: {
        appName: 'ArcFi AI Agent Platform',
      },
    }),
    new WalletConnectConnector({
      chains,
      options: {
        projectId: process.env.REACT_APP_WALLETCONNECT_PROJECT_ID || 'demo',
      },
    }),
    new InjectedConnector({
      chains,
      options: {
        name: 'Injected',
        shimDisconnect: false,
      },
    }),
  ],
  publicClient,
  webSocketPublicClient,
});

// Web3Modal configuration
const projectId = process.env.REACT_APP_WALLETCONNECT_PROJECT_ID || 'demo';

const modal = createWeb3Modal({
  wagmiConfig: config,
  projectId,
  themeMode: 'light',
  themeVariables: {
    '--w3m-font-family': '"Roboto", "Helvetica", "Arial", sans-serif',
    '--w3m-accent-color': '#1976d2',
    '--w3m-background-color': '#ffffff',
  },
  chains,
});

export { config, modal };
