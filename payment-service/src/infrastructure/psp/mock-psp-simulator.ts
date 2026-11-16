import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { Logger, NotFoundError } from '@pet/common';
import { signWebhook } from './webhook-signature';

export interface SimulateParams {
  sessionId: string;
  outcome: 'success' | 'fail';
  delaySeconds: number;
  eventId?: string;
}

export class MockPspSimulator {
  constructor(
    private readonly dataSource: DataSource,
    private readonly webhookUrl: string,
    private readonly secret: string,
    private readonly logger: Logger,
  ) {}

  async simulate(params: SimulateParams): Promise<{ eventId: string; sendInSeconds: number }> {
    const rows: { payment_id: string; amount: number; currency: string }[] = await this.dataSource.query(
      `SELECT payment_id, amount, currency FROM mock_psp_sessions WHERE session_id = $1`,
      [params.sessionId],
    );
    if (!rows.length) throw new NotFoundError(`PSP session ${params.sessionId} not found`);

    const status = params.outcome === 'success' ? 'SUCCEEDED' : 'FAILED';
    await this.dataSource.query(`UPDATE mock_psp_sessions SET status = $2 WHERE session_id = $1`, [params.sessionId, status]);

    const eventId = params.eventId ?? `evt_${randomUUID()}`;
    const body = JSON.stringify({
      eventId,
      type: params.outcome === 'success' ? 'payment.succeeded' : 'payment.failed',
      sessionId: params.sessionId,
      paymentId: rows[0].payment_id,
      amount: rows[0].amount,
      currency: rows[0].currency,
      occurredAt: new Date().toISOString(),
    });

    setTimeout(() => void this.send(body), params.delaySeconds * 1000);
    return { eventId, sendInSeconds: params.delaySeconds };
  }

  private async send(body: string): Promise<void> {
    try {
      const res = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Psp-Signature': signWebhook(body, this.secret) },
        body,
      });
      this.logger.info({ status: res.status, response: await res.text() }, 'Mock PSP webhook delivered');
    } catch (err) {
      this.logger.error({ err }, 'Mock PSP webhook delivery failed');
    }
  }
}
