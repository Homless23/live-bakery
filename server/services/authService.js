const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { getJwtSecret } = require('../middleware/auth');

async function login(email, password) {
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) {
    const err = new Error('Email and password are required');
    err.statusCode = 400;
    throw err;
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || !user.active) {
    const err = new Error('Invalid credentials or inactive account');
    err.statusCode = 401;
    throw err;
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    const err = new Error('Invalid credentials');
    err.statusCode = 401;
    throw err;
  }

  const payload = {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    token_version: user.token_version || 0,
  };

  const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '12h' });

  return {
    token,
    role: user.role,
    user: payload,
  };
}

module.exports = { login };
