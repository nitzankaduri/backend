const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    portfolioId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Portfolio',
      required: true,
      index: true,
    },
    symbol: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    side: {
      type: String,
      enum: ['buy', 'sell'],
      required: true,
    },
    type: {
      type: String,
      enum: ['market', 'limit', 'stop'],
      default: 'market',
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    fee: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['filled', 'pending', 'cancelled'],
      default: 'filled',
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
  },
  { timestamps: true }
);

orderSchema.index({ portfolioId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('Order', orderSchema);
