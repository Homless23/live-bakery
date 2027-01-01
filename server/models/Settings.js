const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    cafe_name: { type: String, default: 'Harman Live Bakery', trim: true },
    tagline: { type: String, default: 'Live Cakes, Fresh Breads & Café • Bhaktapur', trim: true },
    address: { type: String, default: 'Kaushaltar–Balkot Road, Bhaktapur', trim: true },
    phone: { type: String, default: '+977 985-1060246', trim: true },
    pan_vat: { type: String, default: 'PAN 601234567', trim: true },
    currency: { type: String, default: 'NPR', trim: true },
    primary_color: { type: String, default: '#1B365D' },
    accent_color: { type: String, default: '#2C5E7A' },
    geofence_enabled: { type: Boolean, default: process.env.GEOFENCE_ENABLED === 'true' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Settings', settingsSchema);
