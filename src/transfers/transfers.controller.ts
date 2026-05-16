import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';

import { IngestEventsDto } from './dto/ingest-events.dto';
import { IngestResultDto } from './dto/ingest-result.dto';
import { TransfersService } from './transfers.service';

@Controller('transfers')
export class TransfersController {
  constructor(private readonly transfersService: TransfersService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  ingest(@Body() body: IngestEventsDto): Promise<IngestResultDto> {
    return this.transfersService.ingest(body);
  }
}
