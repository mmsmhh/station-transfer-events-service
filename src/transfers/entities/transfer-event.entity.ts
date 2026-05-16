import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity('transfer_events')
@Index('idx_transfer_events_station_id', ['station_id'])
export class TransferEventEntity {
  @PrimaryColumn({ type: 'text' })
  event_id!: string;

  @Column({ type: 'text' })
  station_id!: string;

  @Column({ type: 'numeric', precision: 18, scale: 4 })
  amount!: string;

  @Column({ type: 'text' })
  status!: string;

  @Column({ type: 'timestamptz' })
  created_at!: Date;

  @Column({ type: 'timestamptz', default: () => 'NOW()' })
  ingested_at!: Date;
}
