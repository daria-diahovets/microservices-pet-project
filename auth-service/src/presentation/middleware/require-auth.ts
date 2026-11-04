import { RequestHandler } from 'express';
import { UnauthorizedError } from '@pet/common';
import { TokenService } from '../../application/ports';
import { ACCESS_COOKIE, readCookie } from '../cookies';

export function requireAuth(tokenService: TokenService): RequestHandler {
  return (req, res, next) => {
    const token = readCookie(req, ACCESS_COOKIE);
    const claims = token ? tokenService.verifyAccessToken(token) : null;
    if (!claims) {
      next(new UnauthorizedError('Access token is missing or invalid'));
      return;
    }
    res.locals.auth = claims;
    next();
  };
}
