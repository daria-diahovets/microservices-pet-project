import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInventoryTables1794780000000 implements MigrationInterface {
  name = 'CreateInventoryTables1794780000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE inventory_flights (
        flight_id    uuid        PRIMARY KEY,
        status       varchar(20) NOT NULL,
        departure_at timestamptz NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE flight_seats (
        flight_id       uuid        NOT NULL REFERENCES inventory_flights (flight_id),
        departure_date  date        NOT NULL,
        seat_no         varchar(4)  NOT NULL,
        fare_class      varchar(20) NOT NULL,
        price_amount    int         NOT NULL,
        price_currency  char(3)     NOT NULL,
        status          varchar(20) NOT NULL CHECK (status IN ('AVAILABLE', 'HELD', 'SOLD')),
        held_by         uuid        NULL,
        hold_expires_at timestamptz NULL,
        version         int         NOT NULL DEFAULT 1,
        updated_at      timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (flight_id, departure_date, seat_no),
        CHECK ((status = 'AVAILABLE') = (held_by IS NULL))
      ) PARTITION BY RANGE (departure_date)
    `);
    await queryRunner.query(`CREATE TABLE flight_seats_default PARTITION OF flight_seats DEFAULT`);

    await queryRunner.query(`CREATE INDEX flight_seats_class_status_idx ON flight_seats (flight_id, departure_date, fare_class, status)`);
    await queryRunner.query(`CREATE INDEX flight_seats_held_by_idx ON flight_seats (flight_id, departure_date, held_by)`);
    await queryRunner.query(`CREATE INDEX flight_seats_expiry_idx ON flight_seats (hold_expires_at) WHERE status = 'HELD'`);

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
    await queryRunner.query(`DROP TABLE flight_seats`);
    await queryRunner.query(`DROP TABLE inventory_flights`);
  }
}
