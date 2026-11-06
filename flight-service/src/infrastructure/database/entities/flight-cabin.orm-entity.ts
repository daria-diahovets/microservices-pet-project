import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('flight_cabins')
export class FlightCabinOrmEntity {
  @PrimaryColumn({ name: 'flight_id', type: 'uuid' })
  flightId!: string;

  @PrimaryColumn({ name: 'fare_class', type: 'varchar', length: 20 })
  fareClass!: string;

  @Column({ name: 'first_row', type: 'int' })
  firstRow!: number;

  @Column({ name: 'last_row', type: 'int' })
  lastRow!: number;

  @Column({ name: 'seat_letters', type: 'varchar', length: 10 })
  seatLetters!: string;

  @Column({ name: 'price_amount', type: 'int' })
  priceAmount!: number;

  @Column({ name: 'price_currency', type: 'char', length: 3 })
  priceCurrency!: string;
}
