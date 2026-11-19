import { z } from 'zod';

const iata = z.string().regex(/^[A-Za-z]{3}$/).transform((v) => v.toUpperCase());
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format: YYYY-MM-DD');

// GET /search/flights?origin=LHR&destination=CDG&date=2026-12-20&priceMax=20000&airlines=BA,AF&sort=price
export const searchFlightsSchema = z
  .object({
    origin: iata.optional(),
    destination: iata.optional(),
    date: day.optional(),
    dateFrom: day.optional(),
    dateTo: day.optional(),
    priceMin: z.coerce.number().int().nonnegative().optional(),
    priceMax: z.coerce.number().int().nonnegative().optional(),
    airlines: z
      .string()
      .transform((v) => v.split(',').map((a) => a.trim().toUpperCase()))
      .optional(),
    departureHourFrom: z.coerce.number().int().min(0).max(23).optional(),
    departureHourTo: z.coerce.number().int().min(0).max(23).optional(),
    sort: z.enum(['price', 'duration', 'departure']).default('departure'),
    order: z.enum(['asc', 'desc']).default('asc'),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .transform(({ date, ...rest }) => ({ ...rest, dateFrom: rest.dateFrom ?? date, dateTo: rest.dateTo ?? date }));

export const calendarSchema = z.object({
  origin: iata,
  destination: iata,
  dateFrom: day.optional(),
  dateTo: day.optional(),
});

export const suggestSchema = z.object({
  q: z.string().min(1).max(50),
  limit: z.coerce.number().int().min(1).max(20).default(5),
});
