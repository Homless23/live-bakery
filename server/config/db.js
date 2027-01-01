const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let memoryServer = null;

// try MONGO_URI first, then local mongo, then in-memory db for quick testing
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const mongoUri = process.env.MONGO_URI && process.env.MONGO_URI.trim();

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 4000 });
      console.log('Connected to MongoDB via MONGO_URI');
      return mongoose.connection;
    } catch (err) {
      console.warn('MONGO_URI unreachable, falling back:', err.message);
    }
  }

  if (process.env.NODE_ENV !== 'test') {
    try {
      await mongoose.connect('mongodb://127.0.0.1:27017/smart_qr_kds', {
        serverSelectionTimeoutMS: 2000,
      });
      console.log('Connected to local MongoDB (127.0.0.1:27017)');
      return mongoose.connection;
    } catch {
      console.warn('Local MongoDB unavailable, starting mongodb-memory-server...');
    }
  }

  memoryServer = await MongoMemoryServer.create();
  const uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log('Connected to mongodb-memory-server');
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
