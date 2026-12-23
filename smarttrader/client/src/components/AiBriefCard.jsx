export function AiBriefCard({ brief }) {
  const isFallback = brief?.degraded || brief?.source === 'fallback';

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
        <h3 style={{ margin: 0 }}>AI Portfolio Brief</h3>
        {brief && (
          <span className={`badge ${isFallback ? 'badge-fallback' : 'badge-live'}`}>
            {isFallback ? 'Fallback' : 'AI Live'}
          </span>
        )}
      </div>

      {!brief ? (
        <p className="muted">Loading portfolio brief...</p>
      ) : (
        <>
          <ul style={{ margin: '0 0 10px', paddingLeft: 18 }}>
            {(brief.highlights || []).map((item, idx) => (
              <li key={idx} style={{ marginBottom: 4, fontSize: '0.88rem' }}>
                {item}
              </li>
            ))}
          </ul>
          {isFallback && brief.reason && (
            <p className="muted" style={{ margin: '0 0 8px' }}>
              Fallback reason: {brief.reason}
            </p>
          )}
          <p className="muted" style={{ margin: 0, borderTop: '1px solid #263248', paddingTop: 8 }}>
            {brief.disclaimer || 'Not financial advice. For educational and simulation purposes only.'}
          </p>
        </>
      )}
    </div>
  );
}
