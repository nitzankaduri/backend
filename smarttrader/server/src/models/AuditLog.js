const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['register', 'login', 'order_executed', 'watchlist_changed', '2fa_enabled'],
      required: true,
    },
    targetType: {
      type: String,
      required: true,
      trim: true,
    },
    targetId: {
      type: String,
      required: true,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

auditLogSchema.statics.record = async function record(entry) {
  if (mongoose.connection.readyState !== 1) {
    return null;
  }
  return this.create(entry);
};

module.exports = mongoose.model('AuditLog', auditLogSchema);
