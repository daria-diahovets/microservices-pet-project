import { createLogger } from '@pet/common';
import { CreateFlight, CreateFlightInput } from '../../application/create-flight';
import { FlightAlreadyExistsError } from '../../domain/errors';
import { createDataSource } from './data-source';
import { HOT_ROUTE, SEED_AIRPORTS, SEED_ROUTES, SeedRoute } from './seed-data';
import { TypeOrmUnitOfWork } from './typeorm-unit-of-work';

const DAY_MS = 24 * 60 * 60 * 1000;

function toFlightInput(route: SeedRoute, day: number): CreateFlightInput {
  const today = new Date();
  const midnightUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const departureAt = new Date(midnightUtc + day * DAY_MS + route.departureHourUtc * 60 * 60 * 1000);
  const arrivalAt = new Date(departureAt.getTime() + route.durationMinutes * 60 * 1000);

  const economyPrice = 6_000 + route.durationMinutes * 80;

  return {
    flightNumber: route.flightNumber,
    airlineCode: route.flightNumber.slice(0, 2),
    origin: route.origin,
    destination: route.destination,
    departureAt,
    arrivalAt,
    cabins: [
      { fareClass: 'BUSINESS', firstRow: 1, lastRow: 3, seatLetters: 'ACDF', price: { amount: economyPrice * 3, currency: 'USD' } },
      { fareClass: 'ECONOMY', firstRow: 4, lastRow: 31, seatLetters: 'ABCDEF', price: { amount: economyPrice, currency: 'USD' } },
    ],
    amenities: {
      baggageKg: 23,
      carryOnKg: 10,
      mealIncluded: route.durationMinutes >= 120,
      wifi: route.durationMinutes >= 240,
    },
  };
}

function returnNumber(flightNumber: string): string {
  const digits = flightNumber.slice(2);
  const next = String((Number(digits) + 1) % 10000).padStart(digits.length, '0');
  return flightNumber.slice(0, 2) + next;
}

function hotFlightInput(): CreateFlightInput {
  const input = toFlightInput(HOT_ROUTE, 1);
  input.cabins = [{ fareClass: 'ECONOMY', firstRow: 1, lastRow: 30, seatLetters: 'ABCDEF', price: input.cabins[1].price }];
  return input;
}

async function seed(): Promise<void> {
  const logger = createLogger('flight-service-seed');
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  const dataSource = createDataSource(process.env.DATABASE_URL);
  await dataSource.initialize();

  for (const a of SEED_AIRPORTS) {
    await dataSource.query(
      `INSERT INTO airports (code, name, city, country, timezone) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (code) DO NOTHING`,
      [a.code, a.name, a.city, a.country, a.timezone],
    );
  }
  logger.info({ count: SEED_AIRPORTS.length }, 'Airports ready');

  const createFlight = new CreateFlight(new TypeOrmUnitOfWork(dataSource));
  const days = Number(process.env.SEED_DAYS ?? 30);
  const inputs = [hotFlightInput()];
  for (const route of SEED_ROUTES) {
    const back: SeedRoute = { ...route, origin: route.destination, destination: route.origin, flightNumber: returnNumber(route.flightNumber) };
    for (let day = 1; day <= days; day++) inputs.push(toFlightInput(route, day), toFlightInput(back, day));
  }

  let created = 0;
  let skipped = 0;
  for (const input of inputs) {
    try {
      await createFlight.execute(input);
      created++;
    } catch (err) {
      if (!(err instanceof FlightAlreadyExistsError)) throw err;
      skipped++;
    }
  }
  logger.info({ created, skipped }, 'Flights ready');

  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('Seed failed', err);
  process.exit(1);
});
