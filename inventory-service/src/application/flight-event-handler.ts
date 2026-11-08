import { EventEnvelope, Logger } from '@pet/common';
import { departureDay } from '../domain/flight-seat';
import { SeatNumber } from '../domain/seat-number';
import { FlightPayload } from './messages';
import { SeatGate, UnitOfWork } from './ports';

export class FlightEventHandler {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly gate: SeatGate,
    private readonly logger: Logger,
  ) {}

  async handle(envelope: EventEnvelope): Promise<void> {
    const flight = envelope.payload as FlightPayload;
    const inventoryFlight = { flightId: flight.id, status: flight.status, departureAt: new Date(flight.departureAt) };
    const day = departureDay(inventoryFlight);

    const processed = await this.uow.runOnce(envelope.id, envelope.type, async ({ flights, seats }) => {
      await flights.upsert(inventoryFlight);

      if (envelope.type === 'FlightCreated') {
        const newSeats = flight.cabins.flatMap((cabin) =>
          SeatNumber.forCabin(cabin.firstRow, cabin.lastRow, cabin.seatLetters).map((seatNo) => ({
            flightId: flight.id,
            seatNo: seatNo.value,
            fareClass: cabin.fareClass,
            price: cabin.price,
            status: 'AVAILABLE' as const,
            heldBy: null,
            holdExpiresAt: null,
          })),
        );
        await seats.createMany(day, newSeats);
      }

      if (envelope.type === 'FlightUpdated') {
        for (const cabin of flight.cabins) await seats.updatePrice(flight.id, day, cabin.fareClass, cabin.price);
      }
    });

    if (!processed) {
      this.logger.info({ id: envelope.id }, 'Duplicate flight event skipped');
      return;
    }

    if (envelope.type === 'FlightCreated') {
      for (const cabin of flight.cabins) {
        const count = (cabin.lastRow - cabin.firstRow + 1) * cabin.seatLetters.length;
        await this.gate.set(flight.id, cabin.fareClass, count);
      }
    }
    if (envelope.type === 'FlightCancelled') {
      for (const cabin of flight.cabins) await this.gate.set(flight.id, cabin.fareClass, 0);
    }
  }
}
