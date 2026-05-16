import { Inject, Injectable, Logger } from '@nestjs/common';

import { IngestEventsDto } from '../dto/ingest-events.dto';
import { IngestResultDto } from '../dto/ingest-result.dto';
import {
  TRANSFER_EVENT_STORE,
  TransferEventInput,
  TransferEventStore,
} from '../store/transfer-event.store';

@Injectable()
export class TransfersService {
  private readonly logger = new Logger(TransfersService.name);

  constructor(
    @Inject(TRANSFER_EVENT_STORE)
    private readonly transferEventStore: TransferEventStore,
  ) {}

  async ingest(dto: IngestEventsDto): Promise<IngestResultDto> {
    const dedupedByEventId = new Map<string, TransferEventInput>();

    for (const event of dto.events) {
      if (dedupedByEventId.has(event.event_id)) continue;

      dedupedByEventId.set(event.event_id, {
        event_id: event.event_id,
        station_id: event.station_id,
        amount: event.amount,
        status: event.status,
        created_at: new Date(event.created_at),
      });
    }

    const insertedIds = await this.transferEventStore.insertBatch(
      Array.from(dedupedByEventId.values()),
    );

    const inserted = insertedIds.length;

    const duplicates = dto.events.length - inserted;

    this.logger.log(
      `ingest batch=${dto.events.length} inserted=${inserted} duplicates=${duplicates}`,
    );

    return { inserted, duplicates };
  }
}
