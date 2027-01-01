const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  return process.env.JWT_SECRET || 'smart_qr_kds_super_secret_key_2026';
}

function parseCookieToken(cookieHeader) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === 'smartqr_token') {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function extractToken(req) {
  const authHeader = req.headers?.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7);
  }
  return parseCookieToken(req.headers?.cookie);
}

async function getVerifiedStaff(req) {
  const token = extractToken(req);
  if (!token) return null;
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

async function authenticate(req, res, next) {
  const user = await getVerifiedStaff(req);
  if (!user) {
    return res.status(401).json({ message: 'Invalid, expired, or revoked authentication token' });
  }
  req.user = user;
  return next();
}

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Forbidden: insufficient role permissions' });
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorize,
  getJwtSecret,
  extractToken,
  parseCookieToken,
  getVerifiedStaff,
};
