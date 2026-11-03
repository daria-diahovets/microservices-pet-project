import { createHash } from 'crypto';
import jwt from 'jsonwebtoken';
import { AccessTokenClaims, RefreshTokenClaims, TokenService } from '../../application/ports';
import { Role } from '../../domain/user';

export interface JwtTokenServiceOptions {
  accessSecret: string;
  refreshSecret: string;
  accessTtlSeconds: number;
  refreshTtlSeconds: number;
}

export class JwtTokenService implements TokenService {
  constructor(private readonly options: JwtTokenServiceOptions) {}

  createAccessToken(claims: AccessTokenClaims): string {
    return jwt.sign({ role: claims.role, email: claims.email }, this.options.accessSecret, {
      subject: claims.userId,
      expiresIn: this.options.accessTtlSeconds,
    });
  }

  verifyAccessToken(token: string): AccessTokenClaims | null {
    try {
      const payload = jwt.verify(token, this.options.accessSecret) as jwt.JwtPayload;
      return { userId: payload.sub as string, role: payload.role as Role, email: payload.email as string };
    } catch {
      return null;
    }
  }

  createRefreshToken(claims: RefreshTokenClaims): { token: string; expiresAt: Date } {
    const token = jwt.sign({}, this.options.refreshSecret, {
      subject: claims.userId,
      jwtid: claims.tokenId,
      expiresIn: this.options.refreshTtlSeconds,
    });
    const expiresAt = new Date(Date.now() + this.options.refreshTtlSeconds * 1000);
    return { token, expiresAt };
  }

  verifyRefreshToken(token: string): RefreshTokenClaims | null {
    try {
      const payload = jwt.verify(token, this.options.refreshSecret) as jwt.JwtPayload;
      return { tokenId: payload.jti as string, userId: payload.sub as string };
    } catch {
      return null;
    }
  }

  hashRefreshToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
