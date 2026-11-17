import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNotificationTables1794810000000 implements MigrationInterface {
  name = 'CreateNotificationTables1794810000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE notifications (
        id         uuid         PRIMARY KEY,
        booking_id uuid         NOT NULL,
        user_id    varchar(100) NOT NULL,
        recipient  varchar(255) NOT NULL,
        channel    varchar(20)  NOT NULL,
        template   varchar(100) NOT NULL,
        subject    varchar(300) NOT NULL,
        body       text         NOT NULL,
        created_at timestamptz  NOT NULL
      )
    `);
    await queryRunner.query(`CREATE INDEX notifications_booking_idx ON notifications (booking_id)`);

    await queryRunner.query(`
      CREATE TABLE inbox (
        message_id   uuid         PRIMARY KEY,
        message_type varchar(100) NOT NULL,
        processed_at timestamptz  NOT NULL
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE inbox`);
    await queryRunner.query(`DROP TABLE notifications`);
  }
}
