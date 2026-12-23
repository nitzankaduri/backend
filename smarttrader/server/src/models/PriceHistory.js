const mongoose = require('mongoose');

const priceHistorySchema = new mongoose.Schema(
  {
    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    open: {
      type: Number,
      required: true,
      min: 0,
    },
    high: {
      type: Number,
      required: true,
      min: 0,
    },
    low: {
      type: Number,
      required: true,
      min: 0,
    },
    close: {
      type: Number,
      required: true,
      min: 0,
    },
    volume: {
      type: Number,
      required: true,
      min: 0,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'priceHistory',
    timeseries: {
      timeField: 'timestamp',
      metaField: 'symbol',
      granularity: 'hours',
    },
  }
);

module.exports = mongoose.model('PriceHistory', priceHistorySchema);
