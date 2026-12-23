import { useState } from 'react';
import { api } from '../api/client';

export function WatchlistPanel({ watchlists = [], onCreated }) {
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [error, setError] = useState('');

  async function handleCreate(e) {
    e.preventDefault();
    setError('');
    try {
      await api.createWatchlist({
        name: name.trim(),
        symbols: symbol.trim() ? [{ symbol: symbol.trim().toUpperCase() }] : [],
      });
      setName('');
      setSymbol('');
      if (onCreated) onCreated();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <h3>Watchlists</h3>
      {!watchlists.length ? (
        <p className="muted">No watchlists yet.</p>
      ) : (
        <div className="stack" style={{ gap: 8, marginBottom: 12 }}>
          {watchlists.map((wl) => (
            <div key={wl._id} style={{ borderBottom: '1px solid #263248', paddingBottom: 6 }}>
              <strong>{wl.name}</strong>
              <div className="muted">
                {wl.symbols?.length
                  ? wl.symbols.map((s) => s.symbol).join(', ')
                  : 'No symbols'}
              </div>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleCreate} className="row">
        <input
          placeholder="List name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          style={{ flex: 1 }}
        />
        <input
          placeholder="Symbol"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          style={{ width: 90 }}
        />
        <button type="submit">Add</button>
      </form>
      {error && <div className="alert alert-err">{error}</div>}
    </div>
  );
}
