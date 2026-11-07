import express, { Express } from 'express';
import { errorHandler, Logger, notFoundHandler } from '@pet/common';
import { FlightController } from './flight.controller';
import { domainErrorMapper } from './middleware/domain-error-mapper';
import { flightRoutes } from './routes/flight.routes';
import { healthRoutes } from './routes/health.routes';

export interface AppDeps {
  logger: Logger;
  flightController: FlightController;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.use(healthRoutes());
  app.use(flightRoutes(deps.flightController));

  app.use(notFoundHandler);
  app.use(domainErrorMapper);
  app.use(errorHandler(deps.logger));
  return app;
}
