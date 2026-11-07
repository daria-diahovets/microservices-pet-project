import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3003),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  KAFKA_BROKERS: z.string().transform((value) => value.split(',')),
  HOLD_TTL_SECONDS: z.coerce.number().default(600),
  EXPIRY_JOB_INTERVAL_MS: z.coerce.number().default(5000),
  SEAT_GATE_RECONCILE_INTERVAL_MS: z.coerce.number().default(30000),
  DB_POOL_SIZE: z.coerce.number().default(40),
  DB_POOL_TIMEOUT_MS: z.coerce.number().default(2000),
  MAX_IN_FLIGHT_REQUESTS: z.coerce.number().default(400),
  OUTBOX_RETENTION_MINUTES: z.coerce.number().default(60),
  KAFKA_PARTITIONS_CONCURRENCY: z.coerce.number().default(6),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
