import express, { Express, ErrorRequestHandler } from 'express';
import { BadRequestError, ConflictError, errorHandler, limitConcurrency, Logger, NotFoundError, notFoundHandler } from '@pet/common';
import { DomainError } from '../domain/errors';
import { SeatController } from './seat.controller';

const domainErrorMapper: ErrorRequestHandler = (err, _req, _res, next) => {
  if (!(err instanceof DomainError)) return next(err);
  if (err.kind === 'validation') return next(new BadRequestError(err.message));
  if (err.kind === 'not_found') return next(new NotFoundError(err.message));
  return next(new ConflictError(err.message));
};

export function createApp(logger: Logger, controller: SeatController, maxInFlight: number): Express {
  const app = express();

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'inventory-service' });
  });

  app.use(limitConcurrency(maxInFlight));
  app.use(express.json());

  app.get('/inventory/flights/:flightId/seats', controller.seatMap);

  app.post('/internal/flights/:flightId/holds', controller.hold);
  app.post('/internal/flights/:flightId/seats/:seatNo/confirm', controller.confirm);
  app.post('/internal/flights/:flightId/seats/:seatNo/release', controller.release);

  app.use(notFoundHandler);
  app.use(domainErrorMapper);
  app.use(errorHandler(logger));
  return app;
}
