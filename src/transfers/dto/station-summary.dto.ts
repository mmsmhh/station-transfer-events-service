import { ApiProperty } from '@nestjs/swagger';

export class StationSummaryDto {
  @ApiProperty({ example: 'S1' })
  station_id!: string;

  @ApiProperty({
    example: 450.25,
    description:
      'Sum of amount across rows where status = "approved". 0 if station has no approved events.',
  })
  total_approved_amount!: number;

  @ApiProperty({
    example: 12,
    description: 'Count of all stored events for this station across all statuses.',
  })
  events_count!: number;
}
