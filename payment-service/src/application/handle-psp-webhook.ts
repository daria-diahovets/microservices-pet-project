import { Logger } from '@pet/common';
import { PaymentAmountMismatchError, PaymentNotFoundError } from '../domain/errors';
import { PaymentEvents } from './messages';
import { UnitOfWork } from './ports';
import { savePayment } from './save-payment';

export interface PspWebhookEvent {
  eventId: string;
  type: 'payment.succeeded' | 'payment.failed';
  sessionId: string;
  paymentId: string;
  amount: number;
  currency: string;
}

export type WebhookResult = 'processed' | 'duplicate' | 'ignored';

export class HandlePspWebhook {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly providerName: string,
    private readonly logger: Logger,
  ) {}

  async execute(event: PspWebhookEvent): Promise<WebhookResult> {
    return this.uow.run(async (repos) => {
      if (!(await repos.webhookEvents.recordIfNew(this.providerName, event.eventId, event))) return 'duplicate';

      const payment = await repos.payments.findById(event.paymentId);
      if (!payment || payment.providerSessionId !== event.sessionId) throw new PaymentNotFoundError(event.paymentId);

      if (!payment.amount.equals(event.amount, event.currency)) {
        this.logger.error({ event, expected: payment.amount }, 'Webhook amount mismatch');
        throw new PaymentAmountMismatchError();
      }

      if (event.type === 'payment.succeeded') {
        if (!payment.succeed()) return 'ignored';
        await savePayment(repos, payment, PaymentEvents.succeeded(payment));
        return 'processed';
      }

      if (!payment.fail('PSP_DECLINED')) return 'ignored';
      await savePayment(repos, payment, PaymentEvents.failed(payment.bookingId, payment.id, 'PSP_DECLINED'));
      return 'processed';
    });
  }
}
