import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth.types.js';
import {
  CurrentUser,
  Public,
} from '../../common/auth/decorators/auth.decorators.js';
import { GeographicScopeGuard } from '../../common/auth/guards/geographic-scope.guard.js';
import { JwtAuthGuard } from '../../common/auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/auth/guards/permissions.guard.js';
import { AuthService } from './auth.service.js';
import { LoginDto, RefreshTokenDto } from './dto/auth.dto.js';
import {
  AcceptConsentNd13Dto,
  RequestOtpDto,
  VerifyOtpDto,
} from './dto/otp.dto.js';
import { OtpService } from './otp.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly otpService: OtpService,
  ) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập Web Console / Portal HTX bằng Email/Username + mật khẩu' })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Public()
  @Post('otp/request')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gửi mã OTP 6 số qua Redis (TTL 5 phút, giới hạn 3 lần / 15 phút)' })
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.otpService.requestOtp(dto);
  }

  @Public()
  @Post('otp/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xác thực OTP 6 số cho Nông hộ/CBVT và kiểm tra trạng thái NĐ 13' })
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.otpService.verifyOtp(dto);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('consent-nd13')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Lưu xác nhận đồng ý Nghị định 13/2023/NĐ-CP cho lần đăng nhập đầu' })
  acceptConsentNd13(
    @CurrentUser() user: AuthUser,
    @Body() dto: AcceptConsentNd13Dto,
  ) {
    return this.otpService.acceptConsentNd13(user.id, user.tenantId, dto.accepted);
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Cấp lại cặp Access/Refresh Token (rotation qua Redis)' })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng xuất và thu hồi Refresh Token trên Redis' })
  logout(@CurrentUser() user: AuthUser, @Body() dto: Partial<RefreshTokenDto>) {
    return this.authService.logout(user.id, dto.refreshToken);
  }

  @UseGuards(JwtAuthGuard, PermissionsGuard, GeographicScopeGuard)
  @ApiBearerAuth()
  @Get('me')
  @ApiOperation({ summary: 'Lấy thông tin tài khoản, vai trò RBAC và phạm vi địa lý hiện tại' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.authService.getMe(user);
  }
}
