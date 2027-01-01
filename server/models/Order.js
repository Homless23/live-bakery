const mongoose = require('mongoose');

const orderItemSchema = new mongoose.Schema(
  {
    item_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MenuItem',
      required: true,
    },
    name: { type: String, required: true },
    variant: { type: String, default: 'Standard' },
    qty: { type: Number, required: true, min: 1 },
    unit_price: { type: Number, required: true, min: 0 },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema({
  order_code: { type: String, required: true, unique: true },
  table_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: true,
  },
  session_token: { type: String, required: true },
  items: { type: [orderItemSchema], required: true },
  status: {
    type: String,
    enum: ['Pending', 'Preparing', 'Ready', 'Served', 'Paid', 'Cancelled'],
    default: 'Pending',
  },
  total_amount: { type: Number, required: true, min: 0 },
  paid_amount: { type: Number, default: 0, min: 0 },
  created_at: { type: Date, default: Date.now },
  preparing_at: { type: Date },
  ready_at: { type: Date },
});

module.exports = mongoose.model('Order', orderSchema);
