import { Controller, Get, Param } from '@nestjs/common';

import { StationSummaryDto } from './dto/station-summary.dto';
import { StationsService } from './stations.service';

@Controller('stations')
export class StationsController {
  constructor(private readonly stationsService: StationsService) {}

  @Get(':station_id/summary')
  getSummary(@Param('station_id') stationId: string): Promise<StationSummaryDto> {
    return this.stationsService.getSummary(stationId);
  }
}
