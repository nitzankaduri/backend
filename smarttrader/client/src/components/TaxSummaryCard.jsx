export function TaxSummaryCard({ portfolios = [], pnl, positions = [], livePrices = {} }) {
  const realizedPnl = pnl?.totalRealizedPnl ?? 0;
  const totalFees = pnl?.totalFees ?? 0;

  const unrealizedPnl = positions.reduce((acc, pos) => {
    const live = livePrices[pos.symbol]?.close ?? pos.avgBuyPrice;
    return acc + (live - pos.avgBuyPrice) * pos.quantity;
  }, 0);

  return (
    <div className="card">
      <h3>Tax Summary &amp; Portfolio Comparison</h3>
      <div className="kpi-grid" style={{ marginBottom: 12 }}>
        <div>
          <div className="kpi-label">Realized PnL</div>
          <div className={realizedPnl >= 0 ? 'positive' : 'negative'}>
            <strong>${realizedPnl.toFixed(2)}</strong>
          </div>
        </div>
        <div>
          <div className="kpi-label">Est. Unrealized PnL</div>
          <div className={unrealizedPnl >= 0 ? 'positive' : 'negative'}>
            <strong>${unrealizedPnl.toFixed(2)}</strong>
          </div>
        </div>
        <div>
          <div className="kpi-label">Annual Fees</div>
          <div>
            <strong>${totalFees.toFixed(2)}</strong>
          </div>
        </div>
      </div>

      {portfolios.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Portfolio</th>
              <th>Cash Balance</th>
            </tr>
          </thead>
          <tbody>
            {portfolios.map((p) => (
              <tr key={p._id}>
                <td>{p.name}</td>
                <td>${Number(p.cashBalance ?? 0).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
