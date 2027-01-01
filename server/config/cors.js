function normalizeOrigin(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

function getAllowedOrigins() {
  const configured = (process.env.CLIENT_URL || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const localDefaults = ['http://localhost:5173', 'http://127.0.0.1:5173'];

  return new Set([...localDefaults, ...configured]);
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  if (process.env.NODE_ENV !== 'production') return true;
  return getAllowedOrigins().has(normalizeOrigin(origin));
}

function corsOriginHandler(origin, cb) {
  if (isOriginAllowed(origin)) {
    return cb(null, true);
  }
  return cb(new Error('CORS blocked'));
}

module.exports = { getAllowedOrigins, isOriginAllowed, corsOriginHandler };
