import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('airports')
export class AirportOrmEntity {
  @PrimaryColumn({ type: 'char', length: 3 })
  code!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 100 })
  city!: string;

  @Column({ type: 'varchar', length: 100 })
  country!: string;

  @Column({ type: 'varchar', length: 50 })
  timezone!: string;
}
