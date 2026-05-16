export interface TransferEventInput {
  event_id: string;
  station_id: string;
  amount: number;
  status: string;
  created_at: Date;
}

export interface StationSummary {
  events_count: number;
  total_approved_amount: number;
}

export const TRANSFER_EVENT_STORE = Symbol('TRANSFER_EVENT_STORE');

export interface TransferEventStore {
  insertBatch(events: TransferEventInput[]): Promise<string[]>;
  getStationSummary(stationId: string): Promise<StationSummary>;
}
