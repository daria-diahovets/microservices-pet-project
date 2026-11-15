import express, { ErrorRequestHandler, Express } from 'express';
import {
  BadRequestError,
  ConflictError,
  errorHandler,
  HttpError,
  limitConcurrency,
  Logger,
  NotFoundError,
  notFoundHandler,
  requireRole,
  requireUser,
} from '@pet/common';
import { DomainError } from '../domain/errors';
import { AdminController } from './admin.controller';
import { BookingController } from './booking.controller';

const domainErrorMapper: ErrorRequestHandler = (err, _req, _res, next) => {
  if (!(err instanceof DomainError)) return next(err);
  if (err.kind === 'validation') return next(new BadRequestError(err.message));
  if (err.kind === 'not_found') return next(new NotFoundError(err.message));
  if (err.kind === 'unavailable') return next(new HttpError(503, 'SERVICE_UNAVAILABLE', err.message));
  return next(new ConflictError(err.message));
};

export function createApp(logger: Logger, controller: BookingController, admin: AdminController, maxInFlight: number): Express {
  const app = express();

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'booking-service' });
  });

  app.use(limitConcurrency(maxInFlight));
  app.use(express.json());

  app.use('/bookings', requireUser);
  app.post('/bookings', controller.create);
  app.get('/bookings', controller.list);
  app.get('/bookings/:id', controller.get);
  app.post('/bookings/:id/pay', controller.pay);
  app.post('/bookings/:id/cancel', controller.cancel);

  app.use('/admin/bookings', requireUser, requireRole('ADMIN'));
  app.get('/admin/bookings/manual-review', admin.manualReview);
  app.post('/admin/bookings/rebuild-view', admin.rebuildView);

  app.use(notFoundHandler);
  app.use(domainErrorMapper);
  app.use(errorHandler(logger));
  return app;
}
