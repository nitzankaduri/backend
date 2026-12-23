const Watchlist = require('../models/Watchlist');
const AuditLog = require('../models/AuditLog');

function normalizeSymbols(symbols = []) {
  return symbols.map((item) => ({
    symbol: String(item.symbol || '').trim().toUpperCase(),
    targetHigh: item.targetHigh ?? null,
    targetLow: item.targetLow ?? null,
    abnormalMovePct: item.abnormalMovePct ?? null,
    triggeredAt: item.triggeredAt ?? null,
    status: item.status || 'active',
  }));
}

async function assertWatchlistAccess(id, user) {
  const watchlist = await Watchlist.findById(id);
  if (!watchlist) {
    return { status: 404, body: { error: 'Not Found', message: 'Watchlist not found' } };
  }
  if (user.role !== 'admin' && String(watchlist.userId) !== String(user.id)) {
    return { status: 403, body: { error: 'Forbidden', message: 'You do not own this watchlist' } };
  }
  return { ok: true, watchlist };
}

async function listWatchlists(req, res, next) {
  try {
    const watchlists = await Watchlist.find({ userId: req.user.id }).sort({ createdAt: 1 });
    return res.status(200).json(watchlists);
  } catch (err) {
    return next(err);
  }
}

async function createWatchlist(req, res, next) {
  try {
    const { name, symbols } = req.body;
    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ error: 'Bad Request', message: 'Watchlist name is required' });
    }

    const watchlist = await Watchlist.create({
      userId: req.user.id,
      name: name.trim(),
      symbols: Array.isArray(symbols) ? normalizeSymbols(symbols) : [],
    });

    await AuditLog.record({
      actorId: req.user.id,
      action: 'watchlist_changed',
      targetType: 'Watchlist',
      targetId: String(watchlist._id),
      metadata: { operation: 'create', name: watchlist.name },
    });

    return res.status(201).json(watchlist);
  } catch (err) {
    return next(err);
  }
}

async function updateWatchlist(req, res, next) {
  try {
    const access = await assertWatchlistAccess(req.params.id, req.user);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    const { name, symbols } = req.body;
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ error: 'Bad Request', message: 'Invalid watchlist name' });
      }
      access.watchlist.name = name.trim();
    }
    if (symbols !== undefined) {
      if (!Array.isArray(symbols)) {
        return res.status(400).json({ error: 'Bad Request', message: 'symbols must be an array' });
      }
      access.watchlist.symbols = normalizeSymbols(symbols);
    }

    await access.watchlist.save();
    await AuditLog.record({
      actorId: req.user.id,
      action: 'watchlist_changed',
      targetType: 'Watchlist',
      targetId: String(access.watchlist._id),
      metadata: { operation: 'update', name: access.watchlist.name },
    });
    return res.status(200).json(access.watchlist);
  } catch (err) {
    return next(err);
  }
}

async function deleteWatchlist(req, res, next) {
  try {
    const access = await assertWatchlistAccess(req.params.id, req.user);
    if (!access.ok) {
      return res.status(access.status).json(access.body);
    }

    await Watchlist.deleteOne({ _id: access.watchlist._id });
    await AuditLog.record({
      actorId: req.user.id,
      action: 'watchlist_changed',
      targetType: 'Watchlist',
      targetId: String(access.watchlist._id),
      metadata: { operation: 'delete' },
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listWatchlists,
  createWatchlist,
  updateWatchlist,
  deleteWatchlist,
};
