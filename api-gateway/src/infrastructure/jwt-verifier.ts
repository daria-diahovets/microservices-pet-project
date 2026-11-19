import jwt from 'jsonwebtoken';
import { RequestUser } from '@pet/common';

export class JwtVerifier {
  constructor(private readonly secret: string) {}

  verify(token: string): RequestUser | null {
    try {
      const payload = jwt.verify(token, this.secret) as jwt.JwtPayload;
      return { userId: payload.sub as string, role: payload.role as string, email: (payload.email as string) ?? '' };
    } catch {
      return null;
    }
  }
}
