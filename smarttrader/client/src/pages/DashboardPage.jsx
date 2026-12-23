import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api/client';
import { connectMarketSocket } from '../api/socket';
import {
  setPortfolios,
  setActivePortfolioId,
  setPortfolioData,
} from '../store/portfoliosSlice';
import {
  priceTickReceived,
  setSelectedSymbol,
  setSymbolHistory,
} from '../store/marketSlice';
import {
  setWatchlists,
  alertReceived,
  dismissAlert,
} from '../store/watchlistsSlice';
import { setNews } from '../store/newsSlice';
import { PerformanceChart } from '../components/PerformanceChart';
import { CandlestickChart } from '../components/CandlestickChart';
import { PositionsTable } from '../components/PositionsTable';
import { OrderTicket } from '../components/OrderTicket';
import { WatchlistPanel } from '../components/WatchlistPanel';
import { AiBriefCard } from '../components/AiBriefCard';
import { RiskProfileQuiz } from '../components/RiskProfileQuiz';
import { OptimizationCard } from '../components/OptimizationCard';
import { NewsCenter } from '../components/NewsCenter';
import { AssistantChat } from '../components/AssistantChat';
import { TaxSummaryCard } from '../components/TaxSummaryCard';

export function DashboardPage({ onLogout }) {
  const dispatch = useDispatch();
  const { list: portfolios, activeId, summary, pnl, positions, brief } = useSelector(
    (s) => s.portfolios
  );
  const { livePrices, historyBySymbol, selectedSymbol } = useSelector((s) => s.market);
  const { items: watchlists, alerts } = useSelector((s) => s.watchlists);
  const articles = useSelector((s) => s.news.articles);
  const [error, setError] = useState('');

  const loadPortfolioData = useCallback(
    async (portfolioId, symbolToLoad) => {
      if (!portfolioId) return;
      setError('');
      try {
        const [sumData, pnlData, posData, wlData, aiData, newsData] = await Promise.all([
          api.getPortfolioSummary(portfolioId),
          api.getPnlReport(portfolioId),
          api.getPositions(portfolioId),
          api.getWatchlists(),
          api.getAiBrief(portfolioId),
          api.getNews(symbolToLoad).catch(() => []),
        ]);
        dispatch(
          setPortfolioData({
            summary: sumData,
            pnl: pnlData,
            positions: posData,
            brief: aiData?.brief || null,
          })
        );
        dispatch(setWatchlists(wlData));
        dispatch(setNews(newsData));

        const activeSym = symbolToLoad || posData[0]?.symbol || 'AAPL';
        dispatch(setSelectedSymbol(activeSym));
        const candles = await api.getMarketHistory(activeSym).catch(() => []);
        dispatch(setSymbolHistory({ symbol: activeSym, candles }));
      } catch (err) {
        setError(err.message);
      }
    },
    [dispatch]
  );

  useEffect(() => {
    async function init() {
      try {
        const list = await api.getPortfolios();
        dispatch(setPortfolios(list));
        if (list.length) {
          await loadPortfolioData(list[0]._id, selectedSymbol);
        }
      } catch (err) {
        setError(err.message);
      }
    }
    init();
  }, [dispatch, loadPortfolioData]);

  useEffect(() => {
    const disconnect = connectMarketSocket({
      onPriceUpdate: (tick) => dispatch(priceTickReceived(tick)),
      onAlertTriggered: (alert) => dispatch(alertReceived(alert)),
    });
    return disconnect;
  }, [dispatch]);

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
              value={activeId}
              onChange={(e) => {
                dispatch(setActivePortfolioId(e.target.value));
                loadPortfolioData(e.target.value, selectedSymbol);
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

      {alerts.map((alert, idx) => (
        <div
          key={`${alert.symbol}-${idx}`}
          className="alert alert-ok row"
          style={{ justifyContent: 'space-between', marginBottom: 12 }}
        >
          <span>
            Alert triggered: <strong>{alert.symbol}</strong> reached ${alert.price} ({alert.reason})
          </span>
          <button type="button" className="secondary" onClick={() => dispatch(dismissAlert(idx))}>
            Dismiss
          </button>
        </div>
      ))}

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
          <CandlestickChart
            symbol={selectedSymbol}
            candles={historyBySymbol[selectedSymbol] || []}
            liveTick={livePrices[selectedSymbol]}
          />
          <PerformanceChart monthly={pnl?.monthly || []} />
          <PositionsTable positions={positions} exposures={summary?.exposures || []} />
          <TaxSummaryCard
            portfolios={portfolios}
            pnl={pnl}
            positions={positions}
            livePrices={livePrices}
          />
          <NewsCenter articles={articles} />
        </div>

        <div className="stack">
          <OrderTicket
            portfolioId={activeId}
            onOrderExecuted={() => loadPortfolioData(activeId, selectedSymbol)}
          />
          <AiBriefCard brief={brief} />
          <AssistantChat portfolioSummary={summary} positions={positions} news={articles} />
          <OptimizationCard positions={positions} />
          <RiskProfileQuiz />
          <WatchlistPanel
            watchlists={watchlists}
            onCreated={() => loadPortfolioData(activeId, selectedSymbol)}
          />
        </div>
      </div>
    </div>
  );
}
