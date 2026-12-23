const analyticsService = require('../services/analyticsService');

async function getSummary(req, res, next) {
  try {
    const { portfolioId } = req.query;
    if (!portfolioId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'portfolioId query parameter is required',
      });
    }

    const summary = await analyticsService.getPortfolioSummary({
      portfolioId,
      userId: req.user.id,
      role: req.user.role,
    });
    return res.status(200).json(summary);
  } catch (err) {
    return next(err);
  }
}

async function getPnl(req, res, next) {
  try {
    const { portfolioId } = req.query;
    if (!portfolioId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'portfolioId query parameter is required',
      });
    }

    const report = await analyticsService.getPnlReport({
      portfolioId,
      userId: req.user.id,
      role: req.user.role,
    });
    return res.status(200).json(report);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getSummary,
  getPnl,
};
