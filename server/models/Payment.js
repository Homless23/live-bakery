const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  order_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true,
  },
  table_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: true,
  },
  method: {
    type: String,
    enum: ['eSewa', 'Khalti', 'Cash'],
    required: true,
  },
  amount: { type: Number, required: true, min: 0 },
  status: {
    type: String,
    enum: ['Pending', 'Verified'],
    default: 'Pending',
  },
  transaction_ref: { type: String, default: '' },
  paid_at: { type: Date, default: Date.now },
});

paymentSchema.index(
  { transaction_ref: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: 'Verified',
      transaction_ref: { $type: 'string', $gt: '' },
    },
  }
);

module.exports = mongoose.model('Payment', paymentSchema);
