const mongoose = require('mongoose');
const { MONGODB_URI, NODE_ENV } = require('./env');

let memoryServerInstance = null;

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 3000
    });
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}:${conn.connection.port}/${conn.connection.name}`);
    return conn;
  } catch (error) {
    console.warn(`[MongoDB Warning] Primary connection to '${MONGODB_URI}' failed: ${error.message}`);

    if (NODE_ENV === 'development' || NODE_ENV === 'test') {
      try {
        console.log('[MongoDB] Starting in-memory fallback database for local development/testing...');
        const { MongoMemoryServer } = require('mongodb-memory-server');
        memoryServerInstance = await MongoMemoryServer.create();
        const memUri = memoryServerInstance.getUri();
        const conn = await mongoose.connect(memUri);
        console.log(`[MongoDB In-Memory] Connected to fallback instance: ${memUri}`);
        return conn;
      } catch (memError) {
        console.error(`[MongoDB Error] Failed to start in-memory database: ${memError.message}`);
      }
    }

    console.error('[MongoDB Error] Database connection could not be established.');
    if (NODE_ENV === 'production') {
      process.exit(1);
    }
  }
};

const disconnectDB = async () => {
  await mongoose.disconnect();
  if (memoryServerInstance) {
    await memoryServerInstance.stop();
  }
};

module.exports = connectDB;
module.exports.connectDB = connectDB;
module.exports.disconnectDB = disconnectDB;
