const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Order = require('../models/Order');
const Counter = require('../models/Counter');
const Table = require('../models/Table');
const MenuItem = require('../models/MenuItem');
const Payment = require('../models/Payment');
const Alert = require('../models/Alert');
const Settings = require('../models/Settings');
const { authenticate, authorize, getVerifiedStaff } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');
const {
  validateSession,
  checkRadius,
  isGeofenceEnabled,
  getRestaurantCoords,
} = require('../services/securityService');
const { emitNewOrder, emitStatusUpdate } = require('../services/socketGateway');
const { generatePDF } = require('../services/pdfService');

const router = express.Router();
router.param('id', validateObjectIdParam);

// Removed unverified JWT-only helper in favor of getVerifiedStaff (checks active & token_version)

async function nextOrderCode() {
  // Atomically increment the sequence counter without resetting it on concurrent requests
  let counter = await Counter.findOneAndUpdate(
    { _id: 'order_code' },
    { $inc: { seq: 1 } },
    { new: true }
  );
  if (!counter) {
    const existingCount = await Order.countDocuments();
    try {
      await Counter.create({ _id: 'order_code', seq: 100 + existingCount });
    } catch {
      // Another concurrent request initialized the counter first
    }
    counter = await Counter.findOneAndUpdate(
      { _id: 'order_code' },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
  }
  return `ORD-${counter.seq}`;
}

// POST /api/orders (Guest order placement)
router.post('/', async (req, res) => {
  try {
    const { table_id, session_token, items, lat, lon } = req.body;

    const isValid = await validateSession(table_id, session_token);
    if (!isValid) {
      return res.status(403).json({ message: 'Invalid or expired table session token' });
    }

    if (isGeofenceEnabled()) {
      const { maxRadius } = getRestaurantCoords();
      if (!checkRadius(Number(lat), Number(lon), maxRadius)) {
        return res.status(403).json({
          message: `Order blocked: device is outside the ${maxRadius}m restaurant geofence.`,
        });
      }
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Order must contain at least one item' });
    }
    if (items.length > 50) {
      return res.status(400).json({ message: 'Order cannot exceed 50 line items' });
    }

    const enrichedItems = [];
    let totalAmount = 0;

    for (const entry of items) {
      if (!entry || !mongoose.Types.ObjectId.isValid(entry.item_id)) {
        return res.status(400).json({ message: 'Invalid menu item id' });
      }
      const menuItem = await MenuItem.findById(entry.item_id).lean();
      if (!menuItem) {
        return res.status(404).json({ message: `Menu item ${entry.item_id} not found` });
      }
      if (!menuItem.is_available) {
        return res.status(400).json({
          message: `${menuItem.name} is currently out of stock`,
        });
      }

      const qty = Math.min(50, Math.max(1, parseInt(entry.qty, 10) || 1));
      const safeNotes = typeof entry.notes === 'string' ? entry.notes.trim().slice(0, 200) : '';
      const rawVariant = typeof entry.variant === 'string' ? entry.variant.trim().slice(0, 50) : '';
      let unitPrice = menuItem.base_price;
      let variantLabel = 'Standard';

      if (menuItem.variants && menuItem.variants.length > 0 && rawVariant) {
        const matched = menuItem.variants.find((v) => v.label === rawVariant);
        if (matched) {
          unitPrice = matched.price;
          variantLabel = matched.label;
        }
      }

      enrichedItems.push({
        item_id: menuItem._id,
        name: menuItem.name,
        variant: variantLabel,
        qty,
        unit_price: unitPrice,
        notes: safeNotes,
      });
      totalAmount += unitPrice * qty;
    }

    const orderCode = await nextOrderCode();
    const order = await Order.create({
      order_code: orderCode,
      table_id,
      session_token,
      items: enrichedItems,
      status: 'Pending',
      total_amount: totalAmount,
      created_at: new Date(),
    });

    await Table.findByIdAndUpdate(table_id, { status: 'Occupied' });

    const populated = await Order.findById(order._id).populate('table_id', 'table_number').lean();
    emitNewOrder(populated);

    return res.status(201).json({ order: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/orders (Kitchen | Waiter | Admin)
router.get('/', authenticate, authorize('Kitchen', 'Waiter', 'Admin'), async (req, res) => {
  try {
    const { status, active } = req.query;
    const filter = {};
    if (status) {
      const allowedStatuses = ['Pending', 'Preparing', 'Ready', 'Served', 'Paid', 'Cancelled'];
      if (!allowedStatuses.includes(String(status))) {
        return res.status(400).json({ message: 'Invalid status filter' });
      }
      filter.status = String(status);
    } else if (active === 'true') {
      filter.status = { $in: ['Pending', 'Preparing', 'Ready', 'Served'] };
    }

    const orders = await Order.find(filter)
      .populate('table_id', 'table_number status')
      .sort({ created_at: 1 })
      .lean();
    return res.json({ orders });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/orders/:id/status (Kitchen | Waiter | Admin)
router.patch('/:id/status', authenticate, authorize('Kitchen', 'Waiter', 'Admin'), async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Pending', 'Preparing', 'Ready', 'Served', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: status === 'Paid' ? 'Use /api/payments/checkout to mark an order Paid' : 'Invalid order status',
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['Paid', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Cannot modify an order that is already ${order.status}` });
    }

    order.status = status;
    if (status === 'Preparing' && !order.preparing_at) {
      order.preparing_at = new Date();
    }
    if (status === 'Ready' && !order.ready_at) {
      order.ready_at = new Date();
    }
    await order.save();

    const populated = await Order.findById(order._id).populate('table_id', 'table_number').lean();
    if (status === 'Ready') {
      await Alert.create({
        table_id: order.table_id,
        table_number: populated.table_id?.table_number || 0,
        type: 'ready',
        note: `${order.order_code} is ready for pickup`,
        status: 'Open',
      });
    }
    emitStatusUpdate(order.table_id.toString(), {
      orderId: order._id.toString(),
      order_code: order.order_code,
      table_id: order.table_id.toString(),
      table_number: populated.table_id?.table_number,
      status: order.status,
      order: populated,
    });

    return res.json({ order: populated });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/orders/:id/receipt (PDF receipt download — requires staff JWT or matching order session token)
router.get('/:id/receipt', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id).populate('table_id', 'table_number').lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });

    const staff = await getVerifiedStaff(req);
    const isStaff = staff && ['Admin', 'Waiter', 'Kitchen'].includes(staff.role);
    const guestToken = req.query.token;
    const isOrderOwner = Boolean(guestToken && guestToken === order.session_token);

    if (!isStaff && !isOrderOwner) {
      return res.status(403).json({ message: 'Unauthorized receipt access' });
    }

    const [payment, brand] = await Promise.all([
      Payment.findOne({ order_id: order._id }).sort({ paid_at: -1 }).lean(),
      Settings.findOne({ key: 'default' }).lean(),
    ]);
    const pdfBuffer = await generatePDF(order, payment, brand);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="receipt-${order.order_code}.pdf"`);
    return res.send(pdfBuffer);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
