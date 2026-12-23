const mongoose = require('mongoose');
const Portfolio = require('../models/Portfolio');
const Transaction = require('../models/Transaction');

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function toObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : id;
}

async function assertPortfolioAccess(portfolioId, userId, role) {
  const portfolio = await Portfolio.findById(portfolioId);
  if (!portfolio) {
    throw httpError(404, 'Portfolio not found');
  }
  if (role !== 'admin' && String(portfolio.userId) !== String(userId)) {
    throw httpError(403, 'You do not own this portfolio');
  }
  return portfolio;
}

function buildPortfolioSummaryPipeline(portfolioId) {
  return [
    { $match: { _id: toObjectId(portfolioId) } },
    {
      $lookup: {
        from: 'positions',
        localField: '_id',
        foreignField: 'portfolioId',
        as: 'positions',
      },
    },
    {
      $addFields: {
        positionsWithValue: {
          $map: {
            input: '$positions',
            as: 'pos',
            in: {
              symbol: '$$pos.symbol',
              quantity: '$$pos.quantity',
              avgBuyPrice: '$$pos.avgBuyPrice',
              value: { $multiply: ['$$pos.quantity', '$$pos.avgBuyPrice'] },
            },
          },
        },
      },
    },
    {
      $addFields: {
        holdingsValue: { $sum: '$positionsWithValue.value' },
      },
    },
    {
      $addFields: {
        totalValue: { $add: ['$cashBalance', '$holdingsValue'] },
      },
    },
    {
      $project: {
        _id: 0,
        portfolioId: '$_id',
        name: 1,
        cashBalance: 1,
        holdingsValue: 1,
        totalValue: 1,
        exposures: {
          $map: {
            input: '$positionsWithValue',
            as: 'p',
            in: {
              symbol: '$$p.symbol',
              quantity: '$$p.quantity',
              avgBuyPrice: '$$p.avgBuyPrice',
              value: '$$p.value',
              exposurePct: {
                $cond: [
                  { $gt: ['$totalValue', 0] },
                  { $round: [{ $multiply: [{ $divide: ['$$p.value', '$totalValue'] }, 100] }, 2] },
                  0,
                ],
              },
            },
          },
        },
      },
    },
  ];
}

function buildPnlReportPipeline(portfolioId) {
  return [
    { $match: { portfolioId: toObjectId(portfolioId) } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalFees: { $sum: '$fee' },
              totalRealizedPnl: { $sum: { $ifNull: ['$realizedPnl', 0] } },
            },
          },
          { $project: { _id: 0, totalFees: 1, totalRealizedPnl: 1 } },
        ],
        monthly: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$executedAt' } },
              buyVolume: {
                $sum: {
                  $cond: [{ $eq: ['$side', 'buy'] }, { $multiply: ['$quantity', '$price'] }, 0],
                },
              },
              sellVolume: {
                $sum: {
                  $cond: [{ $eq: ['$side', 'sell'] }, { $multiply: ['$quantity', '$price'] }, 0],
                },
              },
              fees: { $sum: '$fee' },
              realizedPnl: { $sum: { $ifNull: ['$realizedPnl', 0] } },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              month: '$_id',
              buyVolume: 1,
              sellVolume: 1,
              fees: 1,
              realizedPnl: 1,
            },
          },
        ],
      },
    },
  ];
}

async function getPortfolioSummary({ portfolioId, userId, role }) {
  await assertPortfolioAccess(portfolioId, userId, role);
  const [summary] = await Portfolio.aggregate(buildPortfolioSummaryPipeline(portfolioId));
  return summary || null;
}

async function getPnlReport({ portfolioId, userId, role }) {
  await assertPortfolioAccess(portfolioId, userId, role);
  const [report] = await Transaction.aggregate(buildPnlReportPipeline(portfolioId));
  const totals = report?.totals?.[0] || { totalFees: 0, totalRealizedPnl: 0 };
  return {
    portfolioId,
    totalFees: totals.totalFees,
    totalRealizedPnl: totals.totalRealizedPnl,
    monthly: report?.monthly || [],
  };
}

module.exports = {
  buildPortfolioSummaryPipeline,
  buildPnlReportPipeline,
  getPortfolioSummary,
  getPnlReport,
};
