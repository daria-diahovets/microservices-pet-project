import { EventEnvelope, Logger } from '@pet/common';
import { CreatePayment } from './create-payment';
import { DeadLetterQueue, PspPermanentError, PspTemporaryError, RetryScheduler } from './ports';
import { ReconcilePayment } from './reconcile-payment';
import { RefundPayment } from './refund-payment';

export class PaymentCommandHandler {
  constructor(
    private readonly createPayment: CreatePayment,
    private readonly reconcilePayment: ReconcilePayment,
    private readonly refundPayment: RefundPayment,
    private readonly retries: RetryScheduler,
    private readonly dlq: DeadLetterQueue,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope, retriesDone = 0): Promise<void> {
    try {
      await this.dispatch(envelope);
    } catch (err) {
      const temporary = err instanceof PspTemporaryError;
      const permanent = err instanceof PspPermanentError;
      if (!temporary && !permanent) throw err;

      if (temporary && retriesDone < this.retries.maxRetries) {
        await this.retries.schedule(envelope, retriesDone + 1);
        this.logger.warn({ type: envelope.type, bookingId: envelope.aggregateId, retry: retriesDone + 1, err: (err as Error).message }, 'Command scheduled for retry');
        return;
      }

      await this.dlq.send(envelope, err, retriesDone + 1);
      this.logger.error({ type: envelope.type, bookingId: envelope.aggregateId, attempts: retriesDone + 1, err: (err as Error).message }, 'Command sent to DLQ');
      if (envelope.type === 'CreatePayment') await this.createPayment.giveUp(envelope, temporary ? 'PSP_UNAVAILABLE' : 'PSP_REJECTED');
    }
  }

  private async dispatch(envelope: EventEnvelope): Promise<void> {
    switch (envelope.type) {
      case 'CreatePayment':
        return this.createPayment.execute(envelope);
      case 'CheckPaymentStatus':
        return this.reconcilePayment.execute(envelope);
      case 'RefundPayment':
        return this.refundPayment.execute(envelope);
      default:
        this.logger.warn({ type: envelope.type }, 'Unknown payment command, skipped');
    }
  }
}
