import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3006),
  DATABASE_URL: z.string(),
  KAFKA_BROKERS: z.string().transform((value) => value.split(',')),
  PSP_MODE: z.enum(['mock']).default('mock'),
  PSP_WEBHOOK_SECRET: z.string().min(16),
  PSP_WEBHOOK_URL: z.string().default('http://localhost:3006/webhooks/psp'),
  PSP_RETRY_DELAYS_MS: z
    .string()
    .default('5000,30000,300000')
    .transform((v) => v.split(',').map(Number))
    .pipe(z.array(z.number().positive()).length(3)),
  PSP_TIMEOUT_MS: z.coerce.number().default(3000),
  PSP_CIRCUIT_FAILURE_THRESHOLD: z.coerce.number().default(5),
  PSP_CIRCUIT_OPEN_MS: z.coerce.number().default(30000),
  RECONCILIATION_INTERVAL_MS: z.coerce.number().default(60000),
  RECONCILIATION_STUCK_MINUTES: z.coerce.number().default(15),
  OUTBOX_RETENTION_MINUTES: z.coerce.number().default(60),
  KAFKA_PARTITIONS_CONCURRENCY: z.coerce.number().default(6),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
