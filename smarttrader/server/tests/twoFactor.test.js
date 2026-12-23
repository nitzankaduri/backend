const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const User = require('../src/models/User');
const { generateTotp } = require('../src/utils/totp');
const app = require('../src/app');

process.env.JWT_SECRET = 'test-secret';

describe('2FA (TOTP) Setup, Verification & Login Enforcement', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('setup generates secret, verify enables 2FA, and login requires valid TOTP code', async () => {
    const passwordHash = await bcrypt.hash('Secret123!', 10);
    const mockUser = {
      _id: '507f1f77bcf86cd799439099',
      name: 'Dana',
      email: 'dana@example.com',
      passwordHash,
      role: 'trader',
      riskProfile: 'moderate',
      twoFactorEnabled: false,
      twoFactorSecret: null,
      save: jest.fn(async function save() {
        return this;
      }),
    };

    jest.spyOn(User, 'findById').mockResolvedValue(mockUser);
    jest.spyOn(User, 'findOne').mockResolvedValue(mockUser);

    const token = jwt.sign({ id: mockUser._id, role: 'trader' }, process.env.JWT_SECRET);

    const setupRes = await request(app)
      .post('/api/auth/2fa/setup')
      .set('Authorization', `Bearer ${token}`);
    expect(setupRes.statusCode).toBe(200);
    expect(setupRes.body.secret).toBeDefined();
    expect(setupRes.body.otpauthUrl).toContain('otpauth://totp/');

    const badVerify = await request(app)
      .post('/api/auth/2fa/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: '000000' });
    expect(badVerify.statusCode).toBe(400);

    const validCode = generateTotp(setupRes.body.secret);
    const verifyRes = await request(app)
      .post('/api/auth/2fa/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ code: validCode });
    expect(verifyRes.statusCode).toBe(200);
    expect(verifyRes.body.twoFactorEnabled).toBe(true);
    expect(verifyRes.body.user.twoFactorSecret).toBeUndefined();

    const loginNoCode = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dana@example.com', password: 'Secret123!' });
    expect(loginNoCode.statusCode).toBe(401);

    const loginWithCode = await request(app)
      .post('/api/auth/login')
      .send({ email: 'dana@example.com', password: 'Secret123!', totpCode: validCode });
    expect(loginWithCode.statusCode).toBe(200);
    expect(loginWithCode.body.token).toBeDefined();
  });
});
