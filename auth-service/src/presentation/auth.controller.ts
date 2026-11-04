import { Request, Response } from 'express';
import { UnauthorizedError } from '@pet/common';
import { GetCurrentUser } from '../application/get-current-user';
import { LoginUser } from '../application/login-user';
import { LogoutUser } from '../application/logout-user';
import { AccessTokenClaims } from '../application/ports';
import { RefreshTokens } from '../application/refresh-tokens';
import { RegisterUser } from '../application/register-user';
import { User } from '../domain/user';
import { loginSchema, registerSchema } from './auth.schemas';
import { clearAuthCookies, CookieSettings, readCookie, REFRESH_COOKIE, setAuthCookies } from './cookies';

export interface AuthUseCases {
  registerUser: RegisterUser;
  loginUser: LoginUser;
  refreshTokens: RefreshTokens;
  logoutUser: LogoutUser;
  getCurrentUser: GetCurrentUser;
}

function toUserResponse(user: User) {
  return { id: user.id, email: user.email.value, role: user.role };
}

export class AuthController {
  constructor(
    private readonly useCases: AuthUseCases,
    private readonly cookieSettings: CookieSettings,
  ) {}

  register = async (req: Request, res: Response): Promise<void> => {
    const input = registerSchema.parse(req.body);
    const user = await this.useCases.registerUser.execute(input);
    res.status(201).json({ user: toUserResponse(user) });
  };

  login = async (req: Request, res: Response): Promise<void> => {
    const input = loginSchema.parse(req.body);
    const { user, tokens } = await this.useCases.loginUser.execute(input);
    setAuthCookies(res, tokens, this.cookieSettings);
    res.json({ user: toUserResponse(user) });
  };

  refresh = async (req: Request, res: Response): Promise<void> => {
    const rawToken = readCookie(req, REFRESH_COOKIE);
    if (!rawToken) throw new UnauthorizedError('Refresh token is missing');

    const { user, tokens } = await this.useCases.refreshTokens.execute(rawToken);
    setAuthCookies(res, tokens, this.cookieSettings);
    res.json({ user: toUserResponse(user) });
  };

  logout = async (req: Request, res: Response): Promise<void> => {
    await this.useCases.logoutUser.execute(readCookie(req, REFRESH_COOKIE));
    clearAuthCookies(res, this.cookieSettings);
    res.status(204).send();
  };

  me = async (_req: Request, res: Response): Promise<void> => {
    const auth = res.locals.auth as AccessTokenClaims;
    const user = await this.useCases.getCurrentUser.execute(auth.userId);
    res.json({ user: toUserResponse(user) });
  };
}
