import { RefreshTokenRepository } from '../domain/repositories';
import { RefreshToken } from '../domain/refresh-token';
import { User } from '../domain/user';
import { TokenService } from './ports';

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export async function issueTokens(
  user: User,
  refreshTokens: RefreshTokenRepository,
  tokenService: TokenService,
): Promise<AuthTokens> {
  const accessToken = tokenService.createAccessToken({ userId: user.id, role: user.role, email: user.email.value });

  const tokenId = RefreshToken.newId();
  const refresh = tokenService.createRefreshToken({ tokenId, userId: user.id });
  await refreshTokens.create(
    RefreshToken.issue({
      id: tokenId,
      userId: user.id,
      tokenHash: tokenService.hashRefreshToken(refresh.token),
      expiresAt: refresh.expiresAt,
    }),
  );

  return { accessToken, refreshToken: refresh.token };
}
