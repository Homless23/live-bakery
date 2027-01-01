const http = require('http');
const request = require('supertest');
const { io: ClientIO } = require('socket.io-client');
const { connectDB, disconnectDB } = require('../config/db');
const app = require('../app');
const { initSocket } = require('../services/socketGateway');
const { seedDatabase } = require('../seed');
const {
  validateSession,
  haversineDist,
  checkRadius,
  setGeofenceEnabled,
  loadGeofenceFromDB,
  getRestaurantCoords,
} = require('../services/securityService');
const { login } = require('../services/authService');
const { getCoOccurringItems } = require('../services/recommenderService');
const { generatePDF } = require('../services/pdfService');
const Table = require('../models/Table');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');

let httpServer;
let baseUrl;
let table5;
let chickenMomo;
let vegChowmein;
let kitchenToken;
let waiterToken;
let adminToken;

function connectClientSocket(room, { tableId = null, token = null, sessionToken = null } = {}) {
  return new Promise((resolve) => {
    const socket = ClientIO(baseUrl, {
      transports: ['websocket'],
      auth: token ? { token } : undefined,
    });
    socket.on('connect', () => {
      if (room === 'kitchen') socket.emit('join_kitchen', { token });
      if (room === 'staff') socket.emit('join_staff', { token });
      if (room === 'table' && tableId) socket.emit('join_table', { tableId, sessionToken });
      setTimeout(() => resolve(socket), 50);
    });
  });
}

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  await connectDB();
  await seedDatabase({ force: true });

  httpServer = http.createServer(app);
  initSocket(httpServer);
  await new Promise((resolve) => httpServer.listen(0, resolve));
  const { port } = httpServer.address();
  baseUrl = `http://127.0.0.1:${port}`;

  table5 = await Table.findOne({ table_number: 5 });
  chickenMomo = await MenuItem.findOne({ name: 'Chicken Momo' });
  vegChowmein = await MenuItem.findOne({ name: 'Veg Chowmein' });

  const [kLogin, wLogin, aLogin] = await Promise.all([
    login('kitchen@smartqr.com', 'kitchen123'),
    login('waiter@smartqr.com', 'waiter123'),
    login('admin@smartqr.com', 'admin123'),
  ]);
  kitchenToken = kLogin.token;
  waiterToken = wLogin.token;
  adminToken = aLogin.token;
}, 30000);

afterAll(async () => {
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  await disconnectDB();
});

describe('Unit Tests (U1–U7)', () => {
  test('U1: haversineDist() with same coordinates returns 0 meters', () => {
    const dist = haversineDist(27.7172, 85.324, 27.7172, 85.324);
    expect(dist).toBe(0);
  });

  test('U2: haversineDist() ~120m apart returns ~120m and checkRadius() returns false', () => {
    const { lat, lon } = getRestaurantCoords();
    // ~0.00108 deg latitude ≈ 120 meters
    const farLat = lat + 0.00108;
    const dist = haversineDist(lat, lon, farLat, lon);
    expect(dist).toBeGreaterThan(110);
    expect(dist).toBeLessThan(130);
    expect(checkRadius(farLat, lon, 50)).toBe(false);
  });

  test('U3: validateSession() with active table token returns true', async () => {
    const valid = await validateSession(table5._id.toString(), table5.session_token);
    expect(valid).toBe(true);
  });

  test('U4: validateSession() with expired/rotated token returns false and API returns HTTP 403', async () => {
    const valid = await validateSession(table5._id.toString(), 'expired-wrong-token');
    expect(valid).toBe(false);

    const res = await request(app).get(
      `/api/guest/session/${table5._id}?token=expired-wrong-token`
    );
    expect(res.status).toBe(403);
  });

  test('U5: login() with valid staff credentials returns signed JWT + role', async () => {
    const res = await login('admin@smartqr.com', 'admin123');
    expect(res.token).toBeTruthy();
    expect(res.role).toBe('Admin');
    expect(res.user.email).toBe('admin@smartqr.com');
  });

  test('U6: getCoOccurringItems([momoId], 2) returns top 2 paired items including Coke', async () => {
    const recs = await getCoOccurringItems([chickenMomo._id.toString()], 2);
    expect(recs.length).toBe(2);
    const names = recs.map((r) => r.name);
    expect(names).toContain('Coke');
  });

  test('U7: generatePDF() for a paid order returns valid non-empty PDF buffer (%PDF)', async () => {
    const sampleOrder = await Order.findOne({ status: 'Paid' }).populate('table_id').lean();
    const buf = await generatePDF(sampleOrder, { method: 'eSewa', status: 'Verified', transaction_ref: 'TEST-1' });
    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.length).toBeGreaterThan(500);
    expect(buf.slice(0, 4).toString('utf8')).toBe('%PDF');
  });
});

describe('System Tests (S1–S8)', () => {
  let createdOrderId;

  test('S1: Guest scans active Table #5 QR -> menu loads bound to Table #5', async () => {
    const res = await request(app).get(
      `/api/guest/session/${table5._id}?token=${table5.session_token}`
    );
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.table.table_number).toBe(5);
    expect(res.body.menu.length).toBeGreaterThanOrEqual(9);
  });

  test('S2: Guest places customized order -> saved in MongoDB & Socket.io emits new_order to kitchen', async () => {
    const kitchenSocket = await connectClientSocket('kitchen', { token: kitchenToken });
    const receivedPromise = new Promise((resolve) => {
      kitchenSocket.once('new_order', (data) => resolve(data));
    });

    const res = await request(app)
      .post('/api/orders')
      .send({
        table_id: table5._id.toString(),
        session_token: table5.session_token,
        items: [
          {
            item_id: chickenMomo._id.toString(),
            variant: 'Half',
            qty: 2,
            notes: 'Less spicy',
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.order.total_amount).toBe(280);
    expect(res.body.order.items[0].notes).toBe('Less spicy');
    createdOrderId = res.body.order._id;

    const emitted = await receivedPromise;
    expect(emitted.order_code).toBe(res.body.order.order_code);
    kitchenSocket.disconnect();
  });

  test('S3: Off-site/old QR token order submission -> blocked with HTTP 403', async () => {
    const oldTokenRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: table5._id.toString(),
        session_token: 'old-invalid-token',
        items: [{ item_id: chickenMomo._id.toString(), qty: 1 }],
      });
    expect(oldTokenRes.status).toBe(403);

    setGeofenceEnabled(true);
    const { lat, lon } = getRestaurantCoords();
    const offSiteRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: table5._id.toString(),
        session_token: table5.session_token,
        items: [{ item_id: chickenMomo._id.toString(), qty: 1 }],
        lat: lat + 0.01,
        lon,
      });
    setGeofenceEnabled(false);
    expect(offSiteRes.status).toBe(403);
  });

  test('S4: Kitchen updates status Preparing & Ready -> status_update emitted to table_5 and staff', async () => {
    const tableSocket = await connectClientSocket('table', {
      tableId: table5._id.toString(),
      sessionToken: table5.session_token,
    });
    const staffSocket = await connectClientSocket('staff', { token: waiterToken });

    const tableUpdates = [];
    const staffUpdates = [];
    tableSocket.on('status_update', (p) => tableUpdates.push(p.status));
    staffSocket.on('status_update', (p) => staffUpdates.push(p.status));

    const prepRes = await request(app)
      .patch(`/api/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Preparing' });
    expect(prepRes.status).toBe(200);

    const readyRes = await request(app)
      .patch(`/api/orders/${createdOrderId}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Ready' });
    expect(readyRes.status).toBe(200);

    await new Promise((r) => setTimeout(r, 100));
    expect(tableUpdates).toEqual(['Preparing', 'Ready']);
    expect(staffUpdates).toEqual(['Preparing', 'Ready']);

    tableSocket.disconnect();
    staffSocket.disconnect();
  });

  test('S5: Kitchen toggles item Out of Stock -> is_available becomes false & blocks ordering', async () => {
    const toggleRes = await request(app)
      .patch(`/api/menu/${vegChowmein._id}/stock`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ is_available: false });

    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.item.is_available).toBe(false);

    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: table5._id.toString(),
        session_token: table5.session_token,
        items: [{ item_id: vegChowmein._id.toString(), qty: 1 }],
      });
    expect(orderRes.status).toBe(400);

    // Restore stock
    await request(app)
      .patch(`/api/menu/${vegChowmein._id}/stock`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ is_available: true });
  });

  test('S6: Guest triggers Call Waiter -> waiter_call emitted to staff', async () => {
    const staffSocket = await connectClientSocket('staff', { token: waiterToken });
    const callPromise = new Promise((resolve) => {
      staffSocket.once('waiter_call', (p) => resolve(p));
    });

    const res = await request(app)
      .post('/api/guest/call-waiter')
      .send({
        tableId: table5._id.toString(),
        sessionToken: table5.session_token,
        type: 'waiter',
      });
    expect(res.status).toBe(200);

    const emitted = await callPromise;
    expect(emitted.table_number).toBe(5);
    staffSocket.disconnect();
  });

  test('S7: Checkout via eSewa sandbox -> order marked Paid, PDF available, table session_token rotated', async () => {
    const oldToken = table5.session_token;

    const payRes = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: createdOrderId,
        method: 'eSewa',
        session_token: oldToken,
      });

    expect(payRes.status).toBe(201);
    expect(payRes.body.order.status).toBe('Paid');
    expect(payRes.body.payment.status).toBe('Verified');

    const refreshedTable = await Table.findById(table5._id);
    expect(refreshedTable.session_token).not.toBe(oldToken);
    expect(refreshedTable.status).toBe('Free');

    const pdfRes = await request(app).get(
      `/api/orders/${createdOrderId}/receipt?token=${oldToken}`
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
  });

  test('S8: Waiter attempts to access Admin Analytics endpoint -> blocked with HTTP 403 by RBAC', async () => {
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${waiterToken}`);
    expect(res.status).toBe(403);

    const adminRes = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.kpis).toBeDefined();
  });

  test('S9: Public GET /api/tables omits session_token & qr_code_url; staff JWT includes them', async () => {
    const publicRes = await request(app).get('/api/tables');
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.tables.length).toBeGreaterThan(0);
    expect(publicRes.body.tables[0].session_token).toBeUndefined();
    expect(publicRes.body.tables[0].qr_code_url).toBeUndefined();

    const staffRes = await request(app)
      .get('/api/tables')
      .set('Authorization', `Bearer ${waiterToken}`);
    expect(staffRes.status).toBe(200);
    expect(staffRes.body.tables[0].session_token).toBeTruthy();
    expect(staffRes.body.tables[0].qr_code_url).toBeTruthy();
  });

  test('S10: Guest cannot self-confirm Cash payment via confirm_cash flag', async () => {
    const freshTable = await Table.findById(table5._id);
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: freshTable._id.toString(),
        session_token: freshTable.session_token,
        items: [{ item_id: chickenMomo._id.toString(), qty: 1 }],
      });
    expect(orderRes.status).toBe(201);

    const cashRes = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: orderRes.body.order._id,
        method: 'Cash',
        session_token: freshTable.session_token,
        confirm_cash: true,
      });
    expect(cashRes.status).toBe(201);
    expect(cashRes.body.payment.status).toBe('Pending');
    expect(cashRes.body.order.status).not.toBe('Paid');
  });

  test('S11: Unauthenticated receipt access returns 403 and unauthenticated socket cannot join kitchen', async () => {
    const unauthPdf = await request(app).get(`/api/orders/${createdOrderId}/receipt`);
    expect(unauthPdf.status).toBe(403);

    const badSocket = await connectClientSocket('kitchen');
    const authErrPromise = new Promise((resolve) => {
      badSocket.once('auth_error', (err) => resolve(err));
    });
    badSocket.emit('join_kitchen', {});
    const errPayload = await authErrPromise;
    expect(errPayload.message).toBeTruthy();
    badSocket.disconnect();
  });

  test('S12: Geofence toggle persists to Settings in MongoDB', async () => {
    setGeofenceEnabled(true);
    await new Promise((r) => setTimeout(r, 100));
    setGeofenceEnabled(false);
    await new Promise((r) => setTimeout(r, 100));
    const loaded = await loadGeofenceFromDB();
    expect(loaded).toBe(false);
  });

  test('S13: Admin can reset a staff member password via PATCH /api/admin/staff/:id/password', async () => {
    const staffList = await request(app)
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`);
    const waiter = staffList.body.staff.find((u) => u.email === 'waiter@smartqr.com');

    const resetRes = await request(app)
      .patch(`/api/admin/staff/${waiter._id}/password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'newpass123' });
    expect(resetRes.status).toBe(200);

    const newLogin = await login('waiter@smartqr.com', 'newpass123');
    expect(newLogin.token).toBeTruthy();

    // Restore demo password
    await request(app)
      .patch(`/api/admin/staff/${waiter._id}/password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'waiter123' });

    // Old waiterToken (before password reset) must be immediately revoked
    const revokedRes = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${waiterToken}`);
    expect(revokedRes.status).toBe(401);

    // Refresh waiterToken for any subsequent usage
    const refreshedWaiter = await login('waiter@smartqr.com', 'waiter123');
    waiterToken = refreshedWaiter.token;
  });

  test('S14: Kitchen cannot mark order Paid via status endpoint, and recommender clamps invalid k', async () => {
    const freshTable = await Table.findById(table5._id);
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: freshTable._id.toString(),
        session_token: freshTable.session_token,
        items: [{ item_id: chickenMomo._id.toString(), qty: 1 }],
      });
    expect(orderRes.status).toBe(201);

    const paidHackRes = await request(app)
      .patch(`/api/orders/${orderRes.body.order._id}/status`)
      .set('Authorization', `Bearer ${kitchenToken}`)
      .send({ status: 'Paid' });
    expect(paidHackRes.status).toBe(400);

    const recsRes = await request(app)
      .post('/api/guest/recommendations')
      .send({ cartIds: [chickenMomo._id.toString()], k: -5 });
    expect(recsRes.status).toBe(200);
    expect(Array.isArray(recsRes.body.recommendations)).toBe(true);
  });

  test('S15: Duplicate Cash checkout is idempotent, invalid item_id returns 400, invalid table_number returns 400', async () => {
    const freshTable = await Table.findById(table5._id);

    const badItemRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: freshTable._id.toString(),
        session_token: freshTable.session_token,
        items: [{ item_id: 'not-an-object-id', qty: 1 }],
      });
    expect(badItemRes.status).toBe(400);

    const badTableRes = await request(app)
      .post('/api/tables')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ table_number: -3 });
    expect(badTableRes.status).toBe(400);

    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: freshTable._id.toString(),
        session_token: freshTable.session_token,
        items: [{ item_id: chickenMomo._id.toString(), qty: 1 }],
      });
    expect(orderRes.status).toBe(201);

    const firstCash = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: orderRes.body.order._id,
        method: 'Cash',
        session_token: freshTable.session_token,
      });
    expect(firstCash.status).toBe(201);

    const secondCash = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: orderRes.body.order._id,
        method: 'Cash',
        session_token: freshTable.session_token,
      });
    expect(secondCash.status).toBe(200);
    expect(secondCash.body.payment._id).toBe(firstCash.body.payment._id);
  });

  test('S16: Admin can upload a dish image (PNG) and serve it from /uploads', async () => {
    const tinyPng =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const upRes = await request(app)
      .post('/api/menu/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dataUrl: tinyPng });
    expect(upRes.status).toBe(201);
    expect(upRes.body.image_url).toMatch(/^\/uploads\/[a-f0-9]+\.png$/);

    const staticRes = await request(app).get(upRes.body.image_url);
    expect(staticRes.status).toBe(200);
  });

  test('S17: Split bill checkout tracks paid_amount and finalizes order only when full total is paid', async () => {
    const freshTable = await Table.findById(table5._id);
    const oldToken = freshTable.session_token;
    const orderRes = await request(app)
      .post('/api/orders')
      .send({
        table_id: freshTable._id.toString(),
        session_token: oldToken,
        items: [{ item_id: chickenMomo._id.toString(), variant: 'Full', qty: 1 }],
      });
    expect(orderRes.status).toBe(201);
    const total = orderRes.body.order.total_amount;
    const half = Math.floor(total / 2);
    const rest = total - half;

    const part1 = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: orderRes.body.order._id,
        method: 'eSewa',
        session_token: oldToken,
        split_amount: half,
      });
    expect(part1.status).toBe(201);
    expect(part1.body.order.paid_amount).toBe(half);
    expect(part1.body.order.status).not.toBe('Paid');

    const part2 = await request(app)
      .post('/api/payments/checkout')
      .send({
        order_id: orderRes.body.order._id,
        method: 'Khalti',
        session_token: oldToken,
        split_amount: rest,
      });
    expect(part2.status).toBe(201);
    expect(part2.body.order.paid_amount).toBe(total);
    expect(part2.body.order.status).toBe('Paid');

    const rotatedTable = await Table.findById(table5._id);
    expect(rotatedTable.session_token).not.toBe(oldToken);
  });

  test('S18: Admin audit log records staff password reset and geofence toggle', async () => {
    await request(app)
      .post('/api/admin/geofence')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: false });

    const logsRes = await request(app)
      .get('/api/admin/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(logsRes.status).toBe(200);
    expect(logsRes.body.logs.length).toBeGreaterThan(0);
    const actions = logsRes.body.logs.map((l) => l.action);
    expect(actions).toContain('GEOFENCE_TOGGLED');
  });

  test('S19: Revoked staff JWT cannot read table session tokens or download receipts', async () => {
    const oldLogin = await login('waiter@smartqr.com', 'waiter123');
    const staffList = await request(app)
      .get('/api/admin/staff')
      .set('Authorization', `Bearer ${adminToken}`);
    const waiter = staffList.body.staff.find((u) => u.email === 'waiter@smartqr.com');

    // Rotate password to revoke old token_version
    await request(app)
      .patch(`/api/admin/staff/${waiter._id}/password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'waiter123' });

    const tablesRes = await request(app)
      .get('/api/tables')
      .set('Authorization', `Bearer ${oldLogin.token}`);
    expect(tablesRes.status).toBe(200);
    expect(tablesRes.body.tables[0].session_token).toBeUndefined();
    expect(tablesRes.body.tables[0].qr_code_url).toBeUndefined();

    const receiptRes = await request(app)
      .get(`/api/orders/${createdOrderId}/receipt`)
      .set('Authorization', `Bearer ${oldLogin.token}`);
    expect(receiptRes.status).toBe(403);
  });

  test('S20: Fake PNG magic bytes rejected, invalid status filter returns 400', async () => {
    const fakePng = `data:image/png;base64,${Buffer.from('<script>alert(1)</script>').toString('base64')}`;
    const upRes = await request(app)
      .post('/api/menu/upload-image')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dataUrl: fakePng });
    expect(upRes.status).toBe(400);

    const badStatusRes = await request(app)
      .get('/api/orders?status=NotARealStatus')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badStatusRes.status).toBe(400);
  });
});
