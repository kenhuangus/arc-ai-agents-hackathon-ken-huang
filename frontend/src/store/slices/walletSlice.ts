import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

export interface WalletState {
  address: string | null;
  chainId: number | null;
  isConnected: boolean;
  isConnecting: boolean;
  error: string | null;
  balance: string | null;
  ensName?: string;
  isSignedIn: boolean;
  sessionToken?: string;
}

const initialState: WalletState = {
  address: null,
  chainId: null,
  isConnected: false,
  isConnecting: false,
  error: null,
  balance: null,
  ensName: undefined,
  isSignedIn: false,
  sessionToken: undefined,
};

// Async thunks for wallet operations
export const connectWallet = createAsyncThunk(
  'wallet/connect',
  async (connectorId: string) => {
    // This will be handled by the wagmi connect function
    // But we keep this for redux integration
    return { connectorId };
  }
);

export const signInWithWallet = createAsyncThunk(
  'wallet/signIn',
  async (walletAddress: string, { rejectWithValue }) => {
    try {
      const response = await fetch('http://localhost:3001/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          walletAddress,
          timestamp: Math.floor(Date.now() / 1000),
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message);

      return data;
    } catch (error: any) {
      return rejectWithValue(error.message);
    }
  }
);

export const signOutWallet = createAsyncThunk(
  'wallet/signOut',
  async (_, { getState }) => {
    const state = getState() as any;
    const sessionToken = state.wallet.sessionToken;

    if (sessionToken) {
      await fetch('http://localhost:3001/api/auth/signout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
    }

    return {};
  }
);

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setAddress: (state, action: PayloadAction<string>) => {
      state.address = action.payload;
    },
    setChainId: (state, action: PayloadAction<number>) => {
      state.chainId = action.payload;
    },
    setConnected: (state, action: PayloadAction<boolean>) => {
      state.isConnected = action.payload;
    },
    setBalance: (state, action: PayloadAction<string>) => {
      state.balance = action.payload;
    },
    setEnS: (state, action: PayloadAction<string>) => {
      state.ensName = action.payload;
    },
    setConnecting: (state, action: PayloadAction<boolean>) => {
      state.isConnecting = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
    setSignedIn: (state, action: PayloadAction<boolean>) => {
      state.isSignedIn = action.payload;
    },
    setSessionToken: (state, action: PayloadAction<string>) => {
      state.sessionToken = action.payload;
    },
    resetWallet: (state) => {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(connectWallet.pending, (state) => {
        state.isConnecting = true;
        state.error = null;
      })
      .addCase(connectWallet.fulfilled, (state) => {
        state.isConnecting = false;
      })
      .addCase(connectWallet.rejected, (state, action) => {
        state.isConnecting = false;
        state.error = action.error.message || 'Failed to connect wallet';
      })
      .addCase(signInWithWallet.pending, (state) => {
        state.isConnecting = true;
        state.error = null;
      })
      .addCase(signInWithWallet.fulfilled, (state, action) => {
        state.isConnecting = false;
        state.isSignedIn = true;
        state.sessionToken = action.payload.sessionToken;
      })
      .addCase(signInWithWallet.rejected, (state, action) => {
        state.isConnecting = false;
        state.error = action.payload as string;
      })
      .addCase(signOutWallet.fulfilled, (state) => {
        state.isSignedIn = false;
        state.sessionToken = undefined;
        state.error = null;
      });
  },
});

export const {
  setAddress,
  setChainId,
  setConnected,
  setBalance,
  setEnS,
  setConnecting,
  setError,
  setSignedIn,
  setSessionToken,
  resetWallet,
} = walletSlice.actions;
export default walletSlice.reducer;
