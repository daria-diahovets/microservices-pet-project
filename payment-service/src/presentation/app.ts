import express, { ErrorRequestHandler, Express } from 'express';
import { BadRequestError, ConflictError, errorHandler, Logger, NotFoundError, notFoundHandler, requireRole, requireUser } from '@pet/common';
import { DomainError } from '../domain/errors';
import { AdminController } from './admin.controller';
import { PaymentController, RequestWithRawBody } from './payment.controller';

const domainErrorMapper: ErrorRequestHandler = (err, _req, _res, next) => {
  if (!(err instanceof DomainError)) return next(err);
  if (err.kind === 'validation') return next(new BadRequestError(err.message));
  if (err.kind === 'not_found') return next(new NotFoundError(err.message));
  return next(new ConflictError(err.message));
};

export function createApp(logger: Logger, controller: PaymentController, admin: AdminController, mockPspEnabled: boolean): Express {
  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        (req as RequestWithRawBody).rawBody = buf;
      },
    }),
  );

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'payment-service' });
  });

  app.post('/webhooks/psp', controller.webhook);
  app.get('/payments/by-booking/:bookingId', requireUser, controller.byBooking);

  app.use('/admin/payments', requireUser, requireRole('ADMIN'));
  app.post('/admin/payments/dlq/replay', admin.replayDlq);
  app.get('/admin/payments/circuit', admin.circuit);

  if (mockPspEnabled) {
    app.post('/mock-psp/simulate', controller.simulate);
    app.post('/mock-psp/outage', controller.outage);
  }

  app.use(notFoundHandler);
  app.use(domainErrorMapper);
  app.use(errorHandler(logger));
  return app;
}
