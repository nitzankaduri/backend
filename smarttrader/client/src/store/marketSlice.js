import { createSlice } from '@reduxjs/toolkit';

const marketSlice = createSlice({
  name: 'market',
  initialState: {
    livePrices: {},
    historyBySymbol: {},
    selectedSymbol: 'AAPL',
  },
  reducers: {
    setSelectedSymbol(state, action) {
      state.selectedSymbol = action.payload;
    },
    priceTickReceived(state, action) {
      const tick = action.payload;
      if (!tick?.symbol) return;
      state.livePrices[tick.symbol] = tick;
    },
    setSymbolHistory(state, action) {
      const { symbol, candles } = action.payload;
      state.historyBySymbol[symbol] = candles;
    },
  },
});

export const { setSelectedSymbol, priceTickReceived, setSymbolHistory } = marketSlice.actions;
export default marketSlice.reducer;
