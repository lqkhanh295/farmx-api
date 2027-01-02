import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export enum OrgUnitType {
  COMPANY = 'COMPANY',
  PROVINCE = 'PROVINCE',
  REGION = 'REGION',
  STATION = 'STATION',
  AREA = 'AREA',
}

export const EXPECTED_PARENT_TYPE: Record<OrgUnitType, OrgUnitType | null> = {
  [OrgUnitType.COMPANY]: null,
  [OrgUnitType.PROVINCE]: OrgUnitType.COMPANY,
  [OrgUnitType.REGION]: OrgUnitType.PROVINCE,
  [OrgUnitType.STATION]: OrgUnitType.REGION,
  [OrgUnitType.AREA]: OrgUnitType.STATION,
};

export class CreateOrgUnitDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'NULL nếu unitType = COMPANY' })
  @IsOptional()
  @IsUUID()
  parentId?: string;

  @ApiProperty({ enum: OrgUnitType, example: OrgUnitType.REGION })
  @IsEnum(OrgUnitType)
  unitType!: OrgUnitType;

  @ApiProperty({ example: 'REG-DLK-01' })
  @IsString()
  @MaxLength(30)
  @Matches(/^[A-Z0-9_-]{2,30}$/, {
    message: 'Mã đơn vị chỉ gồm chữ in hoa, số, dấu gạch ngang/gạch dưới (2-30 ký tự)',
  })
  code!: string;

  @ApiProperty({ example: 'Vùng trồng Đắk Lắk' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: '66', description: 'Mã tỉnh/huyện hành chính' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  adminRegionCode?: string;
}

export class UpdateOrgUnitDto {
  @ApiPropertyOptional({ example: 'Vùng trồng Tây Nguyên' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ example: '66' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  adminRegionCode?: string;

  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}
