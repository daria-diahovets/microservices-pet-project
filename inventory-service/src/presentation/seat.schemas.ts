import { z } from 'zod';

export const flightIdParams = z.object({ flightId: z.uuid() });
export const seatParams = z.object({ flightId: z.uuid(), seatNo: z.string().regex(/^[1-9]\d{0,2}[A-Za-z]$/) });

export const holdBody = z.object({
  bookingId: z.uuid(),
  fareClass: z.enum(['ECONOMY', 'BUSINESS']),
  seatNo: z.string().optional(),
});

export const bookingBody = z.object({ bookingId: z.uuid() });
