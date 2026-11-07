import { EntityManager } from 'typeorm';
import { FareClass, FlightSeat, Price, SeatStatus } from '../../domain/flight-seat';
import { AvailableCount, ReleasedSeat, SeatRef, SeatRepository } from '../../domain/repositories';

interface SeatRow {
  flight_id: string;
  seat_no: string;
  fare_class: string;
  price_amount: number;
  price_currency: string;
  status: string;
  held_by: string | null;
  hold_expires_at: Date | null;
  version: number;
}

function toDomain(row: SeatRow): FlightSeat {
  return {
    flightId: row.flight_id,
    seatNo: row.seat_no,
    fareClass: row.fare_class as FareClass,
    price: { amount: row.price_amount, currency: row.price_currency },
    status: row.status as SeatStatus,
    heldBy: row.held_by,
    holdExpiresAt: row.hold_expires_at,
    version: row.version,
  };
}

function returnedRows<T>(result: unknown): T[] {
  return (result as [T[], number])[0];
}

export class SqlSeatRepository implements SeatRepository {
  constructor(private readonly manager: EntityManager) {}

  async findByFlight(flightId: string, day: string): Promise<FlightSeat[]> {
    const rows: SeatRow[] = await this.manager.query(
      `SELECT * FROM flight_seats WHERE flight_id = $1 AND departure_date = $2 ORDER BY length(seat_no), seat_no`,
      [flightId, day],
    );
    return rows.map(toDomain);
  }

  async findOwnedBy(flightId: string, day: string, bookingId: string): Promise<FlightSeat | null> {
    const rows: SeatRow[] = await this.manager.query(
      `SELECT * FROM flight_seats WHERE flight_id = $1 AND departure_date = $2 AND held_by = $3 AND status IN ('HELD', 'SOLD')`,
      [flightId, day, bookingId],
    );
    return rows.length ? toDomain(rows[0]) : null;
  }

  async createMany(day: string, seats: Omit<FlightSeat, 'version'>[]): Promise<void> {
    if (seats.length === 0) return;
    const values: unknown[] = [];
    const placeholders = seats.map((s, i) => {
      values.push(s.flightId, day, s.seatNo, s.fareClass, s.price.amount, s.price.currency);
      const p = i * 6;
      return `($${p + 1}, $${p + 2}, $${p + 3}, $${p + 4}, $${p + 5}, $${p + 6}, 'AVAILABLE')`;
    });
    await this.manager.query(
      `INSERT INTO flight_seats (flight_id, departure_date, seat_no, fare_class, price_amount, price_currency, status)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (flight_id, departure_date, seat_no) DO NOTHING`,
      values,
    );
  }

  async updatePrice(flightId: string, day: string, fareClass: FareClass, price: Price): Promise<void> {
    await this.manager.query(
      `UPDATE flight_seats SET price_amount = $4, price_currency = $5, updated_at = now()
       WHERE flight_id = $1 AND departure_date = $2 AND fare_class = $3`,
      [flightId, day, fareClass, price.amount, price.currency],
    );
  }

  async tryHold(seat: SeatRef, fareClass: FareClass, bookingId: string, expiresAt: Date, now: Date): Promise<FlightSeat | null> {
    const result = await this.manager.query(
      `UPDATE flight_seats
       SET status = 'HELD', held_by = $5, hold_expires_at = $6, version = version + 1, updated_at = now()
       WHERE flight_id = $1 AND departure_date = $2 AND seat_no = $3 AND fare_class = $4
         AND (status = 'AVAILABLE' OR (status = 'HELD' AND hold_expires_at < $7))
       RETURNING *`,
      [seat.flightId, seat.day, seat.seatNo, fareClass, bookingId, expiresAt, now],
    );
    const rows = returnedRows<SeatRow>(result);
    return rows.length ? toDomain(rows[0]) : null;
  }

  async tryHoldAnyInClass(flightId: string, day: string, fareClass: FareClass, bookingId: string, expiresAt: Date, now: Date): Promise<FlightSeat | null> {
    const result = await this.manager.query(
      `WITH candidate AS (
         SELECT flight_id, departure_date, seat_no FROM flight_seats
         WHERE flight_id = $1 AND departure_date = $2 AND fare_class = $3
           AND (status = 'AVAILABLE' OR (status = 'HELD' AND hold_expires_at < $6))
         ORDER BY length(seat_no), seat_no
         LIMIT 1
         FOR UPDATE SKIP LOCKED
       )
       UPDATE flight_seats s
       SET status = 'HELD', held_by = $4, hold_expires_at = $5, version = s.version + 1, updated_at = now()
       FROM candidate c
       WHERE s.flight_id = c.flight_id AND s.departure_date = c.departure_date AND s.seat_no = c.seat_no
       RETURNING s.*`,
      [flightId, day, fareClass, bookingId, expiresAt, now],
    );
    const rows = returnedRows<SeatRow>(result);
    return rows.length ? toDomain(rows[0]) : null;
  }

  async extendHold(seat: SeatRef, bookingId: string, expiresAt: Date): Promise<boolean> {
    const result = await this.manager.query(
      `UPDATE flight_seats SET hold_expires_at = $5, version = version + 1, updated_at = now()
       WHERE flight_id = $1 AND departure_date = $2 AND seat_no = $3 AND held_by = $4 AND status = 'HELD'
       RETURNING seat_no`,
      [seat.flightId, seat.day, seat.seatNo, bookingId, expiresAt],
    );
    return returnedRows(result).length === 1;
  }

  async confirm(seat: SeatRef, bookingId: string): Promise<boolean> {
    const result = await this.manager.query(
      `UPDATE flight_seats SET status = 'SOLD', hold_expires_at = NULL, version = version + 1, updated_at = now()
       WHERE flight_id = $1 AND departure_date = $2 AND seat_no = $3 AND held_by = $4 AND status IN ('HELD', 'SOLD')
       RETURNING seat_no`,
      [seat.flightId, seat.day, seat.seatNo, bookingId],
    );
    return returnedRows(result).length === 1;
  }

  async release(seat: SeatRef, bookingId: string): Promise<FareClass | null> {
    const result = await this.manager.query(
      `UPDATE flight_seats SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = version + 1, updated_at = now()
       WHERE flight_id = $1 AND departure_date = $2 AND seat_no = $3 AND held_by = $4 AND status IN ('HELD', 'SOLD')
       RETURNING fare_class`,
      [seat.flightId, seat.day, seat.seatNo, bookingId],
    );
    const rows = returnedRows<{ fare_class: FareClass }>(result);
    return rows.length ? rows[0].fare_class : null;
  }

  async reclaim(seat: SeatRef, bookingId: string, now: Date): Promise<{ tookFreeSeat: boolean } | null> {
    const result = await this.manager.query(
      `WITH old AS (
         SELECT flight_id, departure_date, seat_no, held_by FROM flight_seats
         WHERE flight_id = $1 AND departure_date = $2 AND seat_no = $3
           AND (status = 'AVAILABLE' OR (status = 'HELD' AND hold_expires_at < $5) OR (held_by = $4 AND status IN ('HELD', 'SOLD')))
         FOR UPDATE
       )
       UPDATE flight_seats s
       SET status = 'SOLD', held_by = $4, hold_expires_at = NULL, version = s.version + 1, updated_at = now()
       FROM old
       WHERE s.flight_id = old.flight_id AND s.departure_date = old.departure_date AND s.seat_no = old.seat_no
       RETURNING old.held_by AS previous_holder`,
      [seat.flightId, seat.day, seat.seatNo, bookingId, now],
    );
    const rows = returnedRows<{ previous_holder: string | null }>(result);
    if (!rows.length) return null;
    return { tookFreeSeat: rows[0].previous_holder !== bookingId };
  }

  async releaseExpired(now: Date, limit: number): Promise<ReleasedSeat[]> {
    const result = await this.manager.query(
      `WITH expired AS (
         SELECT flight_id, departure_date, seat_no, held_by FROM flight_seats
         WHERE status = 'HELD' AND hold_expires_at < $1
         LIMIT $2
         FOR UPDATE SKIP LOCKED
       )
       UPDATE flight_seats s
       SET status = 'AVAILABLE', held_by = NULL, hold_expires_at = NULL, version = s.version + 1, updated_at = now()
       FROM expired e
       WHERE s.flight_id = e.flight_id AND s.departure_date = e.departure_date AND s.seat_no = e.seat_no
       RETURNING e.flight_id, e.seat_no, e.held_by, s.fare_class`,
      [now, limit],
    );
    return returnedRows<{ flight_id: string; seat_no: string; held_by: string; fare_class: FareClass }>(result).map((r) => ({
      flightId: r.flight_id,
      seatNo: r.seat_no,
      bookingId: r.held_by,
      fareClass: r.fare_class,
    }));
  }

  async countAvailable(now: Date): Promise<AvailableCount[]> {
    const rows: { flight_id: string; fare_class: FareClass; available: number }[] = await this.manager.query(
      `SELECT s.flight_id, s.fare_class,
              count(*) FILTER (WHERE s.status = 'AVAILABLE' OR (s.status = 'HELD' AND s.hold_expires_at < $1))::int AS available
       FROM flight_seats s
       JOIN inventory_flights f ON f.flight_id = s.flight_id
       WHERE f.status = 'SCHEDULED' AND f.departure_at > $1 AND s.departure_date >= $1::date
       GROUP BY s.flight_id, s.fare_class`,
      [now],
    );
    return rows.map((r) => ({ flightId: r.flight_id, fareClass: r.fare_class, available: r.available }));
  }
}
