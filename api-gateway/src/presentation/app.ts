import express, { Express, Request, RequestHandler } from 'express';
import { errorHandler, ForbiddenError, Logger, NotFoundError, RequestUser, UnauthorizedError } from '@pet/common';
import { JwtVerifier } from '../infrastructure/jwt-verifier';
import { RedisTokenBucket } from '../infrastructure/redis-token-bucket';
import { proxyRequest } from './proxy';
import { matchingRules } from './rate-limit-rules';
import { findRoute, ServiceName } from './routes';

export interface GatewayDeps {
  logger: Logger;
  jwt: JwtVerifier;
  buckets: RedisTokenBucket;
  services: Record<ServiceName, string>;
  proxyTimeoutMs: number;
}

function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

export function createApp(deps: GatewayDeps): Express {
  const app = express();

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'api-gateway' });
  });

  const authenticate: RequestHandler = (req, res, next) => {
    const token = readCookie(req, 'access_token');
    res.locals.user = token ? deps.jwt.verify(token) : null;
    next();
  };

  const rateLimit: RequestHandler = async (req, res, next) => {
    const user = res.locals.user as RequestUser | null;
    for (const rule of matchingRules(req.method, req.path)) {
      const subject = rule.key === 'ip' ? req.ip : user?.userId;
      if (!subject) continue;
      const result = await deps.buckets.take(`${rule.name}:${subject}`, rule.limit);
      if (!result.allowed) {
        res.setHeader('Retry-After', String(result.retryAfterSeconds));
        res.setHeader('X-RateLimit-Rule', rule.name);
        res.status(429).json({ error: { code: 'TOO_MANY_REQUESTS', message: `Rate limit "${rule.name}" exceeded, retry later` } });
        return;
      }
    }
    next();
  };

  app.use(authenticate, rateLimit);

  app.use(express.raw({ type: () => true, limit: '1mb' }));

  app.use(async (req, res, next) => {
    const route = findRoute(req.path);
    if (!route) return next(new NotFoundError(`Route ${req.method} ${req.path} not found`));

    const user = res.locals.user as RequestUser | null;
    if (route.access !== 'public' && !user) return next(new UnauthorizedError('Login required or access token expired'));
    if (route.access === 'admin' && user?.role !== 'ADMIN') return next(new ForbiddenError('Role ADMIN is required'));

    await proxyRequest(req, res, deps.services[route.service], user, deps.proxyTimeoutMs);
  });

  app.use(errorHandler(deps.logger));
  return app;
}
