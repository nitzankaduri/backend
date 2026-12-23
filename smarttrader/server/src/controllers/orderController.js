const orderService = require('../services/orderService');

const VALID_SIDES = new Set(['buy', 'sell']);
const VALID_TYPES = new Set(['market', 'limit', 'stop']);

async function createOrder(req, res, next) {
  try {
    const { portfolioId, symbol, side, type = 'market', quantity, price, fee = 0 } = req.body;
    const idempotencyKey = (req.get('Idempotency-Key') || '').trim() || undefined;

    if (
      !portfolioId ||
      typeof symbol !== 'string' ||
      !symbol.trim() ||
      typeof side !== 'string' ||
      !VALID_SIDES.has(side.toLowerCase()) ||
      typeof type !== 'string' ||
      !VALID_TYPES.has(type.toLowerCase()) ||
      typeof quantity !== 'number' ||
      quantity <= 0 ||
      typeof price !== 'number' ||
      price < 0 ||
      typeof fee !== 'number' ||
      fee < 0
    ) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Invalid order payload',
      });
    }

    const result = await orderService.executeOrder({
      userId: req.user.id,
      role: req.user.role,
      portfolioId,
      payload: { symbol, side, type, quantity, price, fee },
      idempotencyKey,
    });

    if (result.replayed) {
      return res.status(200).json({
        idempotentReplay: true,
        order: result.order,
      });
    }

    return res.status(201).json({
      order: result.order,
      transaction: result.transaction,
      position: result.position,
      cashBalance: result.portfolio.cashBalance,
    });
  } catch (err) {
    return next(err);
  }
}

async function getOrders(req, res, next) {
  try {
    const { portfolioId } = req.query;
    if (!portfolioId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'portfolioId query parameter is required',
      });
    }

    const orders = await orderService.getOrdersByPortfolio({
      userId: req.user.id,
      role: req.user.role,
      portfolioId,
    });
    return res.status(200).json(orders);
  } catch (err) {
    return next(err);
  }
}

async function getTransactions(req, res, next) {
  try {
    const { portfolioId } = req.query;
    if (!portfolioId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'portfolioId query parameter is required',
      });
    }

    const transactions = await orderService.getTransactionsByPortfolio({
      userId: req.user.id,
      role: req.user.role,
      portfolioId,
    });
    return res.status(200).json(transactions);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createOrder,
  getOrders,
  getTransactions,
};
