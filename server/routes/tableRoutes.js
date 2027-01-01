const express = require('express');
const jwt = require('jsonwebtoken');
const Table = require('../models/Table');
const { authenticate, authorize, getJwtSecret } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');
const { generateSessionToken } = require('../services/securityService');
const { generateQR } = require('../services/qrService');

const router = express.Router();
router.param('id', validateObjectIdParam);

function isAuthenticatedStaff(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  try {
    const decoded = jwt.verify(authHeader.slice(7), getJwtSecret(), { algorithms: ['HS256'] });
    return ['Admin', 'Waiter', 'Kitchen'].includes(decoded.role);
  } catch {
    return false;
  }
}

// GET /api/tables (public: table number & status only; staff JWT: full QR & session_token)
router.get('/', async (req, res) => {
  try {
    const query = Table.find({}).sort({ table_number: 1 });
    if (!isAuthenticatedStaff(req)) {
      query.select('_id table_number status');
    }
    const tables = await query.lean();
    return res.json({ tables });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/tables (Admin)
router.post('/', authenticate, authorize('Admin'), async (req, res) => {
  try {
    const tableNum = Number(req.body.table_number);
    if (!Number.isInteger(tableNum) || tableNum < 1) {
      return res.status(400).json({ message: 'Valid positive integer table_number is required' });
    }
    const token = generateSessionToken();
    const table = new Table({
      table_number: tableNum,
      session_token: token,
      status: 'Free',
    });
    table.qr_code_url = await generateQR(tableNum, table._id.toString(), token);
    await table.save();
    return res.status(201).json({ table });
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }
});

// POST /api/tables/:id/reset-session (Waiter | Admin)
router.post('/:id/reset-session', authenticate, authorize('Waiter', 'Admin'), async (req, res) => {
  try {
    const table = await Table.findById(req.params.id);
    if (!table) return res.status(404).json({ message: 'Table not found' });

    const newToken = generateSessionToken();
    table.session_token = newToken;
    table.qr_code_url = await generateQR(table.table_number, table._id.toString(), newToken);
    if (req.body.status && ['Free', 'Occupied'].includes(req.body.status)) {
      table.status = req.body.status;
    } else {
      table.status = 'Free';
    }
    await table.save();

    return res.json({ table });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// PATCH /api/tables/:id/status (Waiter | Admin)
router.patch('/:id/status', authenticate, authorize('Waiter', 'Admin'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Free', 'Occupied'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    const table = await Table.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!table) return res.status(404).json({ message: 'Table not found' });
    return res.json({ table });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
