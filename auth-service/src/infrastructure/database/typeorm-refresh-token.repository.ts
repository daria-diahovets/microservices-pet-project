import { EntityManager, IsNull } from 'typeorm';
import { RefreshToken } from '../../domain/refresh-token';
import { RefreshTokenRepository } from '../../domain/repositories';
import { RefreshTokenOrmEntity } from './entities/refresh-token.orm-entity';
import { refreshTokenToDomain, refreshTokenToOrm } from './mappers';

export class TypeOrmRefreshTokenRepository implements RefreshTokenRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<RefreshToken | null> {
    const row = await this.manager.findOneBy(RefreshTokenOrmEntity, { id });
    return row ? refreshTokenToDomain(row) : null;
  }

  async create(token: RefreshToken): Promise<void> {
    await this.manager.insert(RefreshTokenOrmEntity, refreshTokenToOrm(token));
  }

  async revokeIfActive(id: string, now: Date): Promise<boolean> {
    // UPDATE refresh_tokens SET revoked_at = now WHERE id = :id AND revoked_at IS NULL
    const result = await this.manager.update(RefreshTokenOrmEntity, { id, revokedAt: IsNull() }, { revokedAt: now });
    return result.affected === 1;
  }

  async revokeAllForUser(userId: string, now: Date): Promise<void> {
    await this.manager.update(RefreshTokenOrmEntity, { userId, revokedAt: IsNull() }, { revokedAt: now });
  }
}
