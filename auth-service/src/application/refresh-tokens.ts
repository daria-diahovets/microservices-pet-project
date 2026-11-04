import { InvalidRefreshTokenError } from '../domain/errors';
import { User } from '../domain/user';
import { TokenService, UnitOfWork } from './ports';
import { AuthTokens, issueTokens } from './token-issuer';

export class RefreshTokens {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly tokenService: TokenService,
  ) {}

  async execute(rawToken: string): Promise<{ user: User; tokens: AuthTokens }> {
    const claims = this.tokenService.verifyRefreshToken(rawToken);
    if (!claims) throw new InvalidRefreshTokenError();

    const now = new Date();
    const stored = await this.uow.run(({ refreshTokens }) => refreshTokens.findById(claims.tokenId));
    if (!stored || stored.tokenHash !== this.tokenService.hashRefreshToken(rawToken)) {
      throw new InvalidRefreshTokenError();
    }

    if (stored.isRevoked()) {
      await this.uow.run(({ refreshTokens }) => refreshTokens.revokeAllForUser(stored.userId, now));
      throw new InvalidRefreshTokenError();
    }
    if (stored.isExpired(now)) throw new InvalidRefreshTokenError();

    return this.uow.run(async ({ users, refreshTokens }) => {
      const revoked = await refreshTokens.revokeIfActive(stored.id, now);
      if (!revoked) throw new InvalidRefreshTokenError();

      const user = await users.findById(stored.userId);
      if (!user) throw new InvalidRefreshTokenError();

      const tokens = await issueTokens(user, refreshTokens, this.tokenService);
      return { user, tokens };
    });
  }
}
