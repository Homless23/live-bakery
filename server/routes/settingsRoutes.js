const express = require('express');
const Settings = require('../models/Settings');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/settings (public — used by Guest Menu, Landing, Navbar, Receipts)
router.get('/', async (req, res) => {
  try {
    let settings = await Settings.findOne({ key: 'default' }).lean();
    if (!settings) {
      settings = await Settings.create({ key: 'default' });
    }
    return res.json({ settings });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PUT /api/settings (Admin/Manager only)
router.put('/', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const allowed = [
      'cafe_name',
      'tagline',
      'address',
      'phone',
      'pan_vat',
      'currency',
      'primary_color',
      'accent_color',
    ];
    const updates = {};
    for (const field of allowed) {
      if (typeof req.body[field] === 'string') {
        const val = req.body[field].trim().slice(0, 160);
        if ((field === 'primary_color' || field === 'accent_color') && !/^#[0-9a-fA-F]{6}$/.test(val)) {
          return res.status(400).json({ message: `${field} must be a valid #RRGGBB hex color` });
        }
        updates[field] = val;
      }
    }

    const settings = await Settings.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    ).lean();

    return res.json({ settings });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

module.exports = router;
