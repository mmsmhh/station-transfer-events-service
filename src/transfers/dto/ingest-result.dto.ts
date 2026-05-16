import { ApiProperty } from '@nestjs/swagger';

export class IngestResultDto {
  @ApiProperty({ example: 7, description: 'Number of new rows written.' })
  inserted!: number;

  @ApiProperty({
    example: 3,
    description:
      'Events skipped because their event_id already existed (or appeared twice in the batch).',
  })
  duplicates!: number;
}
