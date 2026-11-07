import { z } from 'zod';

const fareClass = z.enum(['ECONOMY', 'BUSINESS']);

const money = z.object({
  amount: z.number().int().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
});

const amenities = z.object({
  baggageKg: z.number().int().nonnegative(),
  carryOnKg: z.number().int().nonnegative(),
  mealIncluded: z.boolean(),
  wifi: z.boolean(),
});

export const createFlightSchema = z.object({
  flightNumber: z.string().regex(/^[A-Z0-9]{2}\d{1,4}$/, 'Example: BA1234'),
  airlineCode: z.string().regex(/^[A-Z0-9]{2}$/),
  origin: z.string().length(3),
  destination: z.string().length(3),
  departureAt: z.coerce.date(),
  arrivalAt: z.coerce.date(),
  cabins: z
    .array(
      z.object({
        fareClass,
        firstRow: z.number().int().positive(),
        lastRow: z.number().int().positive(),
        seatLetters: z.string().regex(/^[A-Z]{1,10}$/),
        price: money,
      }),
    )
    .min(1),
  amenities: amenities.default({ baggageKg: 0, carryOnKg: 10, mealIncluded: false, wifi: false }),
});

export const updateFlightSchema = z.object({
  version: z.number().int().positive(),
  departureAt: z.coerce.date().optional(),
  arrivalAt: z.coerce.date().optional(),
  prices: z.array(z.object({ fareClass, price: money })).optional(),
  amenities: amenities.optional(),
});

export const flightIdSchema = z.object({ id: z.uuid() });

export const listFlightsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});
