import { EntityManager, QueryFailedError } from 'typeorm';
import { Email } from '../../domain/email';
import { EmailAlreadyTakenError } from '../../domain/errors';
import { UserRepository } from '../../domain/repositories';
import { User } from '../../domain/user';
import { UserOrmEntity } from './entities/user.orm-entity';
import { userToDomain, userToOrm } from './mappers';

const PG_UNIQUE_VIOLATION = '23505';

export class TypeOrmUserRepository implements UserRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<User | null> {
    const row = await this.manager.findOneBy(UserOrmEntity, { id });
    return row ? userToDomain(row) : null;
  }

  async findByEmail(email: Email): Promise<User | null> {
    const row = await this.manager.findOneBy(UserOrmEntity, { email: email.value });
    return row ? userToDomain(row) : null;
  }

  async create(user: User): Promise<void> {
    try {
      await this.manager.insert(UserOrmEntity, userToOrm(user));
    } catch (err) {
      if (err instanceof QueryFailedError && (err.driverError as { code?: string }).code === PG_UNIQUE_VIOLATION) {
        throw new EmailAlreadyTakenError();
      }
      throw err;
    }
  }
}
