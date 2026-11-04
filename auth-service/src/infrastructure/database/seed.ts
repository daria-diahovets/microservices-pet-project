import { randomUUID } from 'crypto';
import { createLogger } from '@pet/common';
import { BcryptPasswordHasher } from '../security/bcrypt-password-hasher';
import { createDataSource } from './data-source';

const SEED_USERS = [
  { email: 'user@test.com', password: 'password123', role: 'USER' },
  { email: 'admin@test.com', password: 'password123', role: 'ADMIN' },
];

async function seed(): Promise<void> {
  const logger = createLogger('auth-service-seed');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const dataSource = createDataSource(process.env.DATABASE_URL);
  await dataSource.initialize();
  const hasher = new BcryptPasswordHasher(10);

  for (const user of SEED_USERS) {
    const passwordHash = await hasher.hash(user.password);
    await dataSource.query(
      `INSERT INTO users (id, email, password_hash, role, created_at)
       VALUES ($1, $2, $3, $4, now())
       ON CONFLICT (email) DO NOTHING`,
      [randomUUID(), user.email, passwordHash, user.role],
    );
    logger.info({ email: user.email, role: user.role }, 'Seed user ready');
  }

  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('Seed failed', err);
  process.exit(1);
});
