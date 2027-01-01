const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  table_id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Table',
    required: true,
  },
  table_number: { type: Number, required: true },
  type: {
    type: String,
    enum: ['waiter', 'bill', 'ready'],
    default: 'waiter',
  },
  note: { type: String, default: '' },
  status: {
    type: String,
    enum: ['Open', 'Acknowledged'],
    default: 'Open',
  },
  created_at: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Alert', alertSchema);
