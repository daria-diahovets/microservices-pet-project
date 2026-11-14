import { randomUUID } from 'crypto';
import { EntityManager } from 'typeorm';
import { SagaTimeout, SagaTimeoutKind, SagaTimeoutRepository } from '../../domain/repositories';

export class SqlSagaTimeoutRepository implements SagaTimeoutRepository {
  constructor(private readonly manager: EntityManager) {}

  async schedule(bookingId: string, kind: SagaTimeoutKind, dueAt: Date, attempts = 0): Promise<void> {
    await this.manager.query(
      `INSERT INTO saga_timeouts (id, booking_id, kind, due_at, attempts) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (booking_id, kind) DO UPDATE SET due_at = EXCLUDED.due_at, attempts = EXCLUDED.attempts, processed_at = NULL`,
      [randomUUID(), bookingId, kind, dueAt, attempts],
    );
  }

  async lockNextDue(now: Date): Promise<SagaTimeout | null> {
    const rows: { id: string; booking_id: string; kind: SagaTimeoutKind; due_at: Date; attempts: number }[] = await this.manager.query(
      `SELECT id, booking_id, kind, due_at, attempts FROM saga_timeouts
       WHERE processed_at IS NULL AND due_at <= $1
       ORDER BY due_at
       LIMIT 1
       FOR UPDATE SKIP LOCKED`,
      [now],
    );
    if (!rows.length) return null;
    const r = rows[0];
    return { id: r.id, bookingId: r.booking_id, kind: r.kind, dueAt: r.due_at, attempts: r.attempts };
  }

  async markProcessed(id: string): Promise<void> {
    await this.manager.query(`UPDATE saga_timeouts SET processed_at = now() WHERE id = $1`, [id]);
  }
}
