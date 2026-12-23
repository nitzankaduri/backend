import { useCallback, useEffect, useState } from 'react';
import { api } from '../api/client';
import { PerformanceChart } from '../components/PerformanceChart';
import { PositionsTable } from '../components/PositionsTable';
import { OrderTicket } from '../components/OrderTicket';
import { WatchlistPanel } from '../components/WatchlistPanel';
import { AiBriefCard } from '../components/AiBriefCard';

export function DashboardPage({ onLogout }) {
  const [portfolios, setPortfolios] = useState([]);
  const [activePortfolioId, setActivePortfolioId] = useState('');
  const [summary, setSummary] = useState(null);
  const [pnl, setPnl] = useState(null);
  const [positions, setPositions] = useState([]);
  const [watchlists, setWatchlists] = useState([]);
  const [brief, setBrief] = useState(null);
  const [error, setError] = useState('');

  const loadPortfolioData = useCallback(async (portfolioId) => {
    if (!portfolioId) return;
    setError('');
    try {
      const [sumData, pnlData, posData, wlData, aiData] = await Promise.all([
        api.getPortfolioSummary(portfolioId),
        api.getPnlReport(portfolioId),
        api.getPositions(portfolioId),
        api.getWatchlists(),
        api.getAiBrief(portfolioId),
      ]);
      setSummary(sumData);
      setPnl(pnlData);
      setPositions(posData);
      setWatchlists(wlData);
      setBrief(aiData?.brief || null);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const list = await api.getPortfolios();
        setPortfolios(list);
        if (list.length) {
          setActivePortfolioId(list[0]._id);
          await loadPortfolioData(list[0]._id);
        }
      } catch (err) {
        setError(err.message);
      }
    }
    init();
  }, [loadPortfolioData]);

  const cashBalance = summary?.cashBalance ?? 0;
  const holdingsValue = summary?.holdingsValue ?? 0;
  const realizedPnl = pnl?.totalRealizedPnl ?? 0;

  return (
    <div className="container">
      <header className="topbar">
        <div className="brand">SmartTrader</div>
        <div className="row">
          {portfolios.length > 0 && (
            <select
              value={activePortfolioId}
              onChange={(e) => {
                setActivePortfolioId(e.target.value);
                loadPortfolioData(e.target.value);
              }}
            >
              {portfolios.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="secondary" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </header>

      {error && <div className="alert alert-err" style={{ marginBottom: 16 }}>{error}</div>}

      <section className="kpi-grid">
        <div className="card">
          <div className="kpi-label">Cash Balance</div>
          <div className="kpi-value">${Number(cashBalance).toLocaleString()}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Positions Value</div>
          <div className="kpi-value">${Number(holdingsValue).toLocaleString()}</div>
        </div>
        <div className="card">
          <div className="kpi-label">Realized PnL</div>
          <div className={`kpi-value ${realizedPnl >= 0 ? 'positive' : 'negative'}`}>
            {realizedPnl >= 0 ? '+' : ''}${Number(realizedPnl).toLocaleString()}
          </div>
        </div>
      </section>

      <div className="main-grid">
        <div className="stack">
          <PerformanceChart monthly={pnl?.monthly || []} />
          <PositionsTable positions={positions} exposures={summary?.exposures || []} />
        </div>
        <div className="stack">
          <OrderTicket
            portfolioId={activePortfolioId}
            onOrderExecuted={() => loadPortfolioData(activePortfolioId)}
          />
          <AiBriefCard brief={brief} />
          <WatchlistPanel
            watchlists={watchlists}
            onCreated={() => loadPortfolioData(activePortfolioId)}
          />
        </div>
      </div>
    </div>
  );
}
