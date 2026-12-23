export function NewsCenter({ articles = [] }) {
  function badgeClass(label) {
    if (label === 'positive') return 'badge badge-live';
    if (label === 'negative') return 'badge badge-neg';
    return 'badge badge-fallback';
  }

  return (
    <div className="card">
      <h3>News Center</h3>
      {!articles.length ? (
        <p className="muted">No news articles available for your symbols yet.</p>
      ) : (
        <div className="stack" style={{ gap: 10 }}>
          {articles.map((item, idx) => (
            <div key={item._id || idx} style={{ borderBottom: '1px solid #263248', paddingBottom: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: 4 }}>
                <strong>{item.symbol}</strong>
                <span className={badgeClass(item.sentimentLabel)}>
                  {item.sentimentLabel || 'neutral'}
                </span>
              </div>
              <div style={{ fontSize: '0.9rem' }}>{item.title}</div>
              {item.source && <div className="muted">{item.source}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
