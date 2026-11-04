import { RefreshTokenRepository, UserRepository } from '../domain/repositories';
import { Role } from '../domain/user';

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
}

export interface AccessTokenClaims {
  userId: string;
  role: Role;
  email: string;
}

export interface RefreshTokenClaims {
  tokenId: string;
  userId: string;
}

export interface TokenService {
  createAccessToken(claims: AccessTokenClaims): string;
  verifyAccessToken(token: string): AccessTokenClaims | null;
  createRefreshToken(claims: RefreshTokenClaims): { token: string; expiresAt: Date };
  verifyRefreshToken(token: string): RefreshTokenClaims | null;
  hashRefreshToken(token: string): string;
}

export interface Repositories {
  users: UserRepository;
  refreshTokens: RefreshTokenRepository;
}

export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
}
