import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFlightTables1794770000000 implements MigrationInterface {
  name = 'CreateFlightTables1794770000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE airports (
        code     char(3)      PRIMARY KEY,
        name     varchar(100) NOT NULL,
        city     varchar(100) NOT NULL,
        country  varchar(100) NOT NULL,
        timezone varchar(50)  NOT NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE flights (
        id               uuid        PRIMARY KEY,
        flight_number    varchar(10) NOT NULL,
        airline_code     varchar(3)  NOT NULL,
        origin_code      char(3)     NOT NULL REFERENCES airports (code),
        destination_code char(3)     NOT NULL REFERENCES airports (code),
        departure_at     timestamptz NOT NULL,
        arrival_at       timestamptz NOT NULL,
        status           varchar(20) NOT NULL CHECK (status IN ('SCHEDULED', 'CANCELLED')),
        amenities        jsonb       NOT NULL,
        version          int         NOT NULL,
        created_at       timestamptz NOT NULL,
        updated_at       timestamptz NOT NULL,
        CHECK (origin_code <> destination_code),
        CHECK (arrival_at > departure_at)
      )
    `);
    await queryRunner.query(`CREATE UNIQUE INDEX flights_number_departure_uq ON flights (flight_number, departure_at)`);
    await queryRunner.query(`CREATE INDEX flights_departure_at_idx ON flights (departure_at)`);

    await queryRunner.query(`
      CREATE TABLE flight_cabins (
        flight_id      uuid        NOT NULL REFERENCES flights (id) ON DELETE CASCADE,
        fare_class     varchar(20) NOT NULL CHECK (fare_class IN ('ECONOMY', 'BUSINESS')),
        first_row      int         NOT NULL,
        last_row       int         NOT NULL,
        seat_letters   varchar(10) NOT NULL,
        price_amount   int         NOT NULL CHECK (price_amount >= 0),
        price_currency char(3)     NOT NULL,
        PRIMARY KEY (flight_id, fare_class)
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
    await queryRunner.query(`DROP TABLE flight_cabins`);
    await queryRunner.query(`DROP TABLE flights`);
    await queryRunner.query(`DROP TABLE airports`);
  }
}
