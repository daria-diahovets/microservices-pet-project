import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3005),
  DATABASE_URL: z.string(),
  KAFKA_BROKERS: z.string().transform((value) => value.split(',')),
  FLIGHT_SERVICE_URL: z.string().default('http://flight-service:3002'),
  PENDING_TIMEOUT_SECONDS: z.coerce.number().default(60),
  PAYMENT_WINDOW_SECONDS: z.coerce.number().default(600),
  HOLD_BUFFER_SECONDS: z.coerce.number().default(300),
  MIN_HOLD_LEFT_SECONDS: z.coerce.number().default(60),
  SAGA_TIMEOUT_INTERVAL_MS: z.coerce.number().default(1000),
  SAGA_RETRY_DELAY_SECONDS: z.coerce.number().default(30),
  SAGA_MAX_ATTEMPTS: z.coerce.number().default(3),
  DB_POOL_SIZE: z.coerce.number().default(30),
  DB_POOL_TIMEOUT_MS: z.coerce.number().default(2000),
  MAX_IN_FLIGHT_REQUESTS: z.coerce.number().default(400),
  OUTBOX_RETENTION_MINUTES: z.coerce.number().default(60),
  KAFKA_PARTITIONS_CONCURRENCY: z.coerce.number().default(6),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
