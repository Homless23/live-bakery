const jwt = require('jsonwebtoken');
const User = require('../models/User');

function getJwtSecret() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }
  return process.env.JWT_SECRET || 'smart_qr_kds_super_secret_key_2026';
}

async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  const token = authHeader.slice(7);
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
      return res.status(401).json({ message: 'Session revoked or account disabled' });
    }
    req.user = { ...decoded, role: dbUser.role };
    return next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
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

module.exports = { authenticate, authorize, getJwtSecret };
