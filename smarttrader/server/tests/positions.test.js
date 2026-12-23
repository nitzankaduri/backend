const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'test-secret';

const mockExistingKeys = new Set();
const USER_A_ID = '507f1f77bcf86cd799439001';
const PORTFOLIO_A_ID = '507f1f77bcf86cd799439011';

jest.mock('../src/models/Portfolio', () => ({
  findById: jest.fn(async (id) => {
    if (id === '507f1f77bcf86cd799439011') {
      return { _id: id, userId: '507f1f77bcf86cd799439001', name: 'Main Portfolio' };
    }
    return null;
  }),
}));

jest.mock('../src/models/Position', () => ({
  create: jest.fn(async (data) => {
    const key = `${data.portfolioId}:${data.symbol}`;
    if (mockExistingKeys.has(key)) {
      const err = new Error('E11000 duplicate key error collection: positions');
      err.code = 11000;
      err.keyValue = { portfolioId: data.portfolioId, symbol: data.symbol };
      throw err;
    }
    mockExistingKeys.add(key);
    return { _id: 'pos-1', openedAt: new Date().toISOString(), ...data };
  }),
}));

const app = require('../src/app');

describe('POST /api/positions', () => {
  const tokenA = jwt.sign({ id: USER_A_ID, role: 'trader' }, process.env.JWT_SECRET);

  beforeEach(() => {
    mockExistingKeys.clear();
  });

  test('returns 201 on valid creation and 409 on duplicate portfolioId + symbol', async () => {
    const payload = {
      portfolioId: PORTFOLIO_A_ID,
      symbol: 'AAPL',
      quantity: 10,
      avgBuyPrice: 185.5,
    };

    const created = await request(app)
      .post('/api/positions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(payload);
    expect(created.statusCode).toBe(201);
    expect(created.body.symbol).toBe('AAPL');

    const duplicate = await request(app)
      .post('/api/positions')
      .set('Authorization', `Bearer ${tokenA}`)
      .send(payload);
    expect(duplicate.statusCode).toBe(409);
    expect(duplicate.body.error).toBe('Conflict');
  });
});
