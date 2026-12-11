const { createClient } = require('redis');
const env = require('./env');

let redisClient = null;
let redisReady = false;
let lastErrorLoggedAt = 0;

function logRedisWarning(message) {
  const now = Date.now();
  if (now - lastErrorLoggedAt > 15000) {
    console.warn(`[Redis] ${message}`);
    lastErrorLoggedAt = now;
  }
}

async function connectRedis() {
  if (!env.redisUrl) {
    console.warn('[Redis] REDIS_URL is not configured. Running without Redis cache.');
    return null;
  }

  try {
    redisClient = createClient({
      url: env.redisUrl,
      socket: {
        connectTimeout: 5000,
        reconnectStrategy: (retries) => {
          if (retries > 5) {
            logRedisWarning('Max reconnect attempts reached. Continuing without Redis.');
            return false;
          }
          return Math.min(retries * 500, 3000);
        },
      },
    });

    redisClient.on('ready', () => {
      redisReady = true;
      console.log('[Redis] Connected and ready.');
    });

    redisClient.on('error', (err) => {
      redisReady = false;
      logRedisWarning(`Error: ${err.message}`);
    });

    redisClient.on('end', () => {
      redisReady = false;
    });

    await redisClient.connect();
    return redisClient;
  } catch (err) {
    redisReady = false;
    logRedisWarning(`Failed to connect (${err.message}). Continuing with MongoDB fallback.`);
    return null;
  }
}

function getRedisClient() {
  if (redisClient && redisReady && redisClient.isOpen) {
    return redisClient;
  }
  return null;
}

function getRedisStatus() {
  return {
    configured: Boolean(env.redisUrl),
    connected: Boolean(redisClient && redisReady && redisClient.isOpen),
  };
}

async function disconnectRedis() {
  if (redisClient && redisClient.isOpen) {
    try {
      await redisClient.quit();
    } catch {
      // Ignore quit error on shutdown
    }
  }
  redisReady = false;
}

module.exports = {
  connectRedis,
  getRedisClient,
  getRedisStatus,
  disconnectRedis,
};
