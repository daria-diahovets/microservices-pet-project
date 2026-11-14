import { RequestUser } from '@pet/common';
import { BookingNotFoundError, IdempotencyKeyReusedError } from '../domain/errors';
import { toSnapshot } from './booking-snapshot';
import { HttpResult } from './create-booking';
import { Commands } from './messages';
import { UnitOfWork } from './ports';
import { requestHash } from './request-hash';
import { saveBooking } from './save-booking';

export interface PaymentSettings {
  paymentWindowSeconds: number;
  holdBufferSeconds: number;
  minHoldLeftSeconds: number;
}

export class PayBooking {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly settings: PaymentSettings,
  ) {}

  async execute(user: RequestUser, idempotencyKey: string, bookingId: string): Promise<HttpResult> {
    const endpoint = `POST /bookings/${bookingId}/pay`;
    const hash = requestHash({ bookingId });

    return this.uow.run(async (repos) => {
      const stored = await repos.idempotency.start(user.userId, endpoint, idempotencyKey, hash);
      if (stored) {
        if (stored.requestHash !== hash) throw new IdempotencyKeyReusedError();
        return { status: stored.status, body: stored.body };
      }

      const booking = await repos.bookings.findById(bookingId);
      if (!booking || booking.userId !== user.userId) throw new BookingNotFoundError(bookingId);

      const statusBefore = booking.status;
      const now = new Date();
      booking.startPayment(now, this.settings.paymentWindowSeconds, this.settings.minHoldLeftSeconds);

      const holdUntil = new Date(booking.paymentDeadline!.getTime() + this.settings.holdBufferSeconds * 1000);
      booking.extendHold(holdUntil);

      await saveBooking(repos, booking, statusBefore, [Commands.extendHold(booking, holdUntil), Commands.createPayment(booking)]);
      await repos.timeouts.schedule(booking.id, 'PAYMENT_DEADLINE', booking.paymentDeadline!);

      const response = { status: 202, body: { booking: toSnapshot(booking) } };
      await repos.idempotency.complete(user.userId, endpoint, idempotencyKey, response);
      return response;
    });
  }
}
