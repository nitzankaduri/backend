const { Server } = require('socket.io');
const mongoose = require('mongoose');
const Watchlist = require('../models/Watchlist');
const Position = require('../models/Position');
const PriceHistory = require('../models/PriceHistory');

const DEFAULT_SYMBOLS = ['AAPL', 'MSFT'];

async function collectTrackedSymbols() {
  if (mongoose.connection.readyState !== 1) {
    return DEFAULT_SYMBOLS;
  }

  const [watchlists, positions] = await Promise.all([
    Watchlist.find({}, { 'symbols.symbol': 1 }),
    Position.find({}, { symbol: 1 }),
  ]);

  const set = new Set();
  for (const wl of watchlists) {
    for (const item of wl.symbols || []) {
      if (item.symbol) set.add(item.symbol.toUpperCase());
    }
  }
  for (const pos of positions) {
    if (pos.symbol) set.add(pos.symbol.toUpperCase());
  }

  return set.size > 0 ? Array.from(set) : DEFAULT_SYMBOLS;
}

function initPriceSocket(httpServer, { intervalMs = 5000 } = {}) {
  const io = new Server(httpServer, { cors: { origin: '*' } });
  const latestPrices = new Map();

  async function emitPriceTick() {
    const symbols = await collectTrackedSymbols();
    const now = new Date();

    for (const symbol of symbols) {
      const prev = latestPrices.get(symbol)?.price ?? 150;
      const deltaPct = (Math.random() - 0.5) * 0.04;
      const close = Number(Math.max(1, prev * (1 + deltaPct)).toFixed(2));
      const open = prev;
      const high = Number(Math.max(open, close, close * 1.005).toFixed(2));
      const low = Number(Math.min(open, close, close * 0.995).toFixed(2));
      const volume = Math.floor(1000 + Math.random() * 9000);

      latestPrices.set(symbol, { price: close, prevPrice: open, timestamp: now });

      const payload = { symbol, open, high, low, close, volume, timestamp: now };
      io.emit('price:update', payload);

      if (mongoose.connection.readyState === 1) {
        await PriceHistory.create(payload).catch(() => {});
      }
    }
  }

  const timer = setInterval(() => {
    emitPriceTick().catch(() => {});
  }, intervalMs);

  return {
    io,
    emitPriceTick,
    getLatestPrices: () => Object.fromEntries(latestPrices.entries()),
    stop: () => clearInterval(timer),
  };
}

module.exports = {
  collectTrackedSymbols,
  initPriceSocket,
};
