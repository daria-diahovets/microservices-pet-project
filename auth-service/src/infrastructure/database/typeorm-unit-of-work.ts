import { DataSource } from 'typeorm';
import { Repositories, UnitOfWork } from '../../application/ports';
import { TypeOrmRefreshTokenRepository } from './typeorm-refresh-token.repository';
import { TypeOrmUserRepository } from './typeorm-user.repository';

export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work({
        users: new TypeOrmUserRepository(manager),
        refreshTokens: new TypeOrmRefreshTokenRepository(manager),
      }),
    );
  }
}
