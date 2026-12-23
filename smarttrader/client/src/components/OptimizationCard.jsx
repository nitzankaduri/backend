import { useState } from 'react';
import { api } from '../api/client';

const SAMPLE_RETURNS = {
  AAPL: [0.01, 0.018, -0.009, 0.014, 0.011, 0.007],
  MSFT: [0.009, 0.016, -0.007, 0.013, 0.01, 0.006],
  GLD: [-0.002, 0.003, 0.011, -0.001, 0.004, 0.003],
};

export function OptimizationCard({ positions = [] }) {
  const [objective, setObjective] = useState('max_sharpe');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleOptimize() {
    setError('');
    setLoading(true);
    try {
      const symbols = positions.length >= 2 ? positions.map((p) => p.symbol) : Object.keys(SAMPLE_RETURNS);
      const returnsBySymbol = {};
      symbols.forEach((sym, i) => {
        returnsBySymbol[sym] = SAMPLE_RETURNS[sym] || [
          0.005 + i * 0.002,
          0.01,
          -0.004,
          0.008,
          0.006,
          0.004,
        ];
      });

      const data = await api.optimizePortfolio({
        returns_by_symbol: returnsBySymbol,
        objective,
      });
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>Markowitz Optimization</h3>
        <div className="row">
          <select value={objective} onChange={(e) => setObjective(e.target.value)}>
            <option value="max_sharpe">Max Sharpe</option>
            <option value="min_variance">Min Variance</option>
          </select>
          <button type="button" onClick={handleOptimize} disabled={loading}>
            {loading ? '...' : 'Run'}
          </button>
        </div>
      </div>

      {!result ? (
        <p className="muted">Run Markowitz allocation to view recommended weights and clusters.</p>
      ) : (
        <>
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Target Weight</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(result.weights || {}).map(([sym, weight]) => (
                <tr key={sym}>
                  <td><strong>{sym}</strong></td>
                  <td>{(weight * 100).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 10 }}>
            Sharpe: <strong>{result.sharpe_ratio}</strong> · Return:{' '}
            {(result.expected_annual_return * 100).toFixed(1)}% · Vol:{' '}
            {(result.expected_annual_volatility * 100).toFixed(1)}%
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Correlation Clusters:{' '}
            {(result.correlation_clusters || []).map((c) => `[${c.join(', ')}]`).join(' · ')}
          </p>
        </>
      )}
      {error && <div className="alert alert-err">{error}</div>}
    </div>
  );
}
