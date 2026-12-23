const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'test-secret';

const USER_A_ID = '507f1f77bcf86cd799439001';
const USER_B_ID = '507f1f77bcf86cd799439002';
const PORTFOLIO_A_ID = '507f1f77bcf86cd799439011';

const mockSummary = {
  portfolioId: PORTFOLIO_A_ID,
  name: 'Main Portfolio',
  cashBalance: 5000,
  holdingsValue: 5000,
  totalValue: 10000,
  exposures: [{ symbol: 'AAPL', quantity: 20, avgBuyPrice: 250, value: 5000, exposurePct: 50 }],
};

jest.mock('../src/models/Portfolio', () => ({
  findById: jest.fn(async (id) => {
    if (id === '507f1f77bcf86cd799439011') {
      return { _id: id, userId: '507f1f77bcf86cd799439001', name: 'Main Portfolio', cashBalance: 5000 };
    }
    return null;
  }),
  aggregate: jest.fn(async () => [mockSummary]),
}));

const app = require('../src/app');

describe('AI Portfolio Brief & Resilient Fallback', () => {
  const tokenA = jwt.sign({ id: USER_A_ID, role: 'trader' }, process.env.JWT_SECRET);
  const tokenB = jwt.sign({ id: USER_B_ID, role: 'trader' }, process.env.JWT_SECRET);
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  test('GET /api/ai/portfolio-brief without token returns 401', async () => {
    const res = await request(app).get(`/api/ai/portfolio-brief?portfolioId=${PORTFOLIO_A_ID}`);
    expect(res.statusCode).toBe(401);
  });

  test('User B accessing User A portfolio brief returns 403', async () => {
    const res = await request(app)
      .get(`/api/ai/portfolio-brief?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.statusCode).toBe(403);
  });

  test('returns ai-service response when FastAPI succeeds', async () => {
    global.fetch = jest.fn(async () => ({
      ok: true,
      json: async () => ({
        portfolio_id: PORTFOLIO_A_ID,
        cash_allocation_pct: 50,
        top_exposure: 'AAPL',
        highlights: ['Largest exposure is AAPL at 50%.'],
        disclaimer: 'Not financial advice. For educational and simulation purposes only.',
      }),
    }));

    const res = await request(app)
      .get(`/api/ai/portfolio-brief?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.brief.source).toBe('ai-service');
    expect(res.body.brief.degraded).toBe(false);
    expect(res.body.brief.top_exposure).toBe('AAPL');
  });

  test('returns explicit fallback without crashing when AI service times out', async () => {
    global.fetch = jest.fn(async () => {
      const err = new Error('The operation was aborted');
      err.name = 'AbortError';
      throw err;
    });

    const res = await request(app)
      .get(`/api/ai/portfolio-brief?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.brief.source).toBe('fallback');
    expect(res.body.brief.degraded).toBe(true);
    expect(res.body.brief.reason).toBe('AI service timeout');
    expect(res.body.brief.disclaimer).toMatch(/Not financial advice/i);
  });
});
