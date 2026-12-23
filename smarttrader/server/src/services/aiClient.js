const DEFAULT_TIMEOUT_MS = 2500;
const DISCLAIMER = 'Not financial advice. For educational and simulation purposes only.';

function buildFallbackBrief(summary, reason) {
  const exposures = summary?.exposures || [];
  const totalValue = summary?.totalValue ?? 0;
  const cashBalance = summary?.cashBalance ?? 0;

  return {
    source: 'fallback',
    degraded: true,
    reason,
    highlights: [
      `Portfolio holds ${exposures.length} active position(s) with total value ${totalValue}.`,
      `Available cash balance is ${cashBalance}.`,
    ],
    disclaimer: DISCLAIMER,
  };
}

async function explainPortfolio(summary, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const baseUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(`${baseUrl}/explain-portfolio`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        portfolio_id: String(summary.portfolioId),
        cash_balance: summary.cashBalance,
        total_value: summary.totalValue,
        exposures: (summary.exposures || []).map((e) => ({
          symbol: e.symbol,
          value: e.value,
          exposure_pct: e.exposurePct,
        })),
      }),
    });

    if (!response.ok) {
      return buildFallbackBrief(summary, `AI service responded with status ${response.status}`);
    }

    const data = await response.json();
    return {
      source: 'ai-service',
      degraded: false,
      ...data,
    };
  } catch (err) {
    const reason = err && err.name === 'AbortError' ? 'AI service timeout' : err?.message || 'AI service unavailable';
    return buildFallbackBrief(summary, reason);
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  explainPortfolio,
};
