const mongoose = require('mongoose');

const watchedSymbolSchema = new mongoose.Schema(
  {
    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    targetHigh: {
      type: Number,
      default: null,
      min: 0,
    },
    targetLow: {
      type: Number,
      default: null,
      min: 0,
    },
    abnormalMovePct: {
      type: Number,
      default: null,
      min: 0,
    },
    triggeredAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'triggered', 'paused'],
      default: 'active',
    },
  },
  { _id: false }
);

const watchlistSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    symbols: {
      type: [watchedSymbolSchema],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Watchlist', watchlistSchema);
