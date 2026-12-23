export function PositionsTable({ positions = [], exposures = [] }) {
  const exposureMap = new Map(exposures.map((e) => [e.symbol, e]));

  return (
    <div className="card">
      <h3>Positions</h3>
      {!positions.length ? (
        <p className="muted">No open positions in this portfolio.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Symbol</th>
              <th>Qty</th>
              <th>Avg Buy</th>
              <th>Value</th>
              <th>Exposure</th>
            </tr>
          </thead>
          <tbody>
            {positions.map((pos) => {
              const exp = exposureMap.get(pos.symbol);
              const value = exp ? exp.value : pos.quantity * pos.avgBuyPrice;
              return (
                <tr key={pos._id || pos.symbol}>
                  <td><strong>{pos.symbol}</strong></td>
                  <td>{pos.quantity}</td>
                  <td>${Number(pos.avgBuyPrice).toFixed(2)}</td>
                  <td>${Number(value).toFixed(2)}</td>
                  <td>{exp ? `${exp.exposurePct}%` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
