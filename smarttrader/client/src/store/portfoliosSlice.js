import { createSlice } from '@reduxjs/toolkit';

const portfoliosSlice = createSlice({
  name: 'portfolios',
  initialState: {
    list: [],
    activeId: '',
    summary: null,
    pnl: null,
    positions: [],
    brief: null,
  },
  reducers: {
    setPortfolios(state, action) {
      state.list = action.payload;
      if (!state.activeId && action.payload.length > 0) {
        state.activeId = action.payload[0]._id;
      }
    },
    setActivePortfolioId(state, action) {
      state.activeId = action.payload;
    },
    setPortfolioData(state, action) {
      const { summary, pnl, positions, brief } = action.payload;
      state.summary = summary;
      state.pnl = pnl;
      state.positions = positions;
      state.brief = brief;
    },
  },
});

export const { setPortfolios, setActivePortfolioId, setPortfolioData } = portfoliosSlice.actions;
export default portfoliosSlice.reducer;
