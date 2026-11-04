import express, { Express } from 'express';
import { errorHandler, Logger, notFoundHandler } from '@pet/common';
import { TokenService } from '../application/ports';
import { AuthController } from './auth.controller';
import { domainErrorMapper } from './middleware/domain-error-mapper';
import { authRoutes } from './routes/auth.routes';
import { healthRoutes } from './routes/health.routes';

export interface AppDeps {
  logger: Logger;
  authController: AuthController;
  tokenService: TokenService;
}

export function createApp(deps: AppDeps): Express {
  const app = express();
  app.use(express.json());

  app.use(healthRoutes());
  app.use(authRoutes(deps.authController, deps.tokenService));

  app.use(notFoundHandler);
  app.use(domainErrorMapper);
  app.use(errorHandler(deps.logger));
  return app;
}
