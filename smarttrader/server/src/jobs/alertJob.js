const cron = require('node-cron');
const Watchlist = require('../models/Watchlist');

async function checkPriceAlerts(latestPrices = {}, io = null) {
  const watchlists = await Watchlist.find({});
  const triggered = [];

  for (const watchlist of watchlists) {
    let changed = false;

    for (const item of watchlist.symbols) {
      if (item.status && item.status !== 'active') continue;
      if (item.triggeredAt) continue;

      const entry = latestPrices[item.symbol];
      const currentPrice = typeof entry === 'number' ? entry : entry?.price;
      const prevPrice = typeof entry === 'object' && entry !== null ? entry.prevPrice : null;

      if (typeof currentPrice !== 'number') continue;

      const hitHigh = item.targetHigh !== null && item.targetHigh !== undefined && currentPrice >= item.targetHigh;
      const hitLow = item.targetLow !== null && item.targetLow !== undefined && currentPrice <= item.targetLow;
      const movePct =
        prevPrice && prevPrice > 0 ? Math.abs(((currentPrice - prevPrice) / prevPrice) * 100) : 0;
      const hitAbnormal =
        item.abnormalMovePct !== null &&
        item.abnormalMovePct !== undefined &&
        movePct >= item.abnormalMovePct;

      if (hitHigh || hitLow || hitAbnormal) {
        item.triggeredAt = new Date();
        item.status = 'triggered';
        changed = true;

        const reason = hitHigh ? 'targetHigh' : hitLow ? 'targetLow' : 'abnormalMovePct';
        const alert = {
          watchlistId: watchlist._id,
          userId: watchlist.userId,
          symbol: item.symbol,
          price: currentPrice,
          reason,
          triggeredAt: item.triggeredAt,
        };
        triggered.push(alert);

        if (io && typeof io.emit === 'function') {
          io.emit('alert:triggered', alert);
        }
      }
    }

    if (changed) {
      await watchlist.save();
    }
  }

  return triggered;
}

function startAlertJob({ getLatestPrices, io, schedule = process.env.ALERT_CRON || '* * * * *' }) {
  return cron.schedule(schedule, () => {
    const prices = typeof getLatestPrices === 'function' ? getLatestPrices() : {};
    checkPriceAlerts(prices, io).catch((err) => {
      console.error('Alert job error:', err.message);
    });
  });
}

module.exports = {
  checkPriceAlerts,
  startAlertJob,
};
