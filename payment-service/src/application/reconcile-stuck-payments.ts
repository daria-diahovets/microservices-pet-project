import { Logger } from '@pet/common';
import { PaymentEvents } from './messages';
import { PaymentProvider, UnitOfWork } from './ports';
import { savePayment } from './save-payment';

export class ReconcileStuckPayments {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly provider: PaymentProvider,
    private readonly stuckMinutes: number,
    private readonly logger: Logger,
    private readonly batchSize = 50,
  ) {}

  async execute(): Promise<number> {
    const olderThan = new Date(Date.now() - this.stuckMinutes * 60_000);
    const stuck = await this.uow.run(({ payments }) => payments.findStuckProcessing(olderThan, this.batchSize));
    let resolved = 0;

    for (const payment of stuck) {
      try {
        const status = await this.provider.getSessionStatus(payment.providerSessionId!);
        if (status === 'PENDING') continue;

        await this.uow.run(async (repos) => {
          const fresh = (await repos.payments.findById(payment.id))!;
          if (status === 'SUCCEEDED' && fresh.succeed()) {
            await savePayment(repos, fresh, PaymentEvents.succeeded(fresh));
          } else if (status !== 'SUCCEEDED' && fresh.fail(`PSP_${status}`)) {
            await savePayment(repos, fresh, PaymentEvents.failed(fresh.bookingId, fresh.id, `PSP_${status}`));
          }
        });
        resolved++;
      } catch (err) {
        this.logger.warn({ err, paymentId: payment.id }, 'Reconciliation of payment failed');
      }
    }
    if (stuck.length) this.logger.info({ stuck: stuck.length, resolved }, 'Stuck payments reconciled');
    return resolved;
  }
}
