const express = require('express');
const bcrypt = require('bcryptjs');
const Order = require('../models/Order');
const Table = require('../models/Table');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { authenticate, authorize } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');
const {
  isGeofenceEnabled,
  setGeofenceEnabled,
  getRestaurantCoords,
} = require('../services/securityService');

const router = express.Router();
router.param('id', validateObjectIdParam);

router.use(authenticate, authorize('Admin'));

// GET /api/admin/analytics
router.get('/analytics', async (req, res) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [paidOrders, activeOrdersCount, occupiedTablesCount, totalTablesCount] = await Promise.all([
      Order.find({ status: 'Paid' }).lean(),
      Order.countDocuments({ status: { $in: ['Pending', 'Preparing', 'Ready', 'Served'] } }),
      Table.countDocuments({ status: 'Occupied' }),
      Table.countDocuments(),
    ]);

    const todayRevenue = paidOrders
      .filter((o) => new Date(o.created_at) >= startOfToday)
      .reduce((sum, o) => sum + (o.total_amount || 0), 0);

    const totalRevenue = paidOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0);

    // Average prep time in minutes for orders with preparing_at & ready_at
    const prepDurations = paidOrders
      .filter((o) => o.preparing_at && o.ready_at)
      .map((o) => (new Date(o.ready_at) - new Date(o.preparing_at)) / 60000);
    const avgPrepMinutes =
      prepDurations.length > 0
        ? Math.round((prepDurations.reduce((a, b) => a + b, 0) / prepDurations.length) * 10) / 10
        : 0;

    // Daily revenue (last 7 days in local server timezone)
    const toLocalDateKey = (date) => {
      const y = date.getFullYear();
      const m = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    };

    const dailyMap = new Map();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = toLocalDateKey(d);
      dailyMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-US', { weekday: 'short' }),
        revenue: 0,
        orders: 0,
      });
    }
    for (const o of paidOrders) {
      const key = toLocalDateKey(new Date(o.created_at));
      if (dailyMap.has(key)) {
        const entry = dailyMap.get(key);
        entry.revenue += o.total_amount || 0;
        entry.orders += 1;
      }
    }

    // Top selling dishes
    const itemStats = new Map();
    for (const o of paidOrders) {
      for (const item of o.items || []) {
        const prev = itemStats.get(item.name) || { name: item.name, qty: 0, revenue: 0 };
        prev.qty += item.qty;
        prev.revenue += item.qty * item.unit_price;
        itemStats.set(item.name, prev);
      }
    }
    const topItems = Array.from(itemStats.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 6);

    return res.json({
      kpis: {
        todayRevenue,
        totalRevenue,
        activeOrders: activeOrdersCount,
        occupiedTables: occupiedTablesCount,
        totalTables: totalTablesCount,
        avgPrepMinutes,
      },
      dailyRevenue: Array.from(dailyMap.values()),
      topItems,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/export-csv
router.get('/export-csv', async (req, res) => {
  try {
    const orders = await Order.find({ status: 'Paid' })
      .populate('table_id', 'table_number')
      .sort({ created_at: -1 })
      .lean();

    const csvSafe = (val) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    };

    const header = 'Order Code,Table,Date,Items,Total\n';
    const rows = orders.map((o) => {
      const tableNum = o.table_id?.table_number || '-';
      const dateStr = new Date(o.created_at).toISOString().slice(0, 19).replace('T', ' ');
      const itemsStr = csvSafe(
        (o.items || []).map((i) => `${i.qty}x ${i.name}`).join(' | ')
      );
      return `"${csvSafe(o.order_code)}","Table ${tableNum}","${dateStr}","${itemsStr}",${o.total_amount}`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="sales-report.csv"');
    return res.send(header + rows.join('\n'));
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/geofence
router.get('/geofence', (req, res) => {
  return res.json({
    enabled: isGeofenceEnabled(),
    ...getRestaurantCoords(),
  });
});

// POST /api/admin/geofence
router.post('/geofence', async (req, res) => {
  const { enabled } = req.body;
  const updated = setGeofenceEnabled(enabled);
  await AuditLog.create({
    actor_id: req.user.id,
    actor_email: req.user.email,
    actor_role: req.user.role,
    action: 'GEOFENCE_TOGGLED',
    target: 'geofence',
    details: `Geofence ${updated ? 'enabled' : 'disabled'}`,
  }).catch(() => {});
  return res.json({
    enabled: updated,
    ...getRestaurantCoords(),
  });
});

// GET /api/admin/audit-logs
router.get('/audit-logs', async (req, res) => {
  try {
    const logs = await AuditLog.find({}).sort({ created_at: -1 }).limit(100).lean();
    return res.json({ logs });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// GET /api/admin/staff
router.get('/staff', async (req, res) => {
  try {
    const staff = await User.find({}).select('-password_hash').sort({ role: 1, name: 1 }).lean();
    return res.json({ staff });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/admin/staff
router.post('/staff', async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' ||
      password.length < 6 ||
      password.length > 128 ||
      !['Admin', 'Kitchen', 'Waiter'].includes(role)
    ) {
      return res.status(400).json({
        message: 'Valid name, email, password (6-128 chars), and role are required',
      });
    }
    const password_hash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password_hash, role, active: true });
    await AuditLog.create({
      actor_id: req.user.id,
      actor_email: req.user.email,
      actor_role: req.user.role,
      action: 'STAFF_CREATED',
      target: user.email,
      details: `Role: ${user.role}`,
    }).catch(() => {});
    const safeUser = user.toObject();
    delete safeUser.password_hash;
    return res.status(201).json({ user: safeUser });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ message: 'A staff account with that email already exists' });
    }
    return res.status(400).json({ message: err.message });
  }
});

// PATCH /api/admin/staff/:id
router.patch('/staff/:id', async (req, res) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot disable your own account' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Staff member not found' });
    if (typeof req.body.active === 'boolean') {
      user.active = req.body.active;
    } else {
      user.active = !user.active;
    }
    if (!user.active) {
      user.token_version = (user.token_version || 0) + 1;
    }
    await user.save();
    await AuditLog.create({
      actor_id: req.user.id,
      actor_email: req.user.email,
      actor_role: req.user.role,
      action: 'STAFF_STATUS_CHANGED',
      target: user.email,
      details: `Active: ${user.active}`,
    }).catch(() => {});
    const safeUser = user.toObject();
    delete safeUser.password_hash;
    return res.json({ user: safeUser });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/admin/staff/:id/password
router.patch('/staff/:id/password', async (req, res) => {
  try {
    const { password } = req.body;
    if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
      return res.status(400).json({ message: 'Password must be between 6 and 128 characters' });
    }
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'Staff member not found' });

    user.password_hash = await bcrypt.hash(password, 10);
    user.token_version = (user.token_version || 0) + 1;
    await user.save();
    await AuditLog.create({
      actor_id: req.user.id,
      actor_email: req.user.email,
      actor_role: req.user.role,
      action: 'STAFF_PASSWORD_RESET',
      target: user.email,
      details: 'Password reset by Admin',
    }).catch(() => {});
    return res.json({ ok: true, message: `Password updated for ${user.name}` });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
