import { Email } from './email';
import { RefreshToken } from './refresh-token';
import { User } from './user';

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  create(user: User): Promise<void>;
}

export interface RefreshTokenRepository {
  findById(id: string): Promise<RefreshToken | null>;
  create(token: RefreshToken): Promise<void>;
  revokeIfActive(id: string, now: Date): Promise<boolean>;
  revokeAllForUser(userId: string, now: Date): Promise<void>;
}
