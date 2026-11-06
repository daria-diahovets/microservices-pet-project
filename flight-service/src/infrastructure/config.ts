import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3002),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  FLIGHT_CACHE_TTL_SECONDS: z.coerce.number().default(60),
  OUTBOX_RETENTION_MINUTES: z.coerce.number().default(60),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(): Config {
  return configSchema.parse(process.env);
}
