import { RequestHandler } from 'express';

export function limitConcurrency(maxInFlight: number): RequestHandler {
  let inFlight = 0;
  return (_req, res, next) => {
    if (inFlight >= maxInFlight) {
      res.setHeader('Retry-After', '1');
      res.status(503).json({ error: { code: 'OVERLOADED', message: 'Service is overloaded, retry later' } });
      return;
    }
    inFlight++;
    res.on('close', () => {
      inFlight--;
    });
    next();
  };
}
