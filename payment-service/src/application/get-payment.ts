import { PaymentNotFoundError } from '../domain/errors';
import { PaymentStatus } from '../domain/payment';
import { UnitOfWork } from './ports';

export interface PaymentView {
  paymentId: string;
  bookingId: string;
  amount: { amount: number; currency: string };
  status: PaymentStatus;
  provider: string;
  sessionId: string | null;
  failureReason: string | null;
  updatedAt: string;
}

export class GetPaymentByBooking {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(userId: string, bookingId: string): Promise<PaymentView> {
    const p = await this.uow.run(({ payments }) => payments.findByBookingId(bookingId));
    if (!p || p.userId !== userId) throw new PaymentNotFoundError(`for booking ${bookingId}`);
    return {
      paymentId: p.id,
      bookingId: p.bookingId,
      amount: { amount: p.amount.amount, currency: p.amount.currency },
      status: p.status,
      provider: p.provider,
      sessionId: p.providerSessionId,
      failureReason: p.failureReason,
      updatedAt: p.updatedAt.toISOString(),
    };
  }
}
