import { useState } from 'react';
import { api } from '../api/client';

const LEGAL_DISCLAIMER = 'Not financial advice. For educational and simulation purposes only.';

export function AssistantChat({ portfolioSummary, positions = [], news = [] }) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleAsk(e) {
    e.preventDefault();
    if (!question.trim()) return;

    const userQuestion = question.trim();
    setQuestion('');
    setError('');
    setLoading(true);
    try {
      const data = await api.assistantChat({
        question: userQuestion,
        portfolio: {
          cashBalance: portfolioSummary?.cashBalance ?? 0,
          totalValue: portfolioSummary?.totalValue ?? 0,
          positions,
        },
        news,
      });

      setMessages((prev) => [
        ...prev,
        { role: 'user', text: userQuestion },
        {
          role: 'assistant',
          text: data.answer,
          sources: data.sources || [],
          disclaimer: data.disclaimer || LEGAL_DISCLAIMER,
        },
      ]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card">
      <h3>AI Financial Assistant</h3>
      <div className="stack" style={{ gap: 8, maxHeight: 220, overflowY: 'auto', marginBottom: 10 }}>
        {!messages.length ? (
          <p className="muted" style={{ margin: 0 }}>
            Ask about your positions, cash allocation, news, or financial terms (e.g., Sharpe ratio).
          </p>
        ) : (
          messages.map((m, idx) => (
            <div
              key={idx}
              style={{
                padding: 8,
                borderRadius: 6,
                background: m.role === 'user' ? '#1b2434' : '#0f172a',
                border: '1px solid #263248',
                fontSize: '0.86rem',
              }}
            >
              <strong>{m.role === 'user' ? 'You' : 'Assistant'}:</strong> {m.text}
              {m.sources?.length > 0 && (
                <div className="muted" style={{ marginTop: 4 }}>
                  Sources: {m.sources.join(', ')}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleAsk} className="row">
        <input
          placeholder="Ask about your portfolio..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          style={{ flex: 1 }}
        />
        <button type="submit" disabled={loading}>
          {loading ? '...' : 'Ask'}
        </button>
      </form>

      {error && <div className="alert alert-err">{error}</div>}
      <p className="muted" style={{ margin: '10px 0 0', borderTop: '1px solid #263248', paddingTop: 8 }}>
        {LEGAL_DISCLAIMER}
      </p>
    </div>
  );
}
