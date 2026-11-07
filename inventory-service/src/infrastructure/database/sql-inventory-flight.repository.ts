import { EntityManager } from 'typeorm';
import { InventoryFlight } from '../../domain/flight-seat';
import { InventoryFlightRepository } from '../../domain/repositories';

interface FlightRow {
  flight_id: string;
  status: string;
  departure_at: Date;
}

export class SqlInventoryFlightRepository implements InventoryFlightRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(flightId: string): Promise<InventoryFlight | null> {
    const rows: FlightRow[] = await this.manager.query(`SELECT * FROM inventory_flights WHERE flight_id = $1`, [flightId]);
    if (!rows.length) return null;
    return { flightId: rows[0].flight_id, status: rows[0].status as InventoryFlight['status'], departureAt: rows[0].departure_at };
  }

  async upsert(flight: InventoryFlight): Promise<void> {
    await this.manager.query(
      `INSERT INTO inventory_flights (flight_id, status, departure_at) VALUES ($1, $2, $3)
       ON CONFLICT (flight_id) DO UPDATE SET status = EXCLUDED.status, departure_at = EXCLUDED.departure_at`,
      [flight.flightId, flight.status, flight.departureAt],
    );
  }
}
