const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';
const AI_BASE_URL = import.meta.env.VITE_AI_URL || 'http://localhost:8000';
const TOKEN_KEY = 'smarttrader_token';

let onUnauthorized = null;

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (response.status === 401) {
    setToken(null);
    if (onUnauthorized) onUnauthorized();
    throw new Error('Session expired. Please sign in again.');
  }

  if (response.status === 204) {
    return null;
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.message || `Request failed (${response.status})`);
  }

  return body;
}

async function aiRequest(path, payload) {
  const response = await fetch(`${AI_BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.detail || `AI request failed (${response.status})`);
  }
  return body;
}

export const api = {
  login: (payload) => apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  getPortfolios: () => apiRequest('/api/portfolios'),
  getPositions: (portfolioId) => apiRequest(`/api/positions?portfolioId=${encodeURIComponent(portfolioId)}`),
  getPortfolioSummary: (portfolioId) =>
    apiRequest(`/api/analytics/summary?portfolioId=${encodeURIComponent(portfolioId)}`),
  getPnlReport: (portfolioId) =>
    apiRequest(`/api/analytics/pnl?portfolioId=${encodeURIComponent(portfolioId)}`),
  placeOrder: (payload, idempotencyKey) =>
    apiRequest('/api/orders', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    }),
  getWatchlists: () => apiRequest('/api/watchlists'),
  createWatchlist: (payload) =>
    apiRequest('/api/watchlists', { method: 'POST', body: JSON.stringify(payload) }),
  getAiBrief: (portfolioId) =>
    apiRequest(`/api/ai/portfolio-brief?portfolioId=${encodeURIComponent(portfolioId)}`),
  getMarketHistory: (symbol) =>
    apiRequest(`/api/market/history?symbol=${encodeURIComponent(symbol)}`),
  getNews: (symbol) =>
    apiRequest(symbol ? `/api/news?symbol=${encodeURIComponent(symbol)}` : '/api/news'),
  classifyRiskProfile: (payload) => aiRequest('/risk-profile/classify', payload),
  optimizePortfolio: (payload) => aiRequest('/portfolio/optimize', payload),
  assistantChat: (payload) => aiRequest('/assistant/chat', payload),
};
