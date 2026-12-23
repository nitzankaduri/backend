const Position = require('../models/Position');

async function createPosition(data) {
  return Position.create(data);
}

async function getPositionsByPortfolio(portfolioId) {
  return Position.find({ portfolioId }).sort({ symbol: 1 });
}

module.exports = {
  createPosition,
  getPositionsByPortfolio,
};
