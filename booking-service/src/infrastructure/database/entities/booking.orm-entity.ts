import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('bookings')
export class BookingOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'varchar', length: 100 })
  userId!: string;

  @Column({ name: 'user_email', type: 'varchar', length: 255 })
  userEmail!: string;

  @Column({ name: 'flight_id', type: 'uuid' })
  flightId!: string;

  @Column({ name: 'flight_number', type: 'varchar', length: 10 })
  flightNumber!: string;

  @Column({ name: 'origin_code', type: 'char', length: 3 })
  originCode!: string;

  @Column({ name: 'destination_code', type: 'char', length: 3 })
  destinationCode!: string;

  @Column({ name: 'departure_at', type: 'timestamptz' })
  departureAt!: Date;

  @Column({ name: 'fare_class', type: 'varchar', length: 20 })
  fareClass!: string;

  @Column({ name: 'requested_seat_no', type: 'varchar', length: 4, nullable: true })
  requestedSeatNo!: string | null;

  @Column({ name: 'seat_no', type: 'varchar', length: 4, nullable: true })
  seatNo!: string | null;

  @Column({ name: 'passenger_name', type: 'varchar', length: 100 })
  passengerName!: string;

  @Column({ name: 'price_amount', type: 'int', nullable: true })
  priceAmount!: number | null;

  @Column({ name: 'price_currency', type: 'char', length: 3, nullable: true })
  priceCurrency!: string | null;

  @Column({ type: 'varchar', length: 20 })
  status!: string;

  @Column({ name: 'hold_expires_at', type: 'timestamptz', nullable: true })
  holdExpiresAt!: Date | null;

  @Column({ name: 'payment_deadline', type: 'timestamptz', nullable: true })
  paymentDeadline!: Date | null;

  @Column({ name: 'payment_id', type: 'uuid', nullable: true })
  paymentId!: string | null;

  @Column({ name: 'payment_session_id', type: 'varchar', length: 100, nullable: true })
  paymentSessionId!: string | null;

  @Column({ name: 'failure_reason', type: 'varchar', length: 100, nullable: true })
  failureReason!: string | null;

  @Column({ type: 'int' })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
