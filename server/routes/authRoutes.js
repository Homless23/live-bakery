const express = require('express');
const { login } = require('../services/authService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const isProd = process.env.NODE_ENV === 'production';

function getAuthCookieOptions() {
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 12 * 60 * 60 * 1000,
    path: '/',
  };
}

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const result = await login(email, password);
    res.cookie('smartqr_token', result.token, getAuthCookieOptions());
    return res.json(result);
  } catch (err) {
    return res.status(err.statusCode || 500).json({ message: err.message });
  }
});

router.post('/logout', (req, res) => {
  res.clearCookie('smartqr_token', { ...getAuthCookieOptions(), maxAge: 0 });
  return res.json({ ok: true });
});

router.get('/me', authenticate, (req, res) => {
  return res.json({ user: req.user });
});

module.exports = router;
