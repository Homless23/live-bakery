const mongoose = require('mongoose');

let memoryServer = null;

// try MONGO_URI first, then local mongo, then in-memory db for quick testing
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const isTest = process.env.NODE_ENV === 'test';
  const isProd = process.env.NODE_ENV === 'production';
  const mongoUri = !isTest && process.env.MONGO_URI && process.env.MONGO_URI.trim();

  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
      console.log('Connected to MongoDB via MONGO_URI');
      return mongoose.connection;
    } catch (err) {
      if (isProd) {
        throw new Error(`MONGO_URI connection failed in production: ${err.message}`);
      }
      console.warn('MONGO_URI unreachable, falling back:', err.message);
    }
  } else if (isProd) {
    throw new Error('MONGO_URI environment variable is required in production');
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

  const { MongoMemoryServer } = require('mongodb-memory-server');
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
