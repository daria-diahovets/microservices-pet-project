import Redis from 'ioredis';
import { createLogger } from '@pet/common';
import { loadConfig } from './infrastructure/config';
import { JwtVerifier } from './infrastructure/jwt-verifier';
import { RedisTokenBucket } from './infrastructure/redis-token-bucket';
import { createApp } from './presentation/app';

async function main(): Promise<void> {
  const logger = createLogger('api-gateway');
  const config = loadConfig();

  const redis = new Redis(config.REDIS_URL);
  redis.on('error', (err) => logger.warn({ err: err.message }, 'Redis error'));

  const app = createApp({
    logger,
    jwt: new JwtVerifier(config.JWT_ACCESS_SECRET),
    buckets: new RedisTokenBucket(redis, logger),
    services: {
      auth: config.AUTH_SERVICE_URL,
      flight: config.FLIGHT_SERVICE_URL,
      inventory: config.INVENTORY_SERVICE_URL,
      search: config.SEARCH_SERVICE_URL,
      booking: config.BOOKING_SERVICE_URL,
      payment: config.PAYMENT_SERVICE_URL,
    },
    proxyTimeoutMs: config.PROXY_TIMEOUT_MS,
  });

  const server = app.listen(config.PORT, () => logger.info({ port: config.PORT }, 'api-gateway started'));
  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down');
    server.close(() => {
      redis.disconnect();
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('api-gateway failed to start', err);
  process.exit(1);
});
