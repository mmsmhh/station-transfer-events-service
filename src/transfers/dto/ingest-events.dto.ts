import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';

import { CreateTransferEventDto } from './create-transfer-event.dto';

export class IngestEventsDto {
  @ApiProperty({
    type: () => [CreateTransferEventDto],
    description: 'Batch of transfer events. Max 1000 per request.',
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => CreateTransferEventDto)
  events!: CreateTransferEventDto[];
}
