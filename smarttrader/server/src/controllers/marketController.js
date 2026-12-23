const PriceHistory = require('../models/PriceHistory');
const News = require('../models/News');

async function getMarketHistory(req, res, next) {
  try {
    const { symbol, limit } = req.query;
    if (!symbol || !String(symbol).trim()) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'symbol query parameter is required',
      });
    }

    const parsedLimit = Math.min(Math.max(Number(limit) || 100, 1), 500);
    const history = await PriceHistory.find({ symbol: String(symbol).trim().toUpperCase() })
      .sort({ timestamp: -1 })
      .limit(parsedLimit);

    return res.status(200).json(history);
  } catch (err) {
    return next(err);
  }
}

async function getNews(req, res, next) {
  try {
    const { symbol, limit } = req.query;
    const filter = symbol && String(symbol).trim()
      ? { symbol: String(symbol).trim().toUpperCase() }
      : {};
    const parsedLimit = Math.min(Math.max(Number(limit) || 50, 1), 200);

    const articles = await News.find(filter)
      .sort({ publishedAt: -1 })
      .limit(parsedLimit);

    return res.status(200).json(articles);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getMarketHistory,
  getNews,
};
