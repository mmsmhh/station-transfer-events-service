import { IsISO8601, IsNumber, IsString, MaxLength, Min, IsNotEmpty } from 'class-validator';

export class CreateTransferEventDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  event_id!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  station_id!: string;

  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0)
  amount!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  status!: string;

  @IsISO8601({ strict: true })
  created_at!: string;
}
