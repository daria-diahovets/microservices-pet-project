import { EntityManager } from 'typeorm';
import { IdempotencyRepository, StoredResponse } from '../../domain/repositories';

export class SqlIdempotencyRepository implements IdempotencyRepository {
  constructor(private readonly manager: EntityManager) {}

  async start(userId: string, endpoint: string, key: string, requestHash: string): Promise<StoredResponse | null> {
    const inserted: unknown[] = await this.manager.query(
      `INSERT INTO idempotency_keys (user_id, endpoint, key, request_hash) VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING key`,
      [userId, endpoint, key, requestHash],
    );
    if (inserted.length === 1) return null;

    const rows: { request_hash: string; response_status: number; response_body: unknown }[] = await this.manager.query(
      `SELECT request_hash, response_status, response_body FROM idempotency_keys WHERE user_id = $1 AND endpoint = $2 AND key = $3`,
      [userId, endpoint, key],
    );
    return { requestHash: rows[0].request_hash, status: rows[0].response_status, body: rows[0].response_body };
  }

  async complete(userId: string, endpoint: string, key: string, response: { status: number; body: unknown }): Promise<void> {
    await this.manager.query(
      `UPDATE idempotency_keys SET response_status = $4, response_body = $5 WHERE user_id = $1 AND endpoint = $2 AND key = $3`,
      [userId, endpoint, key, response.status, JSON.stringify(response.body)],
    );
  }
}
