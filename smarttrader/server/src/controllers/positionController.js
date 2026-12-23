const positionService = require('../services/positionService');

async function createPosition(req, res, next) {
  try {
    const { portfolioId, symbol, quantity, avgBuyPrice, openedAt } = req.body;

    if (
      !portfolioId ||
      typeof symbol !== 'string' ||
      !symbol.trim() ||
      typeof quantity !== 'number' ||
      quantity <= 0 ||
      typeof avgBuyPrice !== 'number' ||
      avgBuyPrice < 0
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid position payload: portfolioId, symbol, quantity > 0, and avgBuyPrice >= 0 are required',
      });
    }

    const position = await positionService.createPosition({
      portfolioId,
      symbol: symbol.trim().toUpperCase(),
      quantity,
      avgBuyPrice,
      ...(openedAt ? { openedAt } : {}),
    });

    return res.status(201).json(position);
  } catch (err) {
    return next(err);
  }
}

async function getPositions(req, res, next) {
  try {
    const { portfolioId } = req.query;

    if (!portfolioId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'portfolioId query parameter is required',
      });
    }

    const positions = await positionService.getPositionsByPortfolio(portfolioId);
    return res.status(200).json(positions);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createPosition,
  getPositions,
};
