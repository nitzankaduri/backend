const analyticsService = require('../services/analyticsService');
const aiClient = require('../services/aiClient');

async function getPortfolioBrief(req, res, next) {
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

    if (!summary) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Portfolio summary not found',
      });
    }

    const brief = await aiClient.explainPortfolio(summary);
    return res.status(200).json({
      portfolioId,
      summary,
      brief,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPortfolioBrief,
};
