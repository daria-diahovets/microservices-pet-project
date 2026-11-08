import { DataSource } from 'typeorm';
import { Logger } from '@pet/common';

export async function ensureSeatPartitions(dataSource: DataSource, logger: Logger, monthsAhead = 3): Promise<void> {
  const now = new Date();
  for (let i = 0; i <= monthsAhead; i++) {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i + 1, 1));
    const name = `flight_seats_${from.getUTCFullYear()}_${String(from.getUTCMonth() + 1).padStart(2, '0')}`;
    try {
      await dataSource.query(
        `CREATE TABLE IF NOT EXISTS ${name} PARTITION OF flight_seats FOR VALUES FROM ('${from.toISOString().slice(0, 10)}') TO ('${to.toISOString().slice(0, 10)}')`,
      );
    } catch (err) {
      logger.warn({ err, partition: name }, 'Could not create seat partition');
    }
  }
}
