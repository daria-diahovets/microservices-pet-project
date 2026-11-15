import { Request, Response } from 'express';
import { BadRequestError, getUser } from '@pet/common';
import { CancelBooking } from '../application/cancel-booking';
import { CreateBooking } from '../application/create-booking';
import { GetBooking } from '../application/get-booking';
import { ListMyBookings } from '../application/list-my-bookings';
import { PayBooking } from '../application/pay-booking';
import { bookingIdParams, createBookingSchema, idempotencyKeySchema, listSchema } from './booking.schemas';

export interface BookingUseCases {
  createBooking: CreateBooking;
  payBooking: PayBooking;
  cancelBooking: CancelBooking;
  getBooking: GetBooking;
  listMyBookings: ListMyBookings;
}

function idempotencyKey(req: Request): string {
  const parsed = idempotencyKeySchema.safeParse(req.header('Idempotency-Key'));
  if (!parsed.success) throw new BadRequestError('Header Idempotency-Key is required (8-100 chars)');
  return parsed.data;
}

export class BookingController {
  constructor(private readonly useCases: BookingUseCases) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const key = idempotencyKey(req);
    const input = createBookingSchema.parse(req.body);
    const result = await this.useCases.createBooking.execute(getUser(res), key, input);
    res.status(result.status).json(result.body);
  };

  pay = async (req: Request, res: Response): Promise<void> => {
    const key = idempotencyKey(req);
    const { id } = bookingIdParams.parse(req.params);
    const result = await this.useCases.payBooking.execute(getUser(res), key, id);
    res.status(result.status).json(result.body);
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    const { id } = bookingIdParams.parse(req.params);
    res.json({ booking: await this.useCases.cancelBooking.execute(getUser(res), id) });
  };

  get = async (req: Request, res: Response): Promise<void> => {
    const { id } = bookingIdParams.parse(req.params);
    res.json({ booking: await this.useCases.getBooking.execute(getUser(res).userId, id) });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const { limit, offset } = listSchema.parse(req.query);
    res.json({ bookings: await this.useCases.listMyBookings.execute(getUser(res).userId, limit, offset), limit, offset });
  };
}
