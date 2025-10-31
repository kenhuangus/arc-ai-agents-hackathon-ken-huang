import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  sellerId: string;
  buyerId?: string;
  amount: number;
  currency: string;
  issueDate: string;
  dueDate: string;
  description: string;
  industry: string;
  aiRiskScore?: number;
  riskCategory?: 'Very Low' | 'Low' | 'Moderate' | 'High' | 'Very High';
  status: 'draft' | 'analyzing' | 'approved' | 'rejected' | 'tokenizing' | 'financed' | 'settled' | 'failed';
  aiAnalysis?: any;
  tokenAddress?: string;
  tokenId?: string;
  createdAt: string;
  updatedAt: string;
}

interface InvoicesState {
  invoices: Invoice[];
  currentInvoice: Invoice | null;
  loading: boolean;
  error: string | null;
  filters: {
    status?: string;
    sellerId?: string;
    dateRange?: { start: string; end: string };
  };
}

const initialState: InvoicesState = {
  invoices: [],
  currentInvoice: null,
  loading: false,
  error: null,
  filters: {},
};

// Async thunks for API calls
export const fetchInvoices = createAsyncThunk(
  'invoices/fetchInvoices',
  async (params: { sellerId?: string; limit?: number; offset?: number }) => {
    const queryParams = new URLSearchParams();
    if (params.sellerId) queryParams.set('sellerId', params.sellerId);
    if (params.limit) queryParams.set('limit', params.limit.toString());
    if (params.offset) queryParams.set('offset', params.offset.toString());

    const response = await fetch(`http://localhost:3001/api/invoices?${queryParams}`);
    return response.json();
  }
);

export const uploadInvoice = createAsyncThunk(
  'invoices/uploadInvoice',
  async (invoiceData: {
    invoiceData: any;
    sellerId: string;
    files?: File[];
  }) => {
    const formData = new FormData();
    formData.append('invoiceData', JSON.stringify(invoiceData.invoiceData));
    formData.append('sellerId', invoiceData.sellerId);

    if (invoiceData.files) {
      invoiceData.files.forEach(file => formData.append('files', file));
    }

    const response = await fetch('http://localhost:3001/api/invoices/upload', {
      method: 'POST',
      body: formData,
    });
    return response.json();
  }
);

export const assessInvoiceRisk = createAsyncThunk(
  'invoices/assessInvoiceRisk',
  async (params: { invoiceId: string; force?: boolean }) => {
    const response = await fetch(`http://localhost:3001/api/invoices/${params.invoiceId}/assess-risk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ force: params.force }),
    });
    return response.json();
  }
);

const invoicesSlice = createSlice({
  name: 'invoices',
  initialState,
  reducers: {
    setFilters: (state, action: PayloadAction<InvoicesState['filters']>) => {
      state.filters = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    updateInvoiceStatus: (state, action: PayloadAction<{ invoiceId: string; status: string; aiData?: any }>) => {
      const invoice = state.invoices.find(inv => inv.id === action.payload.invoiceId);
      if (invoice) {
        invoice.status = action.payload.status as any;
        if (action.payload.aiData) {
          invoice.aiRiskScore = action.payload.aiData.riskScore;
          invoice.riskCategory = action.payload.aiData.riskCategory;
          invoice.aiAnalysis = action.payload.aiData;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchInvoices.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchInvoices.fulfilled, (state, action) => {
        state.loading = false;
        state.invoices = action.payload.invoices || [];
      })
      .addCase(fetchInvoices.rejected, (state, action) => {
        state.loading = false;
        state.error = action.error.message || 'Failed to fetch invoices';
      })
      .addCase(uploadInvoice.pending, (state) => {
        state.loading = true;
      })
      .addCase(uploadInvoice.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.success) {
          state.invoices.unshift(action.payload.invoice);
        }
      })
      .addCase(uploadInvoice.rejected, (state) => {
        state.loading = false;
        state.error = 'Failed to upload invoice';
      })
      .addCase(assessInvoiceRisk.pending, (state) => {
        state.loading = true;
      })
      .addCase(assessInvoiceRisk.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload.success) {
          const invoiceIndex = state.invoices.findIndex(inv => inv.id === action.payload.invoice.id);
          if (invoiceIndex !== -1) {
            state.invoices[invoiceIndex] = action.payload.invoice;
          }
        }
      })
      .addCase(assessInvoiceRisk.rejected, (state) => {
        state.loading = false;
        state.error = 'Risk assessment failed';
      });
  },
});

export const { setFilters, clearError, updateInvoiceStatus } = invoicesSlice.actions;
export default invoicesSlice.reducer;
