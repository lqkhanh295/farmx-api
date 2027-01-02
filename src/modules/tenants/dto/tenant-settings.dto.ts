import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsNumber, IsOptional, Max, Min } from 'class-validator';

export class UpdateTenantSettingsDto {
  @ApiPropertyOptional({
    example: 2.0,
    description: 'Ngưỡng % chồng lấn thửa đất cho phép (mặc định 2.00%)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  overlapTolerancePct?: number;

  @ApiPropertyOptional({
    example: 0.8,
    description: 'Ngưỡng điểm similarity() tiếng Việt cảnh báo trùng nông hộ (0.500 - 1.000)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0.5)
  @Max(1)
  fuzzyDedupThreshold?: number;
}
