import { NotAuthenticatedError } from '../domain/errors';
import { User } from '../domain/user';
import { UnitOfWork } from './ports';

export class GetCurrentUser {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(userId: string): Promise<User> {
    const user = await this.uow.run(({ users }) => users.findById(userId));
    if (!user) throw new NotAuthenticatedError();
    return user;
  }
}
