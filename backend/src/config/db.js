const mongoose = require('mongoose');
const env = require('./env');

let isConnected = false;

async function connectDB() {
  if (!env.mongodbUri) {
    console.warn('[MongoDB] MONGODB_URI is not set. Database connection skipped.');
    return false;
  }

  try {
    mongoose.set('strictQuery', true);
    const conn = await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    isConnected = conn.connection.readyState === 1;
    console.log(`[MongoDB] Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    isConnected = false;
    console.error(`[MongoDB] Connection error: ${error.message}`);
    throw error;
  }
}

function getDBStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const readyState = mongoose.connection.readyState;
  return {
    connected: readyState === 1 || isConnected,
    state: states[readyState] || 'unknown',
  };
}

module.exports = { connectDB, getDBStatus };
