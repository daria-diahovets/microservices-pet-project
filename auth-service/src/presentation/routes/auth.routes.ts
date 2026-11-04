import { Router } from 'express';
import { TokenService } from '../../application/ports';
import { AuthController } from '../auth.controller';
import { requireAuth } from '../middleware/require-auth';

export function authRoutes(controller: AuthController, tokenService: TokenService): Router {
  const router = Router();
  router.post('/auth/register', controller.register);
  router.post('/auth/login', controller.login);
  router.post('/auth/refresh', controller.refresh);
  router.post('/auth/logout', controller.logout);
  router.get('/auth/me', requireAuth(tokenService), controller.me);
  return router;
}
