const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema(
  {
    table_number: { type: Number, required: true, unique: true, min: 1 },
    qr_code_url: { type: String, default: '' },
    session_token: { type: String, required: true },
    status: {
      type: String,
      enum: ['Free', 'Occupied'],
      default: 'Free',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Table', tableSchema);
