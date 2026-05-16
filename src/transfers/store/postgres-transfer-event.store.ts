import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { TransferEventEntity } from '../entities/transfer-event.entity';
import { StationSummary, TransferEventInput, TransferEventStore } from './transfer-event.store';

@Injectable()
export class PostgresTransferEventStore implements TransferEventStore {
  constructor(
    @InjectRepository(TransferEventEntity)
    private readonly transferEventRepository: Repository<TransferEventEntity>,
  ) {}

  async insertBatch(events: TransferEventInput[]): Promise<string[]> {
    if (events.length === 0) return [];

    const result = await this.transferEventRepository
      .createQueryBuilder()
      .insert()
      .into(TransferEventEntity)
      .values(
        events.map((event) => ({
          event_id: event.event_id,
          station_id: event.station_id,
          amount: event.amount.toString(),
          status: event.status,
          created_at: event.created_at,
        })),
      )
      .orIgnore()
      .returning('event_id')
      .execute();

    const inserted = (result.raw ?? []) as Array<{ event_id: string }>;

    return inserted.map((row) => row.event_id);
  }

  async getStationSummary(stationId: string): Promise<StationSummary> {
    const row = await this.transferEventRepository
      .createQueryBuilder('event')
      .select('COUNT(*)', 'events_count')
      .addSelect(
        `COALESCE(SUM(event.amount) FILTER (WHERE event.status = 'approved'), 0)`,
        'total_approved_amount',
      )
      .where('event.station_id = :stationId', { stationId })
      .getRawOne<{ events_count: string; total_approved_amount: string }>();

    return {
      events_count: Number(row?.events_count ?? 0),
      total_approved_amount: Number(row?.total_approved_amount ?? 0),
    };
  }
}
