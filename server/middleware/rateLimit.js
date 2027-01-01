// simple in-memory rate limiter per IP + route
function createRateLimiter({ windowMs = 60000, max = 60 } = {}) {
  const hits = new Map();

  return (req, res, next) => {
    if (process.env.NODE_ENV === 'test') {
      return next();
    }

    const key = `${req.ip || 'local'}:${req.baseUrl}`;
    const now = Date.now();
    const record = hits.get(key) || [];
    const recent = record.filter((ts) => now - ts < windowMs);
    recent.push(now);
    hits.set(key, recent);

    if (hits.size > 1000) {
      for (const [k, timestamps] of hits.entries()) {
        if (timestamps.every((ts) => now - ts >= windowMs)) {
          hits.delete(k);
        }
      }
      // Hard cap to prevent memory exhaustion during distributed floods
      if (hits.size > 5000) {
        const overflow = hits.size - 5000;
        let dropped = 0;
        for (const k of hits.keys()) {
          hits.delete(k);
          dropped += 1;
          if (dropped >= overflow) break;
        }
      }
    }

    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, max - recent.length)));

    if (recent.length > max) {
      res.setHeader('Retry-After', String(Math.ceil(windowMs / 1000)));
      return res.status(429).json({
        message: 'Too many requests, please try again shortly.',
      });
    }
    return next();
  };
}

module.exports = { createRateLimiter };
