const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'test-secret';

const USER_A_ID = '507f1f77bcf86cd799439001';
const PORTFOLIO_A_ID = '507f1f77bcf86cd799439011';

const mockState = {
  portfolios: [],
  positions: [],
  orders: [],
  transactions: [],
};

jest.mock('../src/models/Portfolio', () => ({
  findById: jest.fn(async (id) => mockState.portfolios.find((p) => p._id === id) || null),
}));

jest.mock('../src/models/Position', () => ({
  findOne: jest.fn(
    async ({ portfolioId, symbol }) =>
      mockState.positions.find((p) => p.portfolioId === portfolioId && p.symbol === symbol) || null
  ),
  create: jest.fn(async (data) => {
    const doc = {
      _id: `pos-${mockState.positions.length + 1}`,
      ...data,
      save: jest.fn(async function save() {
        return this;
      }),
    };
    mockState.positions.push(doc);
    return doc;
  }),
}));

jest.mock('../src/models/Order', () => ({
  findOne: jest.fn(
    async ({ portfolioId, idempotencyKey }) =>
      mockState.orders.find(
        (o) => o.portfolioId === portfolioId && o.idempotencyKey === idempotencyKey
      ) || null
  ),
  create: jest.fn(async (data) => {
    const doc = { _id: `ord-${mockState.orders.length + 1}`, ...data };
    mockState.orders.push(doc);
    return doc;
  }),
  find: jest.fn(({ portfolioId }) => ({
    sort: jest.fn(async () => mockState.orders.filter((o) => o.portfolioId === portfolioId)),
  })),
}));

jest.mock('../src/models/Transaction', () => ({
  create: jest.fn(async (data) => {
    const doc = { _id: `tx-${mockState.transactions.length + 1}`, ...data };
    mockState.transactions.push(doc);
    return doc;
  }),
  find: jest.fn(({ portfolioId }) => ({
    sort: jest.fn(async () => mockState.transactions.filter((t) => t.portfolioId === portfolioId)),
  })),
}));

const app = require('../src/app');

describe('Orders, Transactions & Idempotency', () => {
  const tokenA = jwt.sign({ id: USER_A_ID, role: 'trader' }, process.env.JWT_SECRET);

  beforeEach(() => {
    mockState.portfolios = [
      {
        _id: PORTFOLIO_A_ID,
        userId: USER_A_ID,
        name: 'Main Portfolio',
        cashBalance: 10000,
        save: jest.fn(async function save() {
          return this;
        }),
      },
    ];
    mockState.positions = [];
    mockState.orders = [];
    mockState.transactions = [];
  });

  test('valid buy order updates Position, cashBalance, and creates Transaction', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', 'buy-aapl-1')
      .send({
        portfolioId: PORTFOLIO_A_ID,
        symbol: 'AAPL',
        side: 'buy',
        type: 'market',
        quantity: 10,
        price: 150,
        fee: 5,
      });

    expect(res.statusCode).toBe(201);
    expect(res.body.cashBalance).toBe(8495);
    expect(res.body.position.quantity).toBe(10);
    expect(res.body.position.avgBuyPrice).toBe(150);
    expect(res.body.transaction.side).toBe('buy');
    expect(res.body.transaction.realizedPnl).toBeNull();
    expect(mockState.orders).toHaveLength(1);
    expect(mockState.transactions).toHaveLength(1);
  });

  test('replaying the same Idempotency-Key returns 200 without duplicating balance or position', async () => {
    const payload = {
      portfolioId: PORTFOLIO_A_ID,
      symbol: 'MSFT',
      side: 'buy',
      quantity: 4,
      price: 250,
      fee: 0,
    };

    const first = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', 'idem-msft-1')
      .send(payload);
    expect(first.statusCode).toBe(201);

    const replay = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .set('Idempotency-Key', 'idem-msft-1')
      .send(payload);
    expect(replay.statusCode).toBe(200);
    expect(replay.body.idempotentReplay).toBe(true);
    expect(replay.body.order._id).toBe(first.body.order._id);
    expect(mockState.portfolios[0].cashBalance).toBe(9000);
    expect(mockState.positions[0].quantity).toBe(4);
    expect(mockState.orders).toHaveLength(1);
    expect(mockState.transactions).toHaveLength(1);
  });

  test('selling more than existing position quantity is rejected with 400', async () => {
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        portfolioId: PORTFOLIO_A_ID,
        symbol: 'NVDA',
        side: 'buy',
        quantity: 2,
        price: 500,
      });

    const oversell = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        portfolioId: PORTFOLIO_A_ID,
        symbol: 'NVDA',
        side: 'sell',
        quantity: 5,
        price: 550,
      });

    expect(oversell.statusCode).toBe(400);
    expect(mockState.positions[0].quantity).toBe(2);
    expect(mockState.portfolios[0].cashBalance).toBe(9000);
  });
});
