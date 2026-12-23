import { createSlice } from '@reduxjs/toolkit';
import { getToken, setToken } from '../api/client';

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    authenticated: Boolean(getToken()),
    user: null,
    riskProfile: 'moderate',
  },
  reducers: {
    setAuthSuccess(state, action) {
      const { token, user } = action.payload;
      if (token) setToken(token);
      state.authenticated = true;
      state.user = user || state.user;
      if (user?.riskProfile) state.riskProfile = user.riskProfile;
    },
    setRiskProfile(state, action) {
      state.riskProfile = action.payload;
      if (state.user) state.user.riskProfile = action.payload;
    },
    logout(state) {
      setToken(null);
      state.authenticated = false;
      state.user = null;
    },
  },
});

export const { setAuthSuccess, setRiskProfile, logout } = authSlice.actions;
export default authSlice.reducer;
