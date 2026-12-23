import { useEffect, useRef } from 'react';
import { createChart } from 'lightweight-charts';

function computeSma(candles, period = 5) {
  const sma = [];
  for (let i = period - 1; i < candles.length; i += 1) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      sum += candles[j].close;
    }
    sma.push({
      time: candles[i].time,
      value: Number((sum / period).toFixed(2)),
    });
  }
  return sma;
}

export function CandlestickChart({ symbol, candles = [], liveTick }) {
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !candles.length) return undefined;

    const chart = createChart(containerRef.current, {
      height: 250,
      layout: {
        background: { color: '#131a26' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      timeScale: { borderColor: '#263248' },
      rightPriceScale: { borderColor: '#263248' },
    });

    const candleSeries = chart.addCandlestickSeries({
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });

    const formatted = candles
      .map((c) => ({
        time: Math.floor(new Date(c.timestamp).getTime() / 1000),
        open: Number(c.open),
        high: Number(c.high),
        low: Number(c.low),
        close: Number(c.close),
      }))
      .sort((a, b) => a.time - b.time);

    candleSeries.setData(formatted);

    if (formatted.length >= 5) {
      const smaSeries = chart.addLineSeries({
        color: '#3b82f6',
        lineWidth: 2,
      });
      smaSeries.setData(computeSma(formatted, 5));
    }

    chart.timeScale().fitContent();

    const handleResize = () => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [candles]);

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>{symbol} — Candlestick &amp; SMA(5)</h3>
        {liveTick && (
          <span className="badge badge-live">Live ${Number(liveTick.close).toFixed(2)}</span>
        )}
      </div>
      {!candles.length ? (
        <p className="muted">No OHLCV history yet for {symbol}.</p>
      ) : (
        <div ref={containerRef} style={{ width: '100%' }} />
      )}
    </div>
  );
}
