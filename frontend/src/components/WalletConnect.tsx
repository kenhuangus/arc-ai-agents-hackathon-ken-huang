import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useAccount, useBalance, useEnsName, useDisconnect, useSignMessage } from 'wagmi';
import {
  Box,
  Button,
  Typography,
  Avatar,
  Menu,
  MenuItem,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material';
import { Wallet, AccountBalanceWallet, Logout } from '@mui/icons-material';

import { RootState, AppDispatch } from '../store';
import {
  setAddress,
  setChainId,
  setConnected,
  setBalance,
  setEnS,
  setError,
  setSignedIn,
  signInWithWallet,
  signOutWallet,
} from '../store/slices/walletSlice';
import { modal } from '../utils/web3';

const WalletConnect: React.FC = () => {
  const dispatch = useDispatch<AppDispatch>();
  const {
    address,
    chainId,
    isConnected,
    isConnecting,
    error,
    balance,
    ensName,
    isSignedIn,
  } = useSelector((state: RootState) => state.wallet);

  const { address: wagmiAddress, connector, isConnected: wagmiConnected } = useAccount();
  const { data: balanceData } = useBalance({ address: wagmiAddress });
  const { data: ensNameData } = useEnsName({ address: wagmiAddress });
  const { disconnect } = useDisconnect();
  const { signMessageAsync } = useSignMessage();

  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);

  // Sync wagmi state with Redux
  useEffect(() => {
    if (wagmiConnected && wagmiAddress) {
      dispatch(setAddress(wagmiAddress));
      dispatch(setConnected(true));
      dispatch(setChainId(chainId!));

      if (balanceData?.formatted) {
        dispatch(setBalance(balanceData.formatted));
      }

      if (ensNameData) {
        dispatch(setEnS(ensNameData));
      }
    } else {
      dispatch(setConnected(false));
      dispatch(setAddress(null));
      dispatch(setChainId(null));
      dispatch(setSignedIn(false));
    }
  }, [wagmiConnected, wagmiAddress, chainId, balanceData, ensNameData, dispatch]);

  const handleConnect = () => {
    modal.open();
  };

  const handleDisconnect = () => {
    disconnect();
    dispatch(signOutWallet());
    setAnchorEl(null);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleSignIn = async () => {
    if (!address || !wagmiAddress) return;

    try {
      const message = `Sign in to ArcFi AI Agent Platform\n\nWallet Address: ${address}\nTimestamp: ${Date.now()}`;
      await signMessageAsync({ message });

      // After successful signature, dispatch sign in action
      await dispatch(signInWithWallet(address)).unwrap();
    } catch (error: any) {
      dispatch(setError(error.message || 'Failed to sign message'));
    }
  };

  const formatAddress = (addr: string) => {
    if (ensName) return ensName;
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
  };

  const getConnectorIcon = (connectorName?: string) => {
    switch (connectorName?.toLowerCase()) {
      case 'metamask':
        return '🦊';
      case 'walletconnect':
        return '📱';
      case 'coinbase wallet':
        return '📘';
      default:
        return '👛';
    }
  };

  if (!isConnected) {
    return (
      <Button
        variant="contained"
        startIcon={isConnecting ? <CircularProgress size={20} /> : <Wallet />}
        onClick={handleConnect}
        disabled={isConnecting}
        sx={{
          minWidth: 140,
          background: 'linear-gradient(45deg, #1976d2 30%, #42a5f5 90%)',
          textTransform: 'none',
        }}
      >
        {isConnecting ? 'Connecting...' : 'Connect Wallet'}
      </Button>
    );
  }

  if (isConnected && !isSignedIn) {
    return (
      <Box>
        {error && (
          <Alert severity="error" sx={{ mb: 1, fontSize: '0.875rem' }}>
            {error}
          </Alert>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Chip
            avatar={<Avatar sx={{ bgcolor: 'primary.main' }}>
              {getConnectorIcon(connector?.name)}
            </Avatar>}
            label={formatAddress(address!)}
            variant="outlined"
          />
          <Button
            variant="outlined"
            size="small"
            onClick={handleSignIn}
          >
            Sign In
          </Button>
          <Button variant="text" size="small" onClick={handleDisconnect}>
            Disconnect
          </Button>
        </Box>
      </Box>
    );
  }

  return (
    <Box>
      <Button
        variant="outlined"
        startIcon={<AccountBalanceWallet />}
        onClick={handleMenuOpen}
        sx={{ textTransform: 'none' }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2">
            {formatAddress(address!)}
          </Typography>
          <Avatar sx={{ width: 16, height: 16, bgcolor: 'success.main', fontSize: 10 }}>
            {getConnectorIcon(connector?.name)}
          </Avatar>
        </Box>
      </Button>

      <Menu
        anchorEl={anchorEl}
        open={open}
        onClose={handleMenuClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <MenuItem disabled>
          <Box>
            <Typography variant="body2" fontWeight="bold">
              Wallet Connected
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {connector?.name || 'Unknown Connector'}
            </Typography>
          </Box>
        </MenuItem>

        <MenuItem disabled>
          <Box>
            <Typography variant="body2">
              Balance: {balance ? `${parseFloat(balance).toFixed(4)} ${balanceData?.symbol || 'ETH'}` : 'Loading...'}
            </Typography>
          </Box>
        </MenuItem>

        <MenuItem onClick={handleDisconnect}>
          <Logout sx={{ mr: 1 }} />
          Disconnect Wallet
        </MenuItem>
      </Menu>
    </Box>
  );
};

export default WalletConnect;
