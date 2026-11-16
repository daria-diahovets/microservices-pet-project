import { EventEnvelope, Logger } from '@pet/common';
import { BookingPaymentCommand, PaymentEvents } from './messages';
import { PaymentProvider, UnitOfWork } from './ports';
import { savePayment } from './save-payment';

export class RefundPayment {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly provider: PaymentProvider,
    private readonly logger: Logger,
  ) {}

  async execute(envelope: EventEnvelope): Promise<void> {
    const cmd = envelope.payload as BookingPaymentCommand;
    const payment = await this.uow.run(({ payments }) => payments.findByBookingId(cmd.bookingId));

    if (!payment || !payment.is('SUCCEEDED', 'REFUNDED')) {
      this.logger.warn({ bookingId: cmd.bookingId, status: payment?.status }, 'Nothing to refund');
      await this.uow.runOnce(envelope.id, envelope.type, async () => {});
      return;
    }

    if (payment.is('SUCCEEDED')) await this.provider.refund(payment.providerSessionId!);

    await this.uow.runOnce(envelope.id, envelope.type, async (repos) => {
      const fresh = (await repos.payments.findById(payment.id))!;
      fresh.refund();
      await savePayment(repos, fresh, PaymentEvents.refunded(fresh));
    });
    this.logger.info({ bookingId: cmd.bookingId, reason: cmd.reason }, 'Payment refunded');
  }
}
