import { Inject, Injectable } from '@nestjs/common';

import { StationSummaryDto } from '../dto/station-summary.dto';
import { TRANSFER_EVENT_STORE, TransferEventStore } from '../store/transfer-event.store';

@Injectable()
export class StationsService {
  constructor(
    @Inject(TRANSFER_EVENT_STORE)
    private readonly transferEventStore: TransferEventStore,
  ) {}

  async getSummary(stationId: string): Promise<StationSummaryDto> {
    const summary = await this.transferEventStore.getStationSummary(stationId);

    return {
      station_id: stationId,
      total_approved_amount: summary.total_approved_amount,
      events_count: summary.events_count,
    };
  }
}
