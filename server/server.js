require('dotenv').config();
const http = require('http');
const app = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { initSocket } = require('./services/socketGateway');
const { seedDatabase } = require('./seed');
const { loadGeofenceFromDB } = require('./services/securityService');

const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  if (isProd && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable must be set in production');
  }

  await connectDB();

  const shouldAutoSeed = !isProd || process.env.AUTO_SEED === 'true';
  if (shouldAutoSeed) {
    const seedResult = await seedDatabase({ force: false });
    if (!seedResult.skipped) {
      console.log('Auto-seeded database:', seedResult);
    }
  } else {
    console.log('Auto-seed disabled in production (set AUTO_SEED=true to seed an empty DB)');
  }

  await loadGeofenceFromDB();

  if (isProd && process.env.PAYMENT_SANDBOX === 'true') {
    console.warn('WARNING: PAYMENT_SANDBOX=true in production — digital payments are simulated.');
  }
  if (
    isProd &&
    !(
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
    )
  ) {
    console.warn('WARNING: Cloudinary env vars not set; uploaded dish images use ephemeral local disk (server/uploads).');
  }

  const httpServer = http.createServer(app);
  const io = initSocket(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`SmartQR KDS Server running on http://localhost:${PORT}`);
  });

  let shuttingDown = false;
  const shutdown = async (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, shutting down gracefully...`);
    io.close();
    httpServer.close(async () => {
      try {
        await disconnectDB();
      } catch (err) {
        console.error('Error disconnecting DB:', err.message);
      }
      process.exit(0);
    });
    setTimeout(() => {
      console.error('Forced exit after shutdown timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled Promise Rejection:', reason);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
