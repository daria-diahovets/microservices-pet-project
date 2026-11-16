import { EventEnvelope, Logger } from '@pet/common';
import { InvalidPaymentError } from '../domain/errors';
import { Money } from '../domain/money';
import { Payment } from '../domain/payment';
import { currentStateEvent, CreatePaymentCommand, PaymentEvents } from './messages';
import { PaymentProvider, PspPermanentError, UnitOfWork } from './ports';
import { savePayment } from './save-payment';

export class CreatePayment {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly provider: PaymentProvider,
    private readonly logger: Logger,
  ) {}

  async execute(envelope: EventEnvelope): Promise<void> {
    const cmd = envelope.payload as CreatePaymentCommand;

    let draft: Payment;
    try {
      draft = Payment.create(cmd.bookingId, cmd.userId, Money.of(cmd.amount, cmd.currency), this.provider.name);
    } catch (err) {
      if (err instanceof InvalidPaymentError) throw new PspPermanentError(err.message);
      throw err;
    }
    const payment = await this.uow.run(({ payments }) => payments.createOrGet(draft));

    if (!payment.is('CREATED')) {
      const event = currentStateEvent(payment);
      await this.uow.runOnce(envelope.id, envelope.type, async ({ outbox }) => {
        if (event) await outbox.add(event);
      });
      return;
    }

    const { sessionId } = await this.provider.createSession({
      paymentId: payment.id,
      amount: payment.amount.amount,
      currency: payment.amount.currency,
    });

    await this.uow.runOnce(envelope.id, envelope.type, async (repos) => {
      const fresh = (await repos.payments.findById(payment.id))!;
      if (!fresh.is('CREATED')) return;
      fresh.attachSession(sessionId);
      await savePayment(repos, fresh, PaymentEvents.sessionCreated(fresh));
    });
  }

  async giveUp(envelope: EventEnvelope, reason: string): Promise<void> {
    const cmd = envelope.payload as CreatePaymentCommand;
    await this.uow.runOnce(envelope.id, envelope.type, async (repos) => {
      const payment = await repos.payments.findByBookingId(cmd.bookingId);
      if (payment) {
        if (payment.fail(reason)) await savePayment(repos, payment, PaymentEvents.failed(payment.bookingId, payment.id, reason));
      } else {
        await repos.outbox.add(PaymentEvents.failed(cmd.bookingId, null, reason));
      }
    });
    this.logger.error({ bookingId: cmd.bookingId, reason }, 'CreatePayment given up');
  }
}
