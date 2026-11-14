import { EventEnvelope, Logger } from '@pet/common';
import { Booking } from '../../domain/booking';
import { Money } from '../../domain/money';
import { Commands, InventoryEventPayload, PaymentEventPayload } from '../messages';
import { Repositories, UnitOfWork } from '../ports';
import { saveBooking } from '../save-booking';

export class BookingSaga {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly retryDelaySeconds: number,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    const payload = envelope.payload as InventoryEventPayload & PaymentEventPayload;

    const processed = await this.uow.runOnce(envelope.id, envelope.type, async (repos) => {
      const booking = await repos.bookings.findById(payload.bookingId);
      if (!booking) {
        this.logger.warn({ type: envelope.type, bookingId: payload.bookingId }, 'Saga message for unknown booking, skipped');
        return;
      }
      await this.step(repos, booking, envelope.type, payload);
    });

    if (!processed) this.logger.info({ id: envelope.id, type: envelope.type }, 'Duplicate saga message skipped');
  }

  private retryAt(): Date {
    return new Date(Date.now() + this.retryDelaySeconds * 1000);
  }

  private async step(repos: Repositories, booking: Booking, type: string, p: InventoryEventPayload & PaymentEventPayload): Promise<void> {
    const before = booking.status;

    switch (type) {
      case 'SeatHeld':
        if (booking.is('PENDING')) {
          booking.markSeatHeld(p.seatNo!, Money.of(p.price!.amount, p.price!.currency), new Date(p.holdExpiresAt!));
          await saveBooking(repos, booking, before);
          await repos.timeouts.schedule(booking.id, 'HOLD_EXPIRY', booking.holdExpiresAt!);
        } else if (booking.is('CANCELLED', 'EXPIRED')) {
          await repos.outbox.add(Commands.releaseSeat(booking, p.seatNo!));
        }
        return;

      case 'SeatHoldFailed':
        if (booking.is('PENDING')) {
          booking.markHoldFailed(p.reason ?? 'SEAT_NOT_AVAILABLE');
          await saveBooking(repos, booking, before);
        }
        return;

      case 'SeatHoldExtended':
        return;

      case 'SeatHoldExtensionFailed':
        if (booking.is('PAYMENT_PENDING')) {
          booking.expire('SEAT_LOST');
          await saveBooking(repos, booking, before);
        }
        return;

      case 'SeatConfirmed':
      case 'SeatReclaimed':
        if (booking.is('PAID', 'MANUAL_REVIEW')) {
          booking.markConfirmed();
          await saveBooking(repos, booking, before);
        }
        return;

      case 'SeatConfirmFailed':
        if (booking.is('PAID')) {
          await repos.outbox.add(Commands.reclaimSeat(booking));
          await repos.timeouts.schedule(booking.id, 'CONFIRM_TIMEOUT', this.retryAt());
        }
        return;

      case 'SeatReclaimFailed':
        if (booking.is('PAID', 'MANUAL_REVIEW')) {
          booking.startRefund('SEAT_TAKEN');
          await saveBooking(repos, booking, before, [Commands.refundPayment(booking, 'SEAT_TAKEN')]);
          await repos.timeouts.schedule(booking.id, 'REFUND_TIMEOUT', this.retryAt());
        }
        return;

      case 'SeatReleased':
        if (p.reason === 'HOLD_EXPIRED' && booking.is('SEAT_HELD')) {
          booking.expire('HOLD_EXPIRED');
          await saveBooking(repos, booking, before);
        }
        return;

      case 'PaymentSessionCreated':
        booking.attachPayment(p.paymentId!, p.sessionId!);
        await saveBooking(repos, booking, before);
        return;

      case 'PaymentSucceeded':
        if (booking.is('PAYMENT_PENDING', 'MANUAL_REVIEW')) {
          booking.markPaid();
          await saveBooking(repos, booking, before, [Commands.confirmSeat(booking)]);
          await repos.timeouts.schedule(booking.id, 'CONFIRM_TIMEOUT', this.retryAt());
        } else if (booking.is('EXPIRED', 'PAYMENT_FAILED') && booking.seatNo) {
          booking.markPaidLate();
          await saveBooking(repos, booking, before, [Commands.reclaimSeat(booking)]);
          await repos.timeouts.schedule(booking.id, 'CONFIRM_TIMEOUT', this.retryAt());
        } else if (booking.is('EXPIRED', 'PAYMENT_FAILED', 'CANCELLED')) {
          booking.startRefund('LATE_PAYMENT');
          await saveBooking(repos, booking, before, [Commands.refundPayment(booking, 'LATE_PAYMENT')]);
          await repos.timeouts.schedule(booking.id, 'REFUND_TIMEOUT', this.retryAt());
        }
        return;

      case 'PaymentFailed':
        if (booking.is('PAYMENT_PENDING', 'MANUAL_REVIEW')) {
          booking.markPaymentFailed(p.reason ?? 'PAYMENT_FAILED');
          await saveBooking(repos, booking, before, [Commands.releaseSeat(booking)]);
        }
        return;

      case 'PaymentRefunded':
        if (booking.is('REFUNDING', 'MANUAL_REVIEW')) {
          booking.markRefunded();
          await saveBooking(repos, booking, before);
        }
        return;

      default:
        this.logger.warn({ type }, 'Unknown saga message, skipped');
    }
  }
}
