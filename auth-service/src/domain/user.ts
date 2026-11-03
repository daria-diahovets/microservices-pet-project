import { randomUUID } from 'crypto';
import { Email } from './email';

export type Role = 'USER' | 'ADMIN';

export interface UserProps {
  id: string;
  email: Email;
  passwordHash: string;
  role: Role;
  createdAt: Date;
}

export class User {
  private constructor(private readonly props: UserProps) {}

  static register(email: Email, passwordHash: string): User {
    return new User({ id: randomUUID(), email, passwordHash, role: 'USER', createdAt: new Date() });
  }

  static restore(props: UserProps): User {
    return new User(props);
  }

  get id(): string {
    return this.props.id;
  }
  get email(): Email {
    return this.props.email;
  }
  get passwordHash(): string {
    return this.props.passwordHash;
  }
  get role(): Role {
    return this.props.role;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
}
