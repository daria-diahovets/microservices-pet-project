import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3007),
  DATABASE_URL: z.string(),
  KAFKA_BROKERS: z.string().transform((value) => value.split(',')),
  SEARCH_SERVICE_URL: z.string().default('http://search-service:3004'),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
