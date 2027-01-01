const express = require('express');
const Table = require('../models/Table');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const Alert = require('../models/Alert');
const {
  validateSession,
  checkRadius,
  isGeofenceEnabled,
  getRestaurantCoords,
} = require('../services/securityService');
const { getCoOccurringItems } = require('../services/recommenderService');
const { emitWaiterCall, emitBillRequest } = require('../services/socketGateway');

const router = express.Router();

// GET /api/guest/session/:tableId?token=...&lat=...&lon=...
router.get('/session/:tableId', async (req, res) => {
  try {
    const { tableId } = req.params;
    const { token, lat, lon } = req.query;

    const isValid = await validateSession(tableId, token);
    if (!isValid) {
      return res.status(403).json({
        valid: false,
        message: 'Session expired or invalid QR token. Please ask a waiter to activate your table.',
      });
    }

    if (isGeofenceEnabled()) {
      const parsedLat = parseFloat(lat);
      const parsedLon = parseFloat(lon);
      const { maxRadius } = getRestaurantCoords();
      if (!checkRadius(parsedLat, parsedLon, maxRadius)) {
        return res.status(403).json({
          valid: false,
          geofenceBlocked: true,
          message: `You appear to be outside the restaurant (${maxRadius}m radius). Please order from inside the restaurant.`,
        });
      }
    }

    const table = await Table.findById(tableId).lean();
    const menu = await MenuItem.find({}).sort({ category: 1, name: 1 }).lean();
    const activeOrders = await Order.find({
      table_id: tableId,
      session_token: token,
      status: { $ne: 'Cancelled' },
    })
      .sort({ created_at: -1 })
      .lean();

    return res.json({
      valid: true,
      table,
      menu,
      activeOrders,
      geofenceEnabled: isGeofenceEnabled(),
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/guest/recommendations
router.post('/recommendations', async (req, res) => {
  try {
    const { cartIds = [], k = 3 } = req.body;
    const recommendations = await getCoOccurringItems(cartIds, k);
    return res.json({ recommendations });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/guest/call-waiter
router.post('/call-waiter', async (req, res) => {
  try {
    const { tableId, sessionToken, type = 'waiter', note = '', lat, lon } = req.body;
    const isValid = await validateSession(tableId, sessionToken);
    if (!isValid) {
      return res.status(403).json({ message: 'Invalid or expired table session' });
    }
    if (isGeofenceEnabled()) {
      const { maxRadius } = getRestaurantCoords();
      if (!checkRadius(Number(lat), Number(lon), maxRadius)) {
        return res.status(403).json({ message: 'Request blocked: outside restaurant geofence' });
      }
    }

    const safeNote = typeof note === 'string' ? note.trim().slice(0, 160) : '';
    const table = await Table.findById(tableId).lean();
    const alertDoc = await Alert.create({
      table_id: tableId,
      table_number: table?.table_number || 0,
      type: type === 'bill' ? 'bill' : 'waiter',
      note: safeNote,
      status: 'Open',
    });

    const payload = {
      id: alertDoc._id.toString(),
      _id: alertDoc._id.toString(),
      table_id: tableId,
      table_number: table?.table_number,
      type: alertDoc.type,
      note: safeNote,
      timestamp: alertDoc.created_at.toISOString(),
    };

    if (type === 'bill') {
      emitBillRequest(payload);
    } else {
      emitWaiterCall(payload);
    }

    return res.json({ ok: true, payload });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
