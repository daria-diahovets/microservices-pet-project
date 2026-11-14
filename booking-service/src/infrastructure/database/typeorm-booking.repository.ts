import { EntityManager } from 'typeorm';
import { Booking } from '../../domain/booking';
import { BookingRepository } from '../../domain/repositories';
import { bookingToDomain, bookingToOrm } from './booking.mapper';
import { BookingOrmEntity } from './entities/booking.orm-entity';

export class TypeOrmBookingRepository implements BookingRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<Booking | null> {
    const row = await this.manager.findOneBy(BookingOrmEntity, { id });
    return row ? bookingToDomain(row) : null;
  }

  async create(booking: Booking): Promise<void> {
    await this.manager.insert(BookingOrmEntity, bookingToOrm(booking));
  }

  async findManualReview(limit: number): Promise<Booking[]> {
    const rows = await this.manager.find(BookingOrmEntity, { where: { status: 'MANUAL_REVIEW' }, order: { updatedAt: 'ASC' }, take: limit });
    return rows.map(bookingToDomain);
  }

  async update(booking: Booking): Promise<boolean> {
    const { id, version, createdAt, ...changes } = bookingToOrm(booking);
    // Optimistic lock: UPDATE bookings SET ..., version = version + 1 WHERE id = :id AND version = :version
    const result = await this.manager.update(BookingOrmEntity, { id, version }, { ...changes, version: version + 1 });
    if (result.affected !== 1) return false;
    booking.incrementVersion();
    return true;
  }
}
