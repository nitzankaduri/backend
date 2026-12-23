const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'test-secret';

const USER_A_ID = '507f1f77bcf86cd799439001';
const USER_B_ID = '507f1f77bcf86cd799439002';
const PORTFOLIO_A_ID = '507f1f77bcf86cd799439011';

const mockPortfolioAggregate = jest.fn();
const mockTransactionAggregate = jest.fn();

jest.mock('../src/models/Portfolio', () => ({
  findById: jest.fn(async (id) => {
    if (id === '507f1f77bcf86cd799439011') {
      return { _id: id, userId: '507f1f77bcf86cd799439001', name: 'Main Portfolio', cashBalance: 5000 };
    }
    return null;
  }),
  aggregate: (...args) => mockPortfolioAggregate(...args),
}));

jest.mock('../src/models/Transaction', () => ({
  aggregate: (...args) => mockTransactionAggregate(...args),
}));

const app = require('../src/app');

describe('Analytics Aggregation Pipelines & Permissions', () => {
  const tokenA = jwt.sign({ id: USER_A_ID, role: 'trader' }, process.env.JWT_SECRET);
  const tokenB = jwt.sign({ id: USER_B_ID, role: 'trader' }, process.env.JWT_SECRET);

  beforeEach(() => {
    mockPortfolioAggregate.mockReset();
    mockTransactionAggregate.mockReset();
  });

  test('GET /api/analytics/summary without token returns 401 Unauthorized', async () => {
    const res = await request(app).get(`/api/analytics/summary?portfolioId=${PORTFOLIO_A_ID}`);
    expect(res.statusCode).toBe(401);
  });

  test('User B accessing User A analytics returns 403 Forbidden', async () => {
    const res = await request(app)
      .get(`/api/analytics/pnl?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.statusCode).toBe(403);
  });

  test('GET /api/analytics/summary runs positions lookup pipeline and returns exposure percentages', async () => {
    mockPortfolioAggregate.mockResolvedValue([
      {
        portfolioId: PORTFOLIO_A_ID,
        name: 'Main Portfolio',
        cashBalance: 5000,
        holdingsValue: 5000,
        totalValue: 10000,
        exposures: [
          { symbol: 'AAPL', quantity: 20, avgBuyPrice: 150, value: 3000, exposurePct: 30 },
          { symbol: 'MSFT', quantity: 10, avgBuyPrice: 200, value: 2000, exposurePct: 20 },
        ],
      },
    ]);

    const res = await request(app)
      .get(`/api/analytics/summary?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.totalValue).toBe(10000);
    expect(res.body.exposures).toHaveLength(2);
    expect(res.body.exposures[0].exposurePct).toBe(30);

    const pipeline = mockPortfolioAggregate.mock.calls[0][0];
    expect(pipeline[0]).toHaveProperty('$match');
    expect(pipeline[1]).toHaveProperty('$lookup.from', 'positions');
    expect(pipeline[pipeline.length - 1]).toHaveProperty('$project.exposures');
  });

  test('GET /api/analytics/pnl runs transactions facet pipeline and returns totals and monthly volume', async () => {
    mockTransactionAggregate.mockResolvedValue([
      {
        totals: [{ totalFees: 15, totalRealizedPnl: 420 }],
        monthly: [
          { month: '2026-12', buyVolume: 3000, sellVolume: 3435, fees: 15, realizedPnl: 420 },
        ],
      },
    ]);

    const res = await request(app)
      .get(`/api/analytics/pnl?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenA}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.totalFees).toBe(15);
    expect(res.body.totalRealizedPnl).toBe(420);
    expect(res.body.monthly).toEqual([
      { month: '2026-12', buyVolume: 3000, sellVolume: 3435, fees: 15, realizedPnl: 420 },
    ]);

    const pipeline = mockTransactionAggregate.mock.calls[0][0];
    expect(pipeline[0]).toHaveProperty('$match');
    expect(pipeline[1]).toHaveProperty('$facet.totals');
    expect(pipeline[1]).toHaveProperty('$facet.monthly');
  });
});
