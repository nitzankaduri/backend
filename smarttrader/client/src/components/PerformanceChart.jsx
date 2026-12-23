import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export function PerformanceChart({ monthly = [] }) {
  return (
    <div className="card">
      <h3>Monthly Volume &amp; Realized PnL</h3>
      {!monthly.length ? (
        <p className="muted">Execute orders to populate performance history.</p>
      ) : (
        <div style={{ width: '100%', height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#263248" />
              <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#131a26',
                  border: '1px solid #263248',
                  color: '#f1f5f9',
                }}
              />
              <Bar dataKey="buyVolume" name="Buy Vol" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="sellVolume" name="Sell Vol" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
