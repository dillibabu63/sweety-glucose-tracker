import Redis from 'ioredis';
import { env } from '../config/env.js';

function reportKey(userId, date) {
  return `sweety:reports:user:${userId}:date:${date}`;
}

function userIndexKey(userId) {
  return `sweety:reports:idx:${userId}`;
}

/**
 * Creates a Redis-backed report cache with graceful no-op fallback.
 * Passing a custom `client` makes it easy to unit test cache hit/miss/invalidation.
 */
export function createReportCache({
  redisUrl = env.redisUrl,
  ttlSeconds = env.reportCacheTtlSeconds,
  client = null,
} = {}) {
  let redis = client;

  if (!redis && redisUrl) {
    redis = new Redis(redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });
    redis.on('error', (err) => {
      console.warn('Redis cache unavailable, continuing without cache:', err.message);
    });
  }

  const enabled = Boolean(redis);

  return {
    enabled,

    async get(userId, date) {
      if (!redis) return null;
      try {
        const raw = await redis.get(reportKey(userId, date));
        return raw ? JSON.parse(raw) : null;
      } catch {
        return null;
      }
    },

    async set(userId, date, payload) {
      if (!redis) return;
      try {
        const key = reportKey(userId, date);
        const idxKey = userIndexKey(userId);
        await redis.set(key, JSON.stringify(payload), 'EX', ttlSeconds);
        await redis.sadd(idxKey, key);
        await redis.expire(idxKey, ttlSeconds);
      } catch {
        // Cache writes are best-effort
      }
    },

    async invalidateUser(userId) {
      if (!redis) return;
      try {
        const idxKey = userIndexKey(userId);
        const keys = await redis.smembers(idxKey);
        if (keys.length > 0) {
          await redis.del(...keys, idxKey);
        } else {
          await redis.del(idxKey);
        }
      } catch {
        // Cache invalidation is best-effort
      }
    },

    async close() {
      if (!redis || typeof redis.quit !== 'function') return;
      try {
        await redis.quit();
      } catch {
        // ignore close errors
      }
    },
  };
}
