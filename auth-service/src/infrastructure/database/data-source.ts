import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { RefreshTokenOrmEntity } from './entities/refresh-token.orm-entity';
import { UserOrmEntity } from './entities/user.orm-entity';
import { CreateUsersAndRefreshTokens1794760000000 } from './migrations/1794760000000-CreateUsersAndRefreshTokens';

export function createDataSource(databaseUrl: string): DataSource {
  return new DataSource({
    type: 'postgres',
    url: databaseUrl,
    entities: [UserOrmEntity, RefreshTokenOrmEntity],
    migrations: [CreateUsersAndRefreshTokens1794760000000],
    synchronize: false,
  });
}
