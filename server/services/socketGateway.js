const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret, parseCookieToken } = require('../middleware/auth');
const { validateSession } = require('./securityService');
const { corsOriginHandler } = require('../config/cors');

let io = null;

async function verifyStaffSocketToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    const dbUser = await User.findById(decoded.id)
      .select('active role token_version')
      .lean();
    if (
      !dbUser ||
      !dbUser.active ||
      (dbUser.token_version || 0) !== (decoded.token_version || 0)
    ) {
      return null;
    }
    return { ...decoded, role: dbUser.role };
  } catch {
    return null;
  }
}

// room-based socket setup: table_<id>, kitchen, and staff
function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: corsOriginHandler,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
    },
  });

  io.on('connection', (socket) => {
    const cookieToken = parseCookieToken(socket.handshake.headers?.cookie);

    socket.on('join_table', async ({ tableId, sessionToken } = {}) => {
      if (!tableId || !sessionToken) {
        socket.emit('auth_error', { message: 'Valid table session token required' });
        return;
      }
      const valid = await validateSession(tableId, sessionToken);
      if (!valid) {
        socket.emit('auth_error', { message: 'Invalid or expired table session token' });
        return;
      }
      socket.join(`table_${tableId}`);
    });

    socket.on('join_kitchen', async ({ token } = {}) => {
      const authToken = token || socket.handshake.auth?.token || cookieToken;
      const user = await verifyStaffSocketToken(authToken);
      if (!user || !['Kitchen', 'Admin'].includes(user.role)) {
        socket.emit('auth_error', { message: 'Kitchen or Admin authorization required' });
        return;
      }
      socket.join('kitchen');
    });

    socket.on('join_staff', async ({ token } = {}) => {
      const authToken = token || socket.handshake.auth?.token || cookieToken;
      const user = await verifyStaffSocketToken(authToken);
      if (!user || !['Waiter', 'Kitchen', 'Admin'].includes(user.role)) {
        socket.emit('auth_error', { message: 'Staff authorization required' });
        return;
      }
      socket.join('staff');
    });
  });

  return io;
}

function getIO() {
  return io;
}

function emitNewOrder(order) {
  if (!io) return;
  io.to('kitchen').to('staff').emit('new_order', order);
}

function emitStatusUpdate(tableId, payload) {
  if (!io) return;
  io.to(`table_${tableId}`).to('staff').emit('status_update', payload);
}

function emitStockUpdate(menuItem) {
  if (!io) return;
  io.emit('stock_update', menuItem);
}

function emitWaiterCall(payload) {
  if (!io) return;
  io.to('staff').emit('waiter_call', payload);
}

function emitBillRequest(payload) {
  if (!io) return;
  io.to('staff').emit('bill_request', payload);
}

module.exports = {
  initSocket,
  getIO,
  emitNewOrder,
  emitStatusUpdate,
  emitStockUpdate,
  emitWaiterCall,
  emitBillRequest,
};
