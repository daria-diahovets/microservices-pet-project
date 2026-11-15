import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePaymentTables1794800000000 implements MigrationInterface {
  name = 'CreatePaymentTables1794800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE payments (
        id                  uuid         PRIMARY KEY,
        booking_id          uuid         NOT NULL,
        user_id             varchar(100) NOT NULL,
        amount              int          NOT NULL,
        currency            char(3)      NOT NULL,
        status              varchar(20)  NOT NULL CHECK (status IN ('CREATED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REFUNDED')),
        provider            varchar(20)  NOT NULL,
        provider_session_id varchar(100) NULL,
        failure_reason      varchar(100) NULL,
        version             int          NOT NULL,
        created_at          timestamptz  NOT NULL,
        updated_at          timestamptz  NOT NULL
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX payments_booking_uq ON payments (booking_id)`);

    await queryRunner.query(`
      CREATE TABLE psp_webhook_events (
        provider          varchar(20)  NOT NULL,
        provider_event_id varchar(100) NOT NULL,
        payload           jsonb        NOT NULL,
        received_at       timestamptz  NOT NULL DEFAULT now(),
        PRIMARY KEY (provider, provider_event_id)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE mock_psp_sessions (
        session_id varchar(100) PRIMARY KEY,
        payment_id uuid         NOT NULL UNIQUE,
        amount     int          NOT NULL,
        currency   char(3)      NOT NULL,
        status     varchar(20)  NOT NULL,
        created_at timestamptz  NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE inbox (
        message_id   uuid         PRIMARY KEY,
        message_type varchar(100) NOT NULL,
        processed_at timestamptz  NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE outbox (
        id             uuid         PRIMARY KEY,
        aggregate_type varchar(50)  NOT NULL,
        aggregate_id   varchar(100) NOT NULL,
        event_type     varchar(100) NOT NULL,
        topic          varchar(100) NOT NULL,
        payload        jsonb        NOT NULL,
        correlation_id varchar(100) NOT NULL,
        created_at     timestamptz  NOT NULL,
        published_at   timestamptz  NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX outbox_created_idx ON outbox (created_at)`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE outbox`);
    await queryRunner.query(`DROP TABLE inbox`);
    await queryRunner.query(`DROP TABLE mock_psp_sessions`);
    await queryRunner.query(`DROP TABLE psp_webhook_events`);
    await queryRunner.query(`DROP TABLE payments`);
  }
}
