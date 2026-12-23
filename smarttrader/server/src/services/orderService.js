const Portfolio = require('../models/Portfolio');
const Position = require('../models/Position');
const Order = require('../models/Order');
const Transaction = require('../models/Transaction');
const AuditLog = require('../models/AuditLog');

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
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

async function executeOrder({ userId, role, portfolioId, payload, idempotencyKey }) {
  const portfolio = await assertPortfolioAccess(portfolioId, userId, role);

  if (idempotencyKey) {
    const existingOrder = await Order.findOne({ portfolioId, idempotencyKey });
    if (existingOrder) {
      return { replayed: true, order: existingOrder };
    }
  }

  const symbol = String(payload.symbol).trim().toUpperCase();
  const side = String(payload.side).toLowerCase();
  const type = String(payload.type || 'market').toLowerCase();
  const quantity = payload.quantity;
  const price = payload.price;
  const fee = payload.fee ?? 0;

  let position;
  let realizedPnl = null;

  if (side === 'buy') {
    const totalCost = quantity * price + fee;
    if (portfolio.cashBalance < totalCost) {
      throw httpError(400, 'Insufficient cash balance');
    }

    portfolio.cashBalance = Number((portfolio.cashBalance - totalCost).toFixed(8));
    await portfolio.save();

    position = await Position.findOne({ portfolioId, symbol });
    if (position) {
      const newQuantity = Number((position.quantity + quantity).toFixed(8));
      const weightedCost = position.quantity * position.avgBuyPrice + quantity * price;
      position.avgBuyPrice = Number((weightedCost / newQuantity).toFixed(8));
      position.quantity = newQuantity;
      await position.save();
    } else {
      position = await Position.create({
        portfolioId,
        symbol,
        quantity,
        avgBuyPrice: price,
      });
    }
  } else if (side === 'sell') {
    position = await Position.findOne({ portfolioId, symbol });
    if (!position || position.quantity < quantity) {
      throw httpError(400, 'Insufficient position quantity');
    }

    realizedPnl = Number(((price - position.avgBuyPrice) * quantity - fee).toFixed(8));
    position.quantity = Number((position.quantity - quantity).toFixed(8));
    await position.save();

    const proceeds = quantity * price - fee;
    portfolio.cashBalance = Number((portfolio.cashBalance + proceeds).toFixed(8));
    await portfolio.save();
  } else {
    throw httpError(400, 'Order side must be buy or sell');
  }

  const order = await Order.create({
    portfolioId,
    symbol,
    side,
    type,
    quantity,
    price,
    fee,
    status: 'filled',
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });

  const transaction = await Transaction.create({
    portfolioId,
    orderId: order._id,
    symbol,
    side,
    quantity,
    price,
    fee,
    realizedPnl,
    executedAt: new Date(),
  });

  await AuditLog.record({
    actorId: userId,
    action: 'order_executed',
    targetType: 'Order',
    targetId: String(order._id),
    metadata: { portfolioId: String(portfolioId), symbol, side, quantity, price },
  });

  return { replayed: false, order, transaction, position, portfolio };
}

async function getOrdersByPortfolio({ userId, role, portfolioId }) {
  await assertPortfolioAccess(portfolioId, userId, role);
  return Order.find({ portfolioId }).sort({ createdAt: -1 });
}

async function getTransactionsByPortfolio({ userId, role, portfolioId }) {
  await assertPortfolioAccess(portfolioId, userId, role);
  return Transaction.find({ portfolioId }).sort({ executedAt: -1 });
}

module.exports = {
  executeOrder,
  getOrdersByPortfolio,
  getTransactionsByPortfolio,
};
