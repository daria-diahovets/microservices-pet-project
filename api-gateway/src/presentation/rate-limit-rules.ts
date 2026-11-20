import { BucketLimit } from '../infrastructure/redis-token-bucket';

export interface RateLimitRule {
  name: string;
  key: 'ip' | 'user';
  method?: string;
  path?: RegExp;
  limit: BucketLimit;
}

export const RATE_LIMIT_RULES: RateLimitRule[] = [
  { name: 'ip', key: 'ip', limit: { capacity: 100, refillPerSecond: 20 } },
  { name: 'user', key: 'user', limit: { capacity: 200, refillPerSecond: 50 } },
  { name: 'login', key: 'ip', method: 'POST', path: /^\/auth\/(login|register)$/, limit: { capacity: 5, refillPerSecond: 1 / 12 } },
  { name: 'create-booking', key: 'user', method: 'POST', path: /^\/bookings$/, limit: { capacity: 5, refillPerSecond: 1 / 10 } },
  { name: 'pay', key: 'user', method: 'POST', path: /^\/bookings\/[^/]+\/pay$/, limit: { capacity: 5, refillPerSecond: 1 / 10 } },
];

export function matchingRules(method: string, path: string): RateLimitRule[] {
  return RATE_LIMIT_RULES.filter((r) => (!r.method || r.method === method) && (!r.path || r.path.test(path)));
}
