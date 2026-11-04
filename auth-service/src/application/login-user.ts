import { Email } from '../domain/email';
import { InvalidCredentialsError } from '../domain/errors';
import { User } from '../domain/user';
import { PasswordHasher, TokenService, UnitOfWork } from './ports';
import { AuthTokens, issueTokens } from './token-issuer';

export interface LoginUserInput {
  email: string;
  password: string;
}

export class LoginUser {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
  ) {}

  async execute(input: LoginUserInput): Promise<{ user: User; tokens: AuthTokens }> {
    const email = Email.create(input.email);
    const user = await this.uow.run(({ users }) => users.findByEmail(email));

    if (!user || !(await this.passwordHasher.compare(input.password, user.passwordHash))) {
      throw new InvalidCredentialsError();
    }

    const tokens = await this.uow.run(({ refreshTokens }) => issueTokens(user, refreshTokens, this.tokenService));
    return { user, tokens };
  }
}
