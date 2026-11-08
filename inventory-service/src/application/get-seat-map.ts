import { FlightNotFoundError } from '../domain/errors';
import { departureDay, effectiveStatus, FareClass, Price, SeatStatus } from '../domain/flight-seat';
import { UnitOfWork } from './ports';

export interface SeatMapView {
  flightId: string;
  available: Record<string, number>;
  seats: { seatNo: string; fareClass: FareClass; status: SeatStatus; price: Price }[];
}

export class GetSeatMap {
  constructor(private readonly uow: UnitOfWork) {}

  async execute(flightId: string): Promise<SeatMapView> {
    return this.uow.run(async ({ flights, seats }) => {
      const flight = await flights.findById(flightId);
      if (!flight) throw new FlightNotFoundError(flightId);

      const now = new Date();
      const all = await seats.findByFlight(flightId, departureDay(flight));
      const view = all.map((s) => ({ seatNo: s.seatNo, fareClass: s.fareClass, status: effectiveStatus(s, now), price: s.price }));

      const available: Record<string, number> = {};
      for (const seat of view) {
        if (seat.status === 'AVAILABLE') available[seat.fareClass] = (available[seat.fareClass] ?? 0) + 1;
      }
      return { flightId, available, seats: view };
    });
  }
}
