require('dotenv').config();
const http = require('http');
const app = require('./app');
const { connectDB } = require('./config/db');
const { initSocket } = require('./services/socketGateway');
const { seedDatabase } = require('./seed');
const { loadGeofenceFromDB } = require('./services/securityService');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  const seedResult = await seedDatabase({ force: false });
  if (!seedResult.skipped) {
    console.log('Auto-seeded database:', seedResult);
  }
  await loadGeofenceFromDB();

  const httpServer = http.createServer(app);
  initSocket(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`SmartQR KDS Server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
