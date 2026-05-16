import { ApiProperty } from '@nestjs/swagger';
import { IsISO8601, IsNotEmpty, IsNumber, IsString, MaxLength, Min } from 'class-validator';

export class CreateTransferEventDto {
  @ApiProperty({ example: 'evt_001', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  event_id!: string;

  @ApiProperty({ example: 'S1', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  station_id!: string;

  @ApiProperty({ example: 100.5, minimum: 0 })
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  amount!: number;

  @ApiProperty({
    example: 'approved',
    description: 'Free-form. Only "approved" counts toward total_approved_amount.',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  status!: string;

  @ApiProperty({ example: '2026-02-19T10:00:00Z', format: 'date-time' })
  @IsISO8601({ strict: true })
  created_at!: string;
}
