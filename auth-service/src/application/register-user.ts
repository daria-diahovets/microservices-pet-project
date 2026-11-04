import { Email } from '../domain/email';
import { EmailAlreadyTakenError } from '../domain/errors';
import { User } from '../domain/user';
import { PasswordHasher, UnitOfWork } from './ports';

export interface RegisterUserInput {
  email: string;
  password: string;
}

export class RegisterUser {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly passwordHasher: PasswordHasher,
  ) {}

  async execute(input: RegisterUserInput): Promise<User> {
    const email = Email.create(input.email);
    const passwordHash = await this.passwordHasher.hash(input.password);

    return this.uow.run(async ({ users }) => {
      if (await users.findByEmail(email)) {
        throw new EmailAlreadyTakenError();
      }
      const user = User.register(email, passwordHash);
      await users.create(user);
      return user;
    });
  }
}
