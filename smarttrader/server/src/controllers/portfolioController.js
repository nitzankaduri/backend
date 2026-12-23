const Portfolio = require('../models/Portfolio');

async function getPortfolios(req, res, next) {
  try {
    const portfolios = await Portfolio.find({ userId: req.user.id }).sort({ createdAt: 1 });
    return res.status(200).json(portfolios);
  } catch (err) {
    return next(err);
  }
}

async function createPortfolio(req, res, next) {
  try {
    const { name, cashBalance } = req.body;

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Portfolio name is required',
      });
    }

    if (cashBalance !== undefined && (typeof cashBalance !== 'number' || cashBalance < 0)) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'cashBalance must be a non-negative number',
      });
    }

    const portfolio = await Portfolio.create({
      userId: req.user.id,
      name: name.trim(),
      ...(cashBalance !== undefined ? { cashBalance } : {}),
    });

    return res.status(201).json(portfolio);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPortfolios,
  createPortfolio,
};
