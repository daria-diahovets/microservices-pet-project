import { createLogger, withRetry } from '@pet/common';
import { GetCurrentUser } from './application/get-current-user';
import { LoginUser } from './application/login-user';
import { LogoutUser } from './application/logout-user';
import { RefreshTokens } from './application/refresh-tokens';
import { RegisterUser } from './application/register-user';
import { loadConfig } from './infrastructure/config';
import { createDataSource } from './infrastructure/database/data-source';
import { TypeOrmUnitOfWork } from './infrastructure/database/typeorm-unit-of-work';
import { BcryptPasswordHasher } from './infrastructure/security/bcrypt-password-hasher';
import { JwtTokenService } from './infrastructure/security/jwt-token-service';
import { createApp } from './presentation/app';
import { AuthController } from './presentation/auth.controller';

async function main(): Promise<void> {
  const logger = createLogger('auth-service');
  const config = loadConfig();

  const dataSource = createDataSource(config.DATABASE_URL);
  await withRetry(() => dataSource.initialize(), { label: 'Postgres connect', attempts: 10, delayMs: 2000, logger });
  const migrations = await dataSource.runMigrations();
  logger.info({ applied: migrations.map((m) => m.name) }, 'Migrations done');

  const uow = new TypeOrmUnitOfWork(dataSource);
  const passwordHasher = new BcryptPasswordHasher(config.BCRYPT_ROUNDS);
  const tokenService = new JwtTokenService({
    accessSecret: config.JWT_ACCESS_SECRET,
    refreshSecret: config.JWT_REFRESH_SECRET,
    accessTtlSeconds: config.ACCESS_TOKEN_TTL_SECONDS,
    refreshTtlSeconds: config.REFRESH_TOKEN_TTL_SECONDS,
  });

  const useCases = {
    registerUser: new RegisterUser(uow, passwordHasher),
    loginUser: new LoginUser(uow, passwordHasher, tokenService),
    refreshTokens: new RefreshTokens(uow, tokenService),
    logoutUser: new LogoutUser(uow, tokenService),
    getCurrentUser: new GetCurrentUser(uow),
  };

  // Presentation
  const authController = new AuthController(useCases, {
    secure: config.COOKIE_SECURE,
    accessTtlSeconds: config.ACCESS_TOKEN_TTL_SECONDS,
    refreshTtlSeconds: config.REFRESH_TOKEN_TTL_SECONDS,
  });
  const app = createApp({ logger, authController, tokenService });

  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT }, 'auth-service started');
  });

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down');
    server.close(async () => {
      await dataSource.destroy();
      process.exit(0);
    });
  });
}

main().catch((err) => {
  console.error('auth-service failed to start', err);
  process.exit(1);
});
