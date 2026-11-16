import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { PaymentProvider, PspPermanentError, PspSessionStatus, PspTemporaryError } from '../../application/ports';

export class FakePspProvider implements PaymentProvider {
  readonly name = 'mock';
  private outage = false;

  constructor(private readonly dataSource: DataSource) {}

  setOutage(enabled: boolean): void {
    this.outage = enabled;
  }

  isOutage(): boolean {
    return this.outage;
  }

  async createSession(params: { paymentId: string; amount: number; currency: string }): Promise<{ sessionId: string }> {
    if (this.outage) throw new PspTemporaryError('PSP timeout (simulated outage)');
    if (params.amount <= 0) throw new PspPermanentError('Amount must be positive');

    await this.dataSource.query(
      `INSERT INTO mock_psp_sessions (session_id, payment_id, amount, currency, status) VALUES ($1, $2, $3, $4, 'PENDING')
       ON CONFLICT (payment_id) DO NOTHING`,
      [`sess_${randomUUID()}`, params.paymentId, params.amount, params.currency],
    );
    const rows: { session_id: string }[] = await this.dataSource.query(
      `SELECT session_id FROM mock_psp_sessions WHERE payment_id = $1`,
      [params.paymentId],
    );
    return { sessionId: rows[0].session_id };
  }

  async getSessionStatus(sessionId: string): Promise<PspSessionStatus> {
    const rows: { status: PspSessionStatus }[] = await this.dataSource.query(
      `SELECT status FROM mock_psp_sessions WHERE session_id = $1`,
      [sessionId],
    );
    return rows.length ? rows[0].status : 'NOT_FOUND';
  }

  async cancelSession(sessionId: string): Promise<void> {
    await this.dataSource.query(`UPDATE mock_psp_sessions SET status = 'CANCELLED' WHERE session_id = $1 AND status = 'PENDING'`, [sessionId]);
  }

  async refund(sessionId: string): Promise<void> {
    await this.dataSource.query(`UPDATE mock_psp_sessions SET status = 'REFUNDED' WHERE session_id = $1`, [sessionId]);
  }
}
