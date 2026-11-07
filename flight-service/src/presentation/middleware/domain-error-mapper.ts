import { ErrorRequestHandler } from 'express';
import { BadRequestError, ConflictError, NotFoundError } from '@pet/common';
import { DomainError } from '../../domain/errors';

export const domainErrorMapper: ErrorRequestHandler = (err, _req, _res, next) => {
  if (!(err instanceof DomainError)) return next(err);

  switch (err.kind) {
    case 'validation':
      return next(new BadRequestError(err.message));
    case 'not_found':
      return next(new NotFoundError(err.message));
    case 'conflict':
      return next(new ConflictError(err.message));
  }
};
