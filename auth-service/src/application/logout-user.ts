import { TokenService, UnitOfWork } from './ports';

export class LogoutUser {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly tokenService: TokenService,
  ) {}

  async execute(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) return;
    const claims = this.tokenService.verifyRefreshToken(rawRefreshToken);
    if (!claims) return;

    await this.uow.run(({ refreshTokens }) => refreshTokens.revokeIfActive(claims.tokenId, new Date()));
  }
}
