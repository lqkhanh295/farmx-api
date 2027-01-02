import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: '0912345678', description: 'Số điện thoại Việt Nam (0xxxxxxxxx hoặc +84xxxxxxxxx)' })
  @IsString()
  @Matches(/^(0|\+84)\d{9}$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam',
  })
  phone!: string;

  @ApiPropertyOptional({ example: 'NAFOODS' })
  @IsOptional()
  @IsString()
  tenantCode?: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '0912345678' })
  @IsString()
  @Matches(/^(0|\+84)\d{9}$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam',
  })
  phone!: string;

  @ApiProperty({ example: '123456', description: 'Mã OTP 6 chữ số' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Mã OTP phải gồm đúng 6 chữ số' })
  otp!: string;

  @ApiPropertyOptional({ example: 'NAFOODS' })
  @IsOptional()
  @IsString()
  tenantCode?: string;
}

export class AcceptConsentNd13Dto {
  @ApiProperty({
    example: true,
    description: 'Xác nhận đồng ý xử lý dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP',
  })
  @IsBoolean()
  accepted!: boolean;
}
