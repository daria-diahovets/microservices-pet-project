import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3004),
  ELASTICSEARCH_URL: z.string().default('http://elasticsearch:9200'),
  KAFKA_BROKERS: z.string().transform((value) => value.split(',')),
  FLIGHT_SERVICE_URL: z.string().default('http://flight-service:3002'),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
