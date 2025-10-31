import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

export interface AIAgentStats {
  enabled: boolean;
  status: string;
  wallet: {
    address: string;
    totalValue: number;
    emergencyMode: boolean;
  };
  agents: {
    invoice: {
      status: string;
      performance: any;
      health: any;
    };
  };
  listeners: {
    blockchain: any;
    database: any;
  };
  lastActivity: string;
}

export interface AIAgentPerformance {
  agents: any;
  system: any;
}

interface AIAgentState {
  stats: AIAgentStats | null;
  performance: AIAgentPerformance | null;
  portfolio: any;
  loading: boolean;
  error: string | null;
  emergencyActive: boolean;
}

const initialState: AIAgentState = {
  stats: null,
  performance: null,
  portfolio: null,
  loading: false,
  error: null,
  emergencyActive: false,
};

// Async thunks for AI agent API calls
export const fetchAIAgentStatus = createAsyncThunk(
  'aiAgent/fetchStatus',
  async () => {
    const response = await fetch('http://localhost:3001/api/ai/status');
    return response.json();
  }
);

export const fetchAIAgentPerformance = createAsyncThunk(
  'aiAgent/fetchPerformance',
  async () => {
    const response = await fetch('http://localhost:3001/api/ai/performance');
    return response.json();
  }
);

export const fetchAIAgentPortfolio = createAsyncThunk(
  'aiAgent/fetchPortfolio',
  async () => {
    const response = await fetch('http://localhost:3001/api/ai/portfolio');
    return response.json();
  }
);

export const activateAIemergency = createAsyncThunk(
  'aiAgent/activateEmergency',
  async () => {
    const response = await fetch('http://localhost:3001/api/ai/emergency-stop', {
      method: 'POST',
    });
    return response.json();
  }
);

export const resumeAIOperations = createAsyncThunk(
  'aiAgent/resumeOperations',
  async () => {
    const response = await fetch('http://localhost:3001/api/ai/resume', {
      method: 'POST',
    });
    return response.json();
  }
);

const aiAgentSlice = createSlice({
  name: 'aiAgent',
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
    setEmergencyActive: (state, action: PayloadAction<boolean>) => {
      state.emergencyActive = action.payload;
    },
    updateAgentActivity: (state, action: PayloadAction<string>) => {
      if (state.stats) {
        state.stats.lastActivity = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAIAgentStatus.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchAIAgentStatus.fulfilled, (state, action) => {
        state.loading = false;
        state.stats = action.payload;
      })
      .addCase(fetchAIAgentStatus.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch AI agent status';
      })
      .addCase(fetchAIAgentPerformance.fulfilled, (state, action) => {
        state.performance = action.payload.performance;
      })
      .addCase(fetchAIAgentPortfolio.fulfilled, (state, action) => {
        state.portfolio = action.payload.portfolio;
      })
      .addCase(activateAIemergency.fulfilled, (state, action) => {
        state.emergencyActive = true;
      })
      .addCase(resumeAIOperations.fulfilled, (state, action) => {
        state.emergencyActive = false;
      });
  },
});

export const { clearError, setEmergencyActive, updateAgentActivity } = aiAgentSlice.actions;
export default aiAgentSlice.reducer;
