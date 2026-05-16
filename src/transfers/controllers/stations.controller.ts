import { Controller, Get, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';

import { StationSummaryDto } from '../dto/station-summary.dto';
import { StationsService } from '../services/stations.service';

@ApiTags('stations')
@Controller('stations')
export class StationsController {
  constructor(private readonly stationsService: StationsService) {}

  @Get(':station_id/summary')
  @ApiOperation({
    summary: 'Get reconciliation summary for a station',
    description:
      'Returns events_count across all statuses and total_approved_amount summing only "approved" events. Stations with no recorded events return zeros with HTTP 200 (never 404).',
  })
  @ApiParam({ name: 'station_id', example: 'S1' })
  @ApiOkResponse({ description: 'Summary for the station.', type: StationSummaryDto })
  getSummary(@Param('station_id') stationId: string): Promise<StationSummaryDto> {
    return this.stationsService.getSummary(stationId);
  }
}
