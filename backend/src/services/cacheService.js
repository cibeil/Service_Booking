const { getRedisClient } = require('../config/redis');

const SERVICE_CACHE_TTL = 300; // 5 minutes
const CATEGORY_CACHE_TTL = 600; // 10 minutes
const TEMP_BOOKING_TTL = 600; // 10 minutes
const SLOT_LOCK_TTL = 60; // 1 minute

async function getJSON(key) {
  const client = getRedisClient();
  if (!client) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn(`[Cache] Failed to read key ${key}: ${err.message}`);
    return null;
  }
}

async function setJSON(key, value, ttlSeconds = SERVICE_CACHE_TTL) {
  const client = getRedisClient();
  if (!client) return false;
  try {
    await client.setEx(key, ttlSeconds, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`[Cache] Failed to write key ${key}: ${err.message}`);
    return false;
  }
}

async function deleteByPattern(pattern) {
  const client = getRedisClient();
  if (!client) return 0;
  try {
    const keys = [];
    for await (const key of client.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      keys.push(key);
    }
    if (keys.length > 0) {
      await client.del(keys);
    }
    return keys.length;
  } catch (err) {
    console.warn(`[Cache] Failed to delete pattern ${pattern}: ${err.message}`);
    return 0;
  }
}

async function invalidateServiceCaches() {
  return deleteByPattern('services:*');
}

async function invalidateCategoryCaches() {
  await deleteByPattern('categories:*');
  return deleteByPattern('services:*');
}

async function setTempBooking(bookingId, payload) {
  return setJSON(`booking:temp:${bookingId}`, payload, TEMP_BOOKING_TTL);
}

async function getTempBooking(bookingId) {
  return getJSON(`booking:temp:${bookingId}`);
}

async function acquireSlotLock(providerId, date, time) {
  const client = getRedisClient();
  if (!client) return true; // Proceed using MongoDB unique index if Redis unavailable
  const key = `slot:lock:${providerId}:${date}:${time}`;
  try {
    const result = await client.set(key, 'locked', { NX: true, EX: SLOT_LOCK_TTL });
    return result === 'OK';
  } catch (err) {
    console.warn(`[Cache] Slot lock skipped due to Redis error: ${err.message}`);
    return true;
  }
}

async function releaseSlotLock(providerId, date, time) {
  const client = getRedisClient();
  if (!client) return;
  const key = `slot:lock:${providerId}:${date}:${time}`;
  try {
    await client.del(key);
  } catch {
    // Ignore release error
  }
}

async function blacklistToken(token, ttlSeconds) {
  const client = getRedisClient();
  if (!client || !token) return false;
  try {
    const safeTtl = Math.max(60, Math.min(ttlSeconds || 86400, 604800));
    await client.setEx(`auth:blacklist:${token}`, safeTtl, 'revoked');
    return true;
  } catch (err) {
    console.warn(`[Cache] Failed to blacklist token: ${err.message}`);
    return false;
  }
}

async function isTokenBlacklisted(token) {
  const client = getRedisClient();
  if (!client || !token) return false;
  try {
    const val = await client.get(`auth:blacklist:${token}`);
    return Boolean(val);
  } catch {
    return false;
  }
}

module.exports = {
  SERVICE_CACHE_TTL,
  CATEGORY_CACHE_TTL,
  TEMP_BOOKING_TTL,
  getJSON,
  setJSON,
  deleteByPattern,
  invalidateServiceCaches,
  invalidateCategoryCaches,
  setTempBooking,
  getTempBooking,
  acquireSlotLock,
  releaseSlotLock,
  blacklistToken,
  isTokenBlacklisted,
};
