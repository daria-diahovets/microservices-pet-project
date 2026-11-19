import { z } from 'zod';

const configSchema = z.object({
  PORT: z.coerce.number().default(3000),
  JWT_ACCESS_SECRET: z.string().min(16),
  REDIS_URL: z.string(),
  AUTH_SERVICE_URL: z.string().default('http://auth-service:3001'),
  FLIGHT_SERVICE_URL: z.string().default('http://flight-service:3002'),
  INVENTORY_SERVICE_URL: z.string().default('http://inventory-service:3003'),
  SEARCH_SERVICE_URL: z.string().default('http://search-service:3004'),
  BOOKING_SERVICE_URL: z.string().default('http://booking-service:3005'),
  PAYMENT_SERVICE_URL: z.string().default('http://payment-service:3006'),
  PROXY_TIMEOUT_MS: z.coerce.number().default(10000),
});

export type Config = z.infer<typeof configSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  return configSchema.parse(env);
}
