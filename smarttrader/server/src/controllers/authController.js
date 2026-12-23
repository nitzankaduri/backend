const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Portfolio = require('../models/Portfolio');
const AuditLog = require('../models/AuditLog');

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
    const { email, password } = req.body;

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

module.exports = {
  register,
  login,
};
