import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';

import { CreateTransferEventDto } from './create-transfer-event.dto';

export class IngestEventsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(1000)
  @ValidateNested({ each: true })
  @Type(() => CreateTransferEventDto)
  events!: CreateTransferEventDto[];
}
