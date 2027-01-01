const express = require('express');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const Order = require('../models/Order');
const Table = require('../models/Table');
const Payment = require('../models/Payment');
const Alert = require('../models/Alert');
const { authenticate, authorize, getJwtSecret } = require('../middleware/auth');
const { validateObjectIdParam } = require('../middleware/security');
const { validateSession, generateSessionToken } = require('../services/securityService');
const { generateQR } = require('../services/qrService');
const { emitStatusUpdate, emitBillRequest } = require('../services/socketGateway');

const router = express.Router();
router.param('id', validateObjectIdParam);

function tryDecodeStaff(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    return jwt.verify(authHeader.slice(7), getJwtSecret(), { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

async function finalizePaidOrder(order, tableId) {
  order.status = 'Paid';
  await order.save();
  await Payment.deleteMany({ order_id: order._id, status: 'Pending' });

  const table = await Table.findById(tableId);
  if (table) {
    // rotate token after payment so old qr photo stops working
    const newToken = generateSessionToken();
    table.session_token = newToken;
    table.qr_code_url = await generateQR(table.table_number, table._id.toString(), newToken);
    table.status = 'Free';
    await table.save();
  }

  emitStatusUpdate(tableId.toString(), {
    orderId: order._id.toString(),
    order_code: order.order_code,
    table_id: tableId.toString(),
    table_number: table?.table_number,
    status: 'Paid',
    order,
  });

  return table;
}

// POST /api/payments/checkout
router.post('/checkout', async (req, res) => {
  try {
    const { order_id, method, session_token, transaction_ref, confirm_cash, split_amount } =
      req.body;
    if (!['eSewa', 'Khalti', 'Cash'].includes(method)) {
      return res.status(400).json({ message: 'Invalid payment method' });
    }

    const order = await Order.findById(order_id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['Paid', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }

    const remaining = Math.max(
      0,
      Math.round((order.total_amount - (order.paid_amount || 0)) * 100) / 100
    );
    if (remaining <= 0) {
      return res.status(400).json({ message: 'Order balance is already zero' });
    }

    let chargeAmount = remaining;
    if (split_amount !== undefined && split_amount !== null && split_amount !== '') {
      const parsedSplit = Math.round(Number(split_amount) * 100) / 100;
      if (!Number.isFinite(parsedSplit) || parsedSplit < 1 || parsedSplit > remaining) {
        return res.status(400).json({
          message: `Split amount must be between 1 and remaining balance (${remaining})`,
        });
      }
      chargeAmount = parsedSplit;
    }

    const staffUser = tryDecodeStaff(req);
    const isStaff = staffUser && ['Waiter', 'Admin'].includes(staffUser.role);
    const isGuestValid = await validateSession(order.table_id.toString(), session_token);

    if (!isStaff && !isGuestValid) {
      return res.status(403).json({ message: 'Unauthorized payment session' });
    }

    const isDigital = method === 'eSewa' || method === 'Khalti';
    const isSandboxAllowed =
      process.env.NODE_ENV !== 'production' || process.env.PAYMENT_SANDBOX === 'true';

    let digitalVerified = false;
    if (isDigital) {
      if (transaction_ref) {
        const used = await Payment.findOne({
          transaction_ref: String(transaction_ref),
          status: 'Verified',
        }).lean();
        if (used) {
          return res.status(409).json({ message: 'Transaction reference already used' });
        }
      }
      if (method === 'Khalti' && process.env.KHALTI_SECRET_KEY && transaction_ref) {
        const lookup = await fetch('https://a.khalti.com/api/v2/epayment/lookup/', {
          method: 'POST',
          headers: {
            Authorization: `Key ${process.env.KHALTI_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ pidx: transaction_ref }),
        });
        const lookupData = await lookup.json();
        const expectedPaisa = Math.round(chargeAmount * 100);
        if (
          !lookup.ok ||
          lookupData.status !== 'Completed' ||
          Number(lookupData.total_amount) < expectedPaisa
        ) {
          return res.status(402).json({ message: 'Khalti payment verification failed' });
        }
        digitalVerified = true;
      } else if (method === 'eSewa' && process.env.ESEWA_VERIFY_URL && transaction_ref) {
        const productCode = process.env.ESEWA_MERCHANT_CODE || 'EPAYTEST';
        const url = new URL(process.env.ESEWA_VERIFY_URL);
        url.searchParams.set('product_code', productCode);
        url.searchParams.set('total_amount', String(chargeAmount));
        url.searchParams.set('transaction_uuid', String(transaction_ref));
        const verifyResp = await fetch(url.toString());
        const verifyData = await verifyResp.json();
        if (
          !verifyResp.ok ||
          verifyData.status !== 'COMPLETE' ||
          Number(verifyData.total_amount) < chargeAmount
        ) {
          return res.status(402).json({ message: 'eSewa payment verification failed' });
        }
        digitalVerified = true;
      } else if (isStaff || isSandboxAllowed) {
        digitalVerified = true;
      } else {
        return res.status(402).json({
          message: 'Digital payment verification required in production mode',
        });
      }
    }

    const canConfirmCash = isStaff && Boolean(confirm_cash);
    const shouldVerifyNow = digitalVerified || isStaff || canConfirmCash;

    if (!shouldVerifyNow) {
      const existingPending = await Payment.findOne({
        order_id: order._id,
        method: 'Cash',
        status: 'Pending',
        amount: chargeAmount,
      });
      if (existingPending) {
        return res.status(200).json({
          payment: existingPending,
          order,
          table: null,
        });
      }
    }

    const ref =
      transaction_ref ||
      `${method.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

    let payment = null;
    if (shouldVerifyNow && method === 'Cash') {
      payment = await Payment.findOne({
        order_id: order._id,
        method: 'Cash',
        status: 'Pending',
      });
    }
    if (payment) {
      payment.amount = chargeAmount;
      payment.status = 'Verified';
      payment.transaction_ref = ref;
      payment.paid_at = new Date();
      await payment.save();
    } else {
      payment = await Payment.create({
        order_id: order._id,
        table_id: order.table_id,
        method,
        amount: chargeAmount,
        status: shouldVerifyNow ? 'Verified' : 'Pending',
        transaction_ref: ref,
        paid_at: new Date(),
      });
    }

    let updatedTable = null;
    if (shouldVerifyNow) {
      order.paid_amount = Math.round(((order.paid_amount || 0) + chargeAmount) * 100) / 100;
      if (order.paid_amount >= order.total_amount) {
        updatedTable = await finalizePaidOrder(order, order.table_id);
      } else {
        await order.save();
        emitStatusUpdate(order.table_id.toString(), {
          orderId: order._id.toString(),
          order_code: order.order_code,
          table_id: order.table_id.toString(),
          status: order.status,
          order,
        });
      }
    } else {
      const table = await Table.findById(order.table_id).lean();
      const alertDoc = await Alert.create({
        table_id: order.table_id,
        table_number: table?.table_number || 0,
        type: 'bill',
        note: `Cash bill NPR ${chargeAmount} (${order.order_code})`,
        status: 'Open',
      });
      emitBillRequest({
        id: alertDoc._id.toString(),
        _id: alertDoc._id.toString(),
        table_id: order.table_id.toString(),
        table_number: table?.table_number,
        order_id: order._id.toString(),
        order_code: order.order_code,
        amount: chargeAmount,
        method: 'Cash',
        type: 'bill',
        timestamp: alertDoc.created_at.toISOString(),
      });
    }

    return res.status(201).json({
      payment,
      order,
      table: updatedTable,
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/:id/confirm (Waiter | Admin)
router.post('/:id/confirm', authenticate, authorize('Waiter', 'Admin'), async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return res.status(404).json({ message: 'Payment not found' });
    if (payment.status === 'Verified') {
      return res.status(400).json({ message: 'Payment is already verified' });
    }

    const order = await Order.findById(payment.order_id);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['Paid', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }

    payment.status = 'Verified';
    payment.paid_at = new Date();
    await payment.save();

    order.paid_amount = Math.round(((order.paid_amount || 0) + payment.amount) * 100) / 100;
    let updatedTable = null;
    if (order.paid_amount >= order.total_amount) {
      updatedTable = await finalizePaidOrder(order, order.table_id);
    } else {
      await order.save();
      emitStatusUpdate(order.table_id.toString(), {
        orderId: order._id.toString(),
        order_code: order.order_code,
        table_id: order.table_id.toString(),
        status: order.status,
        order,
      });
    }

    return res.json({ payment, order, table: updatedTable });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/esewa/initiate — generates signed eSewa v2 payload
router.post('/esewa/initiate', async (req, res) => {
  try {
    const { order_id, session_token } = req.body;
    const order = await Order.findById(order_id).lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['Paid', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }

    const staffUser = tryDecodeStaff(req);
    const isStaff = staffUser && ['Waiter', 'Admin'].includes(staffUser.role);
    const isGuestValid = await validateSession(order.table_id.toString(), session_token);
    if (!isStaff && !isGuestValid) {
      return res.status(403).json({ message: 'Unauthorized payment session' });
    }

    const productCode = process.env.ESEWA_MERCHANT_CODE || 'EPAYTEST';
    const secret = process.env.ESEWA_SECRET_KEY || '8gBm/:&EnhH.1/q';
    const transactionUuid = `${order.order_code}-${Date.now()}`;
    const totalAmount = String(order.total_amount);
    const message = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(message)
      .digest('base64');

    return res.json({
      gatewayUrl: 'https://rc-epay.esewa.com.np/api/epay/main/v2/form',
      payload: {
        amount: totalAmount,
        tax_amount: '0',
        total_amount: totalAmount,
        transaction_uuid: transactionUuid,
        product_code: productCode,
        product_service_charge: '0',
        product_delivery_charge: '0',
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

// POST /api/payments/khalti/initiate — prepares Khalti ePayment or sandbox fallback
router.post('/khalti/initiate', async (req, res) => {
  try {
    const { order_id, return_url, session_token } = req.body;
    const order = await Order.findById(order_id).lean();
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (['Paid', 'Cancelled'].includes(order.status)) {
      return res.status(400).json({ message: `Order is already ${order.status}` });
    }

    const staffUser = tryDecodeStaff(req);
    const isStaff = staffUser && ['Waiter', 'Admin'].includes(staffUser.role);
    const isGuestValid = await validateSession(order.table_id.toString(), session_token);
    if (!isStaff && !isGuestValid) {
      return res.status(403).json({ message: 'Unauthorized payment session' });
    }

    const khaltiKey = process.env.KHALTI_SECRET_KEY;
    if (!khaltiKey) {
      return res.json({
        sandboxFallback: true,
        pidx: `KHALTI-SIM-${Date.now().toString(36).toUpperCase()}`,
        amountPaisa: order.total_amount * 100,
      });
    }

    const defaultClientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const safeReturnUrl =
      typeof return_url === 'string' &&
      (return_url.startsWith(defaultClientUrl) || /^https?:\/\/localhost(:\d+)?\//i.test(return_url))
        ? return_url
        : defaultClientUrl;

    const resp = await fetch('https://a.khalti.com/api/v2/epayment/initiate/', {
      method: 'POST',
      headers: {
        Authorization: `Key ${khaltiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        return_url: safeReturnUrl,
        website_url: defaultClientUrl,
        amount: order.total_amount * 100,
        purchase_order_id: order.order_code,
        purchase_order_name: `SmartQR Order ${order.order_code}`,
      }),
    });
    const data = await resp.json();
    return res.status(resp.ok ? 200 : 400).json(data);
  } catch (err) {
    return res.status(500).json({ message: err.message });
  }
});

module.exports = router;
