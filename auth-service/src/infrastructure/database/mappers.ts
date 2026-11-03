import { Email } from '../../domain/email';
import { RefreshToken } from '../../domain/refresh-token';
import { Role, User } from '../../domain/user';
import { RefreshTokenOrmEntity } from './entities/refresh-token.orm-entity';
import { UserOrmEntity } from './entities/user.orm-entity';

export function userToDomain(row: UserOrmEntity): User {
  return User.restore({
    id: row.id,
    email: Email.create(row.email),
    passwordHash: row.passwordHash,
    role: row.role as Role,
    createdAt: row.createdAt,
  });
}

export function userToOrm(user: User): UserOrmEntity {
  const row = new UserOrmEntity();
  row.id = user.id;
  row.email = user.email.value;
  row.passwordHash = user.passwordHash;
  row.role = user.role;
  row.createdAt = user.createdAt;
  return row;
}

export function refreshTokenToDomain(row: RefreshTokenOrmEntity): RefreshToken {
  return RefreshToken.restore({
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    createdAt: row.createdAt,
  });
}

export function refreshTokenToOrm(token: RefreshToken): RefreshTokenOrmEntity {
  const row = new RefreshTokenOrmEntity();
  row.id = token.id;
  row.userId = token.userId;
  row.tokenHash = token.tokenHash;
  row.expiresAt = token.expiresAt;
  row.revokedAt = token.revokedAt;
  row.createdAt = token.createdAt;
  return row;
}
