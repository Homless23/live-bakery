const express = require('express');
const path = require('path');
const cors = require('cors');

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
  })
);
app.use(express.json({ limit: '4mb' }));
app.use(noSqlSanitizer);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'SmartQR KDS API' });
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

module.exports = app;
