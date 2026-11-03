import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateUsersAndRefreshTokens1794760000000 implements MigrationInterface {
  name = 'CreateUsersAndRefreshTokens1794760000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id            uuid PRIMARY KEY,
        email         varchar(255) NOT NULL,
        password_hash varchar(100) NOT NULL,
        role          varchar(20)  NOT NULL CHECK (role IN ('USER', 'ADMIN')),
        created_at    timestamptz  NOT NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX users_email_uq ON users (email)`);

    await queryRunner.query(`
      CREATE TABLE refresh_tokens (
        id         uuid PRIMARY KEY,
        user_id    uuid        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        token_hash varchar(64) NOT NULL,
        expires_at timestamptz NOT NULL,
        revoked_at timestamptz NULL,
        created_at timestamptz NOT NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX refresh_tokens_user_id_idx ON refresh_tokens (user_id)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE refresh_tokens`);
    await queryRunner.query(`DROP TABLE users`);
  }
}
