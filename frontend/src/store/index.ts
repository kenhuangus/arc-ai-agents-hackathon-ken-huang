import { configureStore } from '@reduxjs/toolkit';
import invoicesReducer from './slices/invoicesSlice';
import poolsReducer from './slices/poolsSlice';
import aiAgentReducer from './slices/aiAgentSlice';
import uiReducer from './slices/uiSlice';
import walletReducer from './slices/walletSlice';

export const store = configureStore({
  reducer: {
    invoices: invoicesReducer,
    pools: poolsReducer,
    aiAgent: aiAgentReducer,
    ui: uiReducer,
    wallet: walletReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ['persist/PERSIST', 'persist/REHYDRATE'],
      },
    }),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
