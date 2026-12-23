import { useRef, useState } from 'react';
import { api } from '../api/client';

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function OrderTicket({ portfolioId, onOrderExecuted }) {
  const [symbol, setSymbol] = useState('AAPL');
  const [side, setSide] = useState('buy');
  const [type, setType] = useState('market');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('180');
  const [status, setStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const pendingKeyRef = useRef(generateIdempotencyKey());

  function resetKey() {
    pendingKeyRef.current = generateIdempotencyKey();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!portfolioId) return;

    setSubmitting(true);
    setStatus(null);
    const idempotencyKey = pendingKeyRef.current;

    try {
      const result = await api.placeOrder(
        {
          portfolioId,
          symbol: symbol.trim().toUpperCase(),
          side,
          type,
          quantity: Number(quantity),
          price: Number(price),
        },
        idempotencyKey
      );

      setStatus({
        ok: true,
        message: result.idempotentReplay
          ? `Idempotent replay (${idempotencyKey.slice(0, 8)}): order already executed.`
          : `${side.toUpperCase()} ${quantity} ${symbol.toUpperCase()} @ $${price} filled.`,
      });
      resetKey();
      if (onOrderExecuted) onOrderExecuted();
    } catch (err) {
      setStatus({ ok: false, message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="card">
      <h3>Order Ticket</h3>
      <form onSubmit={handleSubmit}>
        <div className="row">
          <div className="field">
            <label htmlFor="ord-symbol">Symbol</label>
            <input
              id="ord-symbol"
              value={symbol}
              onChange={(e) => {
                setSymbol(e.target.value);
                resetKey();
              }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ord-type">Type</label>
            <select
              id="ord-type"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                resetKey();
              }}
            >
              <option value="market">Market</option>
              <option value="limit">Limit</option>
              <option value="stop">Stop</option>
            </select>
          </div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="ord-qty">Quantity</label>
            <input
              id="ord-qty"
              type="number"
              min="0.01"
              step="any"
              value={quantity}
              onChange={(e) => {
                setQuantity(e.target.value);
                resetKey();
              }}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="ord-price">Price ($)</label>
            <input
              id="ord-price"
              type="number"
              min="0"
              step="any"
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                resetKey();
              }}
              required
            />
          </div>
        </div>

        <div className="row" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className={side === 'buy' ? 'buy' : 'secondary'}
            style={{ flex: 1 }}
            onClick={() => {
              setSide('buy');
              resetKey();
            }}
          >
            Buy
          </button>
          <button
            type="button"
            className={side === 'sell' ? 'sell' : 'secondary'}
            style={{ flex: 1 }}
            onClick={() => {
              setSide('sell');
              resetKey();
            }}
          >
            Sell
          </button>
        </div>

        <button type="submit" disabled={submitting || !portfolioId} style={{ width: '100%' }}>
          {submitting ? 'Submitting...' : `Submit ${side.toUpperCase()} Order`}
        </button>
      </form>

      {status && (
        <div className={`alert ${status.ok ? 'alert-ok' : 'alert-err'}`}>{status.message}</div>
      )}
    </div>
  );
}
