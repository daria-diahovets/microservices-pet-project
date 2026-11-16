import { EventEnvelope, Logger } from '@pet/common';
import { BookingPaymentCommand, currentStateEvent, PaymentEvents } from './messages';
import { PaymentProvider, UnitOfWork } from './ports';
import { savePayment } from './save-payment';

export class ReconcilePayment {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly provider: PaymentProvider,
    private readonly logger: Logger,
  ) {}

  async execute(envelope: EventEnvelope): Promise<void> {
    const cmd = envelope.payload as BookingPaymentCommand;
    const payment = await this.uow.run(({ payments }) => payments.findByBookingId(cmd.bookingId));

    if (!payment) {
      await this.uow.runOnce(envelope.id, envelope.type, ({ outbox }) =>
        outbox.add(PaymentEvents.failed(cmd.bookingId, null, 'PAYMENT_NOT_FOUND')),
      );
      return;
    }

    const pspStatus = payment.providerSessionId ? await this.provider.getSessionStatus(payment.providerSessionId) : 'NOT_FOUND';
    this.logger.info({ bookingId: cmd.bookingId, ourStatus: payment.status, pspStatus }, 'Reconciling payment');

    if (payment.is('CREATED', 'PROCESSING') && pspStatus !== 'SUCCEEDED' && payment.providerSessionId) {
      await this.provider.cancelSession(payment.providerSessionId);
    }

    await this.uow.runOnce(envelope.id, envelope.type, async (repos) => {
      const fresh = (await repos.payments.findById(payment.id))!;

      if (fresh.is('CREATED', 'PROCESSING')) {
        if (pspStatus === 'SUCCEEDED') {
          fresh.succeed();
          await savePayment(repos, fresh, PaymentEvents.succeeded(fresh));
        } else {
          fresh.fail('PAYMENT_TIMEOUT');
          await savePayment(repos, fresh, PaymentEvents.failed(fresh.bookingId, fresh.id, 'PAYMENT_TIMEOUT'));
        }
        return;
      }

      const event = currentStateEvent(fresh);
      if (event) await repos.outbox.add(event);
    });
  }
}
