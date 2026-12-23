const Watchlist = require('../models/Watchlist');

async function checkPriceAlerts(latestPrices = {}) {
  const watchlists = await Watchlist.find({});
  const triggered = [];

  for (const watchlist of watchlists) {
    let changed = false;

    for (const item of watchlist.symbols) {
      if (item.triggeredAt) continue;

      const currentPrice = latestPrices[item.symbol];
      if (typeof currentPrice !== 'number') continue;

      const hitHigh = item.targetHigh !== null && currentPrice >= item.targetHigh;
      const hitLow = item.targetLow !== null && currentPrice <= item.targetLow;

      if (hitHigh || hitLow) {
        item.triggeredAt = new Date();
        changed = true;
        triggered.push({
          watchlistId: watchlist._id,
          userId: watchlist.userId,
          symbol: item.symbol,
          price: currentPrice,
          direction: hitHigh ? 'high' : 'low',
          triggeredAt: item.triggeredAt,
        });
      }
    }

    if (changed) {
      await watchlist.save();
    }
  }

  return triggered;
}

module.exports = {
  checkPriceAlerts,
};
