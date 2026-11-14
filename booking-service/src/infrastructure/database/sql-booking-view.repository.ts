import { EntityManager } from 'typeorm';
import { BookingSnapshot } from '../../application/booking-snapshot';
import { BookingListItem, BookingViewRepository } from '../../application/ports';
import { BookingStatus } from '../../domain/booking';

interface ViewRow {
  booking_id: string;
  flight_number: string;
  origin: string;
  destination: string;
  departure_at: Date;
  seat_no: string | null;
  passenger_name: string;
  status: string;
  price_amount: number | null;
  price_currency: string | null;
  updated_at: Date;
}

export class SqlBookingViewRepository implements BookingViewRepository {
  constructor(private readonly manager: EntityManager) {}

  async upsert(s: BookingSnapshot): Promise<void> {
    await this.manager.query(
      `INSERT INTO booking_view (booking_id, user_id, flight_number, origin, destination, departure_at, seat_no,
                                 passenger_name, status, price_amount, price_currency, version, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       ON CONFLICT (booking_id) DO UPDATE SET
         seat_no = EXCLUDED.seat_no, status = EXCLUDED.status, price_amount = EXCLUDED.price_amount,
         price_currency = EXCLUDED.price_currency, version = EXCLUDED.version, updated_at = EXCLUDED.updated_at
       WHERE booking_view.version < EXCLUDED.version`,
      [
        s.bookingId,
        s.userId,
        s.flight.flightNumber,
        s.flight.origin,
        s.flight.destination,
        s.flight.departureAt,
        s.seatNo,
        s.passengerName,
        s.status,
        s.price?.amount ?? null,
        s.price?.currency ?? null,
        s.version,
        s.createdAt,
        s.updatedAt,
      ],
    );
  }

  async truncate(): Promise<void> {
    await this.manager.query(`TRUNCATE booking_view`);
  }

  async findByUser(userId: string, limit: number, offset: number): Promise<BookingListItem[]> {
    const rows: ViewRow[] = await this.manager.query(
      `SELECT * FROM booking_view WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
      [userId, limit, offset],
    );
    return rows.map((r) => ({
      bookingId: r.booking_id,
      flightNumber: r.flight_number,
      origin: r.origin,
      destination: r.destination,
      departureAt: r.departure_at.toISOString(),
      seatNo: r.seat_no,
      passengerName: r.passenger_name,
      status: r.status as BookingStatus,
      price: r.price_amount !== null && r.price_currency !== null ? { amount: r.price_amount, currency: r.price_currency } : null,
      updatedAt: r.updated_at.toISOString(),
    }));
  }
}
