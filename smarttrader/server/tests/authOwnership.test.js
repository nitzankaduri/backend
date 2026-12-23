const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'test-secret';

const USER_A_ID = '507f1f77bcf86cd799439001';
const USER_B_ID = '507f1f77bcf86cd799439002';
const PORTFOLIO_A_ID = '507f1f77bcf86cd799439011';

const mockUsers = [];
const mockPortfolios = [
  { _id: '507f1f77bcf86cd799439011', userId: '507f1f77bcf86cd799439001', name: 'Main Portfolio', cashBalance: 100000 },
];

jest.mock('../src/models/User', () => ({
  create: jest.fn(async (data) => {
    const user = { _id: `user-${mockUsers.length + 1}`, role: 'trader', riskProfile: 'moderate', ...data };
    mockUsers.push(user);
    return user;
  }),
  findOne: jest.fn(async ({ email }) => mockUsers.find((u) => u.email === email) || null),
}));

jest.mock('../src/models/Portfolio', () => ({
  create: jest.fn(async (data) => {
    const p = { _id: `port-${mockPortfolios.length + 1}`, cashBalance: 100000, ...data };
    mockPortfolios.push(p);
    return p;
  }),
  findById: jest.fn(async (id) => mockPortfolios.find((p) => p._id === id) || null),
  find: jest.fn(({ userId }) => ({
    sort: jest.fn(async () => mockPortfolios.filter((p) => String(p.userId) === String(userId))),
  })),
}));

jest.mock('../src/models/Position', () => ({
  create: jest.fn(async (data) => ({ _id: 'pos-new', ...data })),
  find: jest.fn(() => ({
    sort: jest.fn(async () => []),
  })),
}));

const app = require('../src/app');

describe('Auth & Portfolio Ownership', () => {
  const tokenB = jwt.sign({ id: USER_B_ID, role: 'trader' }, process.env.JWT_SECRET);

  test('GET /api/positions without token returns 401 Unauthorized', async () => {
    const res = await request(app).get(`/api/positions?portfolioId=${PORTFOLIO_A_ID}`);
    expect(res.statusCode).toBe(401);
    expect(res.body.error).toBe('Unauthorized');
  });

  test('User B attempting to GET positions in User A portfolio receives 403 Forbidden', async () => {
    const res = await request(app)
      .get(`/api/positions?portfolioId=${PORTFOLIO_A_ID}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe('Forbidden');
  });

  test('User B attempting to POST position in User A portfolio receives 403 Forbidden', async () => {
    const res = await request(app)
      .post('/api/positions')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        portfolioId: PORTFOLIO_A_ID,
        symbol: 'MSFT',
        quantity: 5,
        avgBuyPrice: 410,
      });
    expect(res.statusCode).toBe(403);
    expect(res.body.error).toBe('Forbidden');
  });

  test('POST /api/auth/register creates default Main Portfolio without exposing passwordHash and login succeeds', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(reg.statusCode).toBe(201);
    expect(reg.body.token).toBeDefined();
    expect(reg.body.user.passwordHash).toBeUndefined();
    expect(reg.body.portfolio.name).toBe('Main Portfolio');

    const login = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });

    expect(login.statusCode).toBe(200);
    expect(login.body.token).toBeDefined();
    expect(login.body.user.passwordHash).toBeUndefined();
  });
});
