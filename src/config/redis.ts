import Redis from 'ioredis';
import getConfig from './app.config';

const config = getConfig();

export const redisConnection = {
  host: config.REDIS_HOST,
  port: config.REDIS_PORT,
  password: config.REDIS_PASSWORD,
  maxRetriesPerRequest: null, // Required by BullMQ
  enableReadyCheck: false,
  lazyConnect: process.env.NODE_ENV === 'test',
  retryStrategy: (times: number) => {
    if (process.env.NODE_ENV === 'test') {
      return null; // Stop retrying in unit/integration test runs
    }
    return Math.min(times * 100, 3000);
  },
};

export const redisClient = new Redis(redisConnection);

if (process.env.NODE_ENV !== 'test') {
  redisClient.on('connect', () => {
    console.log('✅ Connected to Redis successfully.');
  });

  redisClient.on('error', (err) => {
    console.error('❌ Redis Connection Error:', err);
  });
}
