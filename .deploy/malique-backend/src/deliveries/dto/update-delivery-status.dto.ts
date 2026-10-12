import { IsString, IsOptional } from 'class-validator';

export class UpdateDeliveryStatusDto {
  @IsString()
  status: string;

  @IsOptional()
  @IsString()
  riderNote?: string;

  @IsOptional()
  @IsString()
  failureReason?: string;
}
