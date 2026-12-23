import { configureStore } from '@reduxjs/toolkit';
import authReducer from './authSlice';
import portfoliosReducer from './portfoliosSlice';
import marketReducer from './marketSlice';
import watchlistsReducer from './watchlistsSlice';
import newsReducer from './newsSlice';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    portfolios: portfoliosReducer,
    market: marketReducer,
    watchlists: watchlistsReducer,
    news: newsReducer,
  },
});
