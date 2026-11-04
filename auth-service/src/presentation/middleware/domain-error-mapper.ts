import { ErrorRequestHandler } from 'express';
import { BadRequestError, ConflictError, UnauthorizedError } from '@pet/common';
import {
  EmailAlreadyTakenError,
  InvalidCredentialsError,
  InvalidEmailError,
  InvalidRefreshTokenError,
  NotAuthenticatedError,
} from '../../domain/errors';

export const domainErrorMapper: ErrorRequestHandler = (err, _req, _res, next) => {
  if (err instanceof InvalidEmailError) return next(new BadRequestError(err.message));
  if (err instanceof EmailAlreadyTakenError) return next(new ConflictError(err.message));
  if (err instanceof InvalidCredentialsError) return next(new UnauthorizedError(err.message));
  if (err instanceof InvalidRefreshTokenError) return next(new UnauthorizedError(err.message));
  if (err instanceof NotAuthenticatedError) return next(new UnauthorizedError(err.message));
  next(err);
};
