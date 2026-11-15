import { z } from 'zod';

export const createBookingSchema = z.object({
  flightId: z.uuid(),
  fareClass: z.enum(['ECONOMY', 'BUSINESS']),
  seatNo: z.string().regex(/^[1-9]\d{0,2}[A-Za-z]$/).optional(),
  passengerName: z.string().min(2).max(100),
});

export const bookingIdParams = z.object({ id: z.uuid() });

export const listSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export const idempotencyKeySchema = z.string().min(8).max(100);
