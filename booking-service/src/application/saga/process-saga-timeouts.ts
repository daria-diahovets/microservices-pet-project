import { OutboxMessage, Logger } from '@pet/common';
import { Booking } from '../../domain/booking';
import { SagaTimeout } from '../../domain/repositories';
import { Commands } from '../messages';
import { Repositories, UnitOfWork } from '../ports';
import { saveBooking } from '../save-booking';

export interface SagaRetrySettings {
  retryDelaySeconds: number;
  maxAttempts: number;
}

export class ProcessSagaTimeouts {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly settings: SagaRetrySettings,
    private readonly logger: Logger,
    private readonly maxPerRun = 50,
  ) {}

  async execute(): Promise<number> {
    let handled = 0;
    while (handled < this.maxPerRun && (await this.handleNext())) handled++;
    return handled;
  }

  private handleNext(): Promise<boolean> {
    return this.uow.run(async (repos) => {
      const timeout = await repos.timeouts.lockNextDue(new Date());
      if (!timeout) return false;
      const booking = await repos.bookings.findById(timeout.bookingId);
      await repos.timeouts.markProcessed(timeout.id);
      if (booking) await this.handle(repos, booking, timeout);
      return true;
    });
  }

  private async handle(repos: Repositories, booking: Booking, timeout: SagaTimeout): Promise<void> {
    const before = booking.status;

    switch (timeout.kind) {
      case 'HOLD_EXPIRY':
        if (booking.is('PENDING', 'SEAT_HELD')) {
          booking.expire('HOLD_EXPIRED');
          await saveBooking(repos, booking, before, booking.seatNo ? [Commands.releaseSeat(booking)] : []);
          this.logger.info({ bookingId: booking.id }, 'Booking expired by saga timeout');
        }
        return;

      case 'PAYMENT_DEADLINE':
        if (booking.is('PAYMENT_PENDING')) await this.retryOrEscalate(repos, booking, timeout, Commands.checkPaymentStatus(booking), 'PAYMENT_STATUS_UNKNOWN');
        return;

      case 'CONFIRM_TIMEOUT':
        if (booking.is('PAID')) {
          const command = booking.failureReason === 'LATE_PAYMENT' ? Commands.reclaimSeat(booking) : Commands.confirmSeat(booking);
          await this.retryOrEscalate(repos, booking, timeout, command, 'SEAT_CONFIRMATION_STUCK');
        }
        return;

      case 'REFUND_TIMEOUT':
        if (booking.is('REFUNDING')) {
          await this.retryOrEscalate(repos, booking, timeout, Commands.refundPayment(booking, booking.failureReason ?? 'REFUND'), 'REFUND_STUCK');
        }
        return;
    }
  }

  private async retryOrEscalate(repos: Repositories, booking: Booking, timeout: SagaTimeout, command: OutboxMessage, reason: string): Promise<void> {
    if (timeout.attempts >= this.settings.maxAttempts) {
      const before = booking.status;
      booking.markManualReview(reason);
      await saveBooking(repos, booking, before);
      this.logger.error({ bookingId: booking.id, kind: timeout.kind, attempts: timeout.attempts }, 'Booking sent to MANUAL_REVIEW');
      return;
    }
    await repos.outbox.add(command);
    const next = new Date(Date.now() + this.settings.retryDelaySeconds * 1000);
    await repos.timeouts.schedule(booking.id, timeout.kind, next, timeout.attempts + 1);
    this.logger.info({ bookingId: booking.id, kind: timeout.kind, attempt: timeout.attempts + 1 }, 'Saga step retried');
  }
}
