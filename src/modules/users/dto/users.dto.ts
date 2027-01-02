import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { RoleCode, ScopeLevel } from '../../../common/auth/auth.types.js';

export class CreateUserDto {
  @ApiProperty({ example: 'Nguyễn Văn Quản Lý' })
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @ApiPropertyOptional({ example: 'cbvt_dlk01' })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiPropertyOptional({ example: '0912345678' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ example: 'cbvt@nafoods.vn' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: 'TempPass@123' })
  @IsString()
  @MinLength(6)
  password!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiPropertyOptional({ enum: RoleCode })
  @IsOptional()
  @IsEnum(RoleCode)
  roleCode?: RoleCode;

  @ApiPropertyOptional({ enum: ScopeLevel })
  @IsOptional()
  @IsEnum(ScopeLevel)
  scopeLevel?: ScopeLevel;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  orgUnitIds?: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  coopId?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  orgUnitId?: string;

  @ApiProperty({ example: 1, description: 'Optimistic locking version' })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version!: number;
}

export class LockUserDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  locked!: boolean;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'NewPass@456' })
  @IsString()
  @MinLength(6)
  newPassword!: string;
}

export class ListUsersQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'LOCKED', 'INACTIVE'] })
  @IsOptional()
  @IsString()
  status?: string;
}
