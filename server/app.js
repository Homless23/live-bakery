const express = require('express');
const path = require('path');
const cors = require('cors');
const mongoose = require('mongoose');

const authRoutes = require('./routes/authRoutes');
const guestRoutes = require('./routes/guestRoutes');
const menuRoutes = require('./routes/menuRoutes');
const orderRoutes = require('./routes/orderRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const tableRoutes = require('./routes/tableRoutes');
const adminRoutes = require('./routes/adminRoutes');
const alertRoutes = require('./routes/alertRoutes');
const settingsRoutes = require('./routes/settingsRoutes');
const { createRateLimiter } = require('./middleware/rateLimit');
const { noSqlSanitizer, securityHeaders } = require('./middleware/security');
const { corsOriginHandler } = require('./config/cors');

const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(
  cors({
    origin: corsOriginHandler,
    credentials: true,
  })
);
app.use(express.json({ limit: '4mb' }));
app.use(noSqlSanitizer);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  return res.status(dbReady ? 200 : 503).json({
    ok: dbReady,
    service: 'SmartQR KDS API',
    db: dbReady ? 'connected' : 'disconnected',
  });
});

app.use('/api/auth', createRateLimiter({ windowMs: 60000, max: 30 }), authRoutes);
app.use('/api/guest', createRateLimiter({ windowMs: 60000, max: 30 }), guestRoutes);
app.use('/api/menu', menuRoutes);
app.use('/api/orders', createRateLimiter({ windowMs: 60000, max: 60 }), orderRoutes);
app.use('/api/payments', createRateLimiter({ windowMs: 60000, max: 30 }), paymentRoutes);
app.use('/api/tables', tableRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/settings', settingsRoutes);

// 404 for unmatched API routes
app.use('/api', (req, res) => {
  return res.status(404).json({ message: 'API endpoint not found' });
});

// Global error handler (CORS, malformed JSON, unexpected errors)
app.use((err, req, res, _next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON payload' });
  }
  if (err && err.message === 'CORS blocked') {
    return res.status(403).json({ message: 'Origin not allowed by CORS policy' });
  }
  const status = err?.statusCode || err?.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  if (status >= 500) {
    console.error('Unhandled API error:', err);
  }
  return res.status(status).json({
    message: isProd && status >= 500 ? 'Internal server error' : err?.message || 'Error',
  });
});

module.exports = app;
