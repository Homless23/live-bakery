const express = require('express');
const Alert = require('../models/Alert');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');

const router = express.Router();
router.param('id', validateObjectIdParam);

// GET /api/alerts (Waiter | Admin)
router.get('/', authenticate, authorize('Waiter', 'Admin'), async (req, res) => {
  try {
    const alerts = await Alert.find({ status: 'Open' })
      .sort({ created_at: -1 })
      .limit(50)
      .lean();
    return res.json({ alerts });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/alerts/:id/ack (Waiter | Admin)
router.patch('/:id/ack', authenticate, authorize('Waiter', 'Admin'), async (req, res) => {
  try {
    const alert = await Alert.findByIdAndUpdate(
      req.params.id,
      { status: 'Acknowledged' },
      { new: true }
    );
    if (!alert) return res.status(404).json({ message: 'Alert not found' });
    return res.json({ alert });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
