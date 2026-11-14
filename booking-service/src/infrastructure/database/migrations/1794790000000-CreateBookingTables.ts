import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateBookingTables1794790000000 implements MigrationInterface {
  name = 'CreateBookingTables1794790000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE bookings (
        id                 uuid         PRIMARY KEY,
        user_id            varchar(100) NOT NULL,
        user_email         varchar(255) NOT NULL,
        flight_id          uuid         NOT NULL,
        flight_number      varchar(10)  NOT NULL,
        origin_code        char(3)      NOT NULL,
        destination_code   char(3)      NOT NULL,
        departure_at       timestamptz  NOT NULL,
        fare_class         varchar(20)  NOT NULL,
        requested_seat_no  varchar(4)   NULL,
        seat_no            varchar(4)   NULL,
        passenger_name     varchar(100) NOT NULL,
        price_amount       int          NULL,
        price_currency     char(3)      NULL,
        status             varchar(20)  NOT NULL,
        hold_expires_at    timestamptz  NULL,
        payment_deadline   timestamptz  NULL,
        payment_id         uuid         NULL,
        payment_session_id varchar(100) NULL,
        failure_reason     varchar(100) NULL,
        version            int          NOT NULL,
        created_at         timestamptz  NOT NULL,
        updated_at         timestamptz  NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE booking_view (
        booking_id     uuid         PRIMARY KEY,
        user_id        varchar(100) NOT NULL,
        flight_number  varchar(10)  NOT NULL,
        origin         char(3)      NOT NULL,
        destination    char(3)      NOT NULL,
        departure_at   timestamptz  NOT NULL,
        seat_no        varchar(4)   NULL,
        passenger_name varchar(100) NOT NULL,
        status         varchar(20)  NOT NULL,
        price_amount   int          NULL,
        price_currency char(3)      NULL,
        version        int          NOT NULL,
        created_at     timestamptz  NOT NULL,
        updated_at     timestamptz  NOT NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX booking_view_user_idx ON booking_view (user_id, created_at DESC)`);

    await queryRunner.query(`
      CREATE TABLE idempotency_keys (
        user_id         varchar(100) NOT NULL,
        endpoint        varchar(200) NOT NULL,
        key             varchar(100) NOT NULL,
        request_hash    char(64)     NOT NULL,
        response_status int          NULL,
        response_body   jsonb        NULL,
        created_at      timestamptz  NOT NULL DEFAULT now(),
        PRIMARY KEY (user_id, endpoint, key)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE saga_timeouts (
        id           uuid        PRIMARY KEY,
        booking_id   uuid        NOT NULL REFERENCES bookings (id),
        kind         varchar(30) NOT NULL,
        due_at       timestamptz NOT NULL,
        attempts     int         NOT NULL DEFAULT 0,
        processed_at timestamptz NULL,
        UNIQUE (booking_id, kind)
      )
    `);
    await queryRunner.query(`CREATE INDEX saga_timeouts_due_idx ON saga_timeouts (due_at) WHERE processed_at IS NULL`);
    await queryRunner.query(`CREATE INDEX bookings_manual_review_idx ON bookings (updated_at) WHERE status = 'MANUAL_REVIEW'`);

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
    await queryRunner.query(`DROP TABLE saga_timeouts`);
    await queryRunner.query(`DROP TABLE idempotency_keys`);
    await queryRunner.query(`DROP TABLE booking_view`);
    await queryRunner.query(`DROP TABLE bookings`);
  }
}
