import { CookieOptions, Request, Response } from 'express';
import { AuthTokens } from '../application/token-issuer';

export const ACCESS_COOKIE = 'access_token';
export const REFRESH_COOKIE = 'refresh_token';
const REFRESH_COOKIE_PATH = '/auth';

export interface CookieSettings {
  secure: boolean;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
}

function baseOptions(settings: CookieSettings): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: settings.secure };
}

export function setAuthCookies(res: Response, tokens: AuthTokens, settings: CookieSettings): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions(settings),
    path: '/',
    maxAge: settings.accessTtlSeconds * 1000,
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions(settings),
    path: REFRESH_COOKIE_PATH,
    maxAge: settings.refreshTtlSeconds * 1000,
  });
}

export function clearAuthCookies(res: Response, settings: CookieSettings): void {
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions(settings), path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions(settings), path: REFRESH_COOKIE_PATH });
}

export function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;

  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}
