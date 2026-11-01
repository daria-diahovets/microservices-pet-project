import { RequestHandler, Response } from 'express';
import { ForbiddenError, UnauthorizedError } from './http-errors';

export const USER_ID_HEADER = 'x-user-id';
export const USER_ROLE_HEADER = 'x-user-role';
export const USER_EMAIL_HEADER = 'x-user-email';

export interface RequestUser {
  userId: string;
  role: string;
  email: string;
}

export const requireUser: RequestHandler = (req, res, next) => {
  const userId = req.header(USER_ID_HEADER);
  const role = req.header(USER_ROLE_HEADER);
  if (!userId || !role) {
    next(new UnauthorizedError('User headers are missing'));
    return;
  }
  const email = req.header(USER_EMAIL_HEADER) ?? '';
  res.locals.user = { userId, role, email } satisfies RequestUser;
  next();
};

export function requireRole(role: string): RequestHandler {
  return (_req, res, next) => {
    if (getUser(res).role !== role) {
      next(new ForbiddenError(`Role ${role} is required`));
      return;
    }
    next();
  };
}

export function getUser(res: Response): RequestUser {
  return res.locals.user as RequestUser;
}
