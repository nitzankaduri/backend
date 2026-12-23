const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const AuditLog = require('../models/AuditLog');
const { generateSecret, verifyTotp, buildOtpAuthUri } = require('../utils/totp');

function signToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    riskProfile: user.riskProfile,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
  };
}

async function register(req, res, next) {
  try {
    const { name, email, password, riskProfile } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'name, email, and password are required',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash,
      ...(riskProfile ? { riskProfile } : {}),
    });

    const portfolio = await Portfolio.create({
      userId: user._id,
      name: 'Main Portfolio',
    });

    await AuditLog.record({
      actorId: user._id,
      action: 'register',
      targetType: 'User',
      targetId: String(user._id),
      metadata: { email: user.email, portfolioId: String(portfolio._id) },
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
      portfolio,
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password, totpCode } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'email and password are required',
      });
    }

    const user = await User.findOne({ email: String(email).toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid email or password',
      });
    }

    if (user.twoFactorEnabled) {
      if (!totpCode || !verifyTotp(user.twoFactorSecret, totpCode)) {
        return res.status(401).json({
          error: 'Unauthorized',
          message: 'Valid 2FA TOTP code is required',
        });
      }
    }

    const token = signToken(user);
    await AuditLog.record({
      actorId: user._id,
      action: 'login',
      targetType: 'User',
      targetId: String(user._id),
      metadata: { email: user.email },
    });

    return res.status(200).json({
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

async function setupTwoFactor(req, res, next) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'Not Found', message: 'User not found' });
    }

    const secret = generateSecret();
    user.twoFactorSecret = secret;
    user.twoFactorEnabled = false;
    await user.save();

    return res.status(200).json({
      secret,
      otpauthUrl: buildOtpAuthUri({ email: user.email, secret }),
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyTwoFactor(req, res, next) {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user.id);
    if (!user || !user.twoFactorSecret) {
      return res.status(400).json({
        error: 'Bad Request',
        message: '2FA setup has not been initiated',
      });
    }

    if (!verifyTotp(user.twoFactorSecret, code)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid 2FA verification code',
      });
    }

    user.twoFactorEnabled = true;
    await user.save();

    await AuditLog.record({
      actorId: user._id,
      action: '2fa_enabled',
      targetType: 'User',
      targetId: String(user._id),
      metadata: { email: user.email },
    });

    return res.status(200).json({
      twoFactorEnabled: true,
      user: sanitizeUser(user),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
  setupTwoFactor,
  verifyTwoFactor,
};
