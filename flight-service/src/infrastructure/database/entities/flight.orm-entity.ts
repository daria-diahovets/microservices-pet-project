import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('flights')
export class FlightOrmEntity {
  @PrimaryColumn('uuid')
  id!: string;

  @Column({ name: 'flight_number', type: 'varchar', length: 10 })
  flightNumber!: string;

  @Column({ name: 'airline_code', type: 'varchar', length: 3 })
  airlineCode!: string;

  @Column({ name: 'origin_code', type: 'char', length: 3 })
  originCode!: string;

  @Column({ name: 'destination_code', type: 'char', length: 3 })
  destinationCode!: string;

  @Column({ name: 'departure_at', type: 'timestamptz' })
  departureAt!: Date;

  @Column({ name: 'arrival_at', type: 'timestamptz' })
  arrivalAt!: Date;

  @Column({ type: 'varchar', length: 20 })
  status!: string;

  @Column({ type: 'jsonb' })
  amenities!: { baggageKg: number; carryOnKg: number; mealIncluded: boolean; wifi: boolean };

  @Column({ type: 'int' })
  version!: number;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
