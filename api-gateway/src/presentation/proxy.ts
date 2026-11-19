import { Request, Response } from 'express';
import { RequestUser, USER_EMAIL_HEADER, USER_ID_HEADER, USER_ROLE_HEADER } from '@pet/common';

const HOP_BY_HOP = new Set(['host', 'connection', 'content-length', 'transfer-encoding', 'keep-alive', 'upgrade']);
const INTERNAL = new Set([USER_ID_HEADER, USER_ROLE_HEADER, USER_EMAIL_HEADER]);

function requestHeaders(req: Request, user: RequestUser | null): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (HOP_BY_HOP.has(name) || INTERNAL.has(name) || value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(', ') : value);
  }
  headers.set('x-forwarded-for', req.ip ?? '');
  if (user) {
    headers.set(USER_ID_HEADER, user.userId);
    headers.set(USER_ROLE_HEADER, user.role);
    headers.set(USER_EMAIL_HEADER, user.email);
  }
  return headers;
}

export async function proxyRequest(req: Request, res: Response, targetBaseUrl: string, user: RequestUser | null, timeoutMs: number): Promise<void> {
  const hasBody = Buffer.isBuffer(req.body) && req.body.length > 0;

  let upstream: globalThis.Response;
  try {
    upstream = await fetch(targetBaseUrl + req.originalUrl, {
      method: req.method,
      headers: requestHeaders(req, user),
      body: hasBody ? req.body : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'manual',
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'TimeoutError';
    res.status(timedOut ? 504 : 502).json({
      error: { code: timedOut ? 'GATEWAY_TIMEOUT' : 'BAD_GATEWAY', message: 'Upstream service is not responding' },
    });
    return;
  }

  res.status(upstream.status);
  upstream.headers.forEach((value, name) => {
    if (HOP_BY_HOP.has(name) || name === 'content-encoding' || name === 'set-cookie') return;
    res.setHeader(name, value);
  });
  const cookies = upstream.headers.getSetCookie();
  if (cookies.length) res.setHeader('set-cookie', cookies);

  res.send(Buffer.from(await upstream.arrayBuffer()));
}
