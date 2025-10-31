import { createSlice } from '@reduxjs/toolkit';

interface PoolsState {
  pools: any[];
  loading: boolean;
  error: string | null;
}

const initialState: PoolsState = {
  pools: [],
  loading: false,
  error: null,
};

const poolsSlice = createSlice({
  name: 'pools',
  initialState,
  reducers: {
    // Add reducers here
  },
});

export default poolsSlice.reducer;
