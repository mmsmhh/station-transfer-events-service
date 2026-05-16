import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

import { IngestEventsDto } from '../dto/ingest-events.dto';
import { IngestResultDto } from '../dto/ingest-result.dto';
import { TransfersService } from '../services/transfers.service';

@ApiTags('transfers')
@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Ingest a batch of transfer events',
    description:
      'Idempotent by event_id. Concurrent requests with overlapping event_ids will not double-insert. Returns counts of new vs duplicate events.',
  })
  @ApiOkResponse({ description: 'Batch processed.', type: IngestResultDto })
  @ApiBadRequestResponse({
    description: 'Validation failed (missing/invalid fields or batch too large).',
  })
  ingest(@Body() body: IngestEventsDto): Promise<IngestResultDto> {
    return this.transfersService.ingest(body);
  }
}
