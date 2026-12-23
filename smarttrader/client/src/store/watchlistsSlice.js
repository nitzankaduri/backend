import { createSlice } from '@reduxjs/toolkit';

const watchlistsSlice = createSlice({
  name: 'watchlists',
  initialState: {
    items: [],
    alerts: [],
  },
  reducers: {
    setWatchlists(state, action) {
      state.items = action.payload;
    },
    alertReceived(state, action) {
      state.alerts = [action.payload, ...state.alerts].slice(0, 5);
    },
    dismissAlert(state, action) {
      state.alerts = state.alerts.filter((_, idx) => idx !== action.payload);
    },
  },
});

export const { setWatchlists, alertReceived, dismissAlert } = watchlistsSlice.actions;
export default watchlistsSlice.reducer;
