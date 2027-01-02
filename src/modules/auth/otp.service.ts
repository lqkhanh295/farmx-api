import { randomInt, timingSafeEqual } from 'node:crypto';
import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { RedisService } from '../../common/redis/redis.service.js';
import { AuthService } from './auth.service.js';
import type { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto.js';

export const OTP_TTL_SECONDS = 5 * 60;
export const OTP_RATE_WINDOW_SECONDS = 15 * 60;
export const OTP_MAX_REQUESTS_PER_WINDOW = 3;
export const OTP_MAX_VERIFY_ATTEMPTS = 5;

interface PhoneUserRow {
  id: string;
  tenant_id: string;
  username: string | null;
  phone: string | null;
  email: string | null;
  password_hash: string | null;
  full_name: string;
  failed_attempts: number;
  locked_until: Date | null;
  consent_nd13: boolean;
  status: string;
}

export function normalizeVnPhone(raw: string): string {
  const trimmed = raw.trim();
  return trimmed.startsWith('+84') ? `0${trimmed.slice(3)}` : trimmed;
}

@Injectable()
export class OtpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  async requestOtp(dto: RequestOtpDto) {
    const phone = normalizeVnPhone(dto.phone);
    const user = await this.findActiveUserByPhone(phone, dto.tenantCode);
    if (!user) {
      throw new NotFoundException('Không tìm thấy tài khoản gắn với số điện thoại này');
    }

    const rateKey = this.rateKey(phone);
    const currentCount = Number((await this.redis.get(rateKey)) ?? '0');
    if (currentCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
      throw new HttpException(
        `Vượt quá giới hạn ${OTP_MAX_REQUESTS_PER_WINDOW} lần gửi OTP trong 15 phút. Vui lòng thử lại sau.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const otpCode = String(randomInt(100000, 1000000));
    await Promise.all([
      this.redis.set(this.otpKey(phone), otpCode, OTP_TTL_SECONDS),
      this.redis.del(this.attemptsKey(phone)),
      this.redis.set(rateKey, String(currentCount + 1), OTP_RATE_WINDOW_SECONDS),
    ]);

    const isProd = this.configService.get<string>('NODE_ENV') === 'production';
    return {
      sent: true,
      phone,
      expiresInSeconds: OTP_TTL_SECONDS,
      ...(isProd ? {} : { devOtp: otpCode }),
    };
  }

  async verifyOtp(dto: VerifyOtpDto) {
    const phone = normalizeVnPhone(dto.phone);
    const storedOtp = await this.redis.get(this.otpKey(phone));
    if (!storedOtp) {
      throw new UnauthorizedException('Mã OTP không tồn tại hoặc đã hết hạn');
    }

    const attemptsKey = this.attemptsKey(phone);
    const attempts = Number((await this.redis.get(attemptsKey)) ?? '0');
    if (attempts >= OTP_MAX_VERIFY_ATTEMPTS) {
      await this.redis.del(this.otpKey(phone));
      throw new HttpException(
        'Nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã OTP mới.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const a = Buffer.from(storedOtp, 'utf8');
    const b = Buffer.from(dto.otp, 'utf8');
    const matched = a.length === b.length && timingSafeEqual(a, b);
    if (!matched) {
      const nextAttempts = attempts + 1;
      await this.redis.set(attemptsKey, String(nextAttempts), OTP_TTL_SECONDS);
      if (nextAttempts >= OTP_MAX_VERIFY_ATTEMPTS) {
        await this.redis.del(this.otpKey(phone));
        throw new HttpException(
          'Nhập sai OTP quá 5 lần. Mã OTP đã bị hủy.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
      throw new UnauthorizedException('Mã OTP không chính xác');
    }

    await Promise.all([
      this.redis.del(this.otpKey(phone)),
      this.redis.del(attemptsKey),
    ]);

    const user = await this.findActiveUserByPhone(phone, dto.tenantCode);
    if (!user) {
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }
    if (user.status !== 'ACTIVE') {
      throw new ForbiddenException('Tài khoản đang bị khóa hoặc ngừng hoạt động');
    }

    const tokens = await this.authService.issueTokenPair(user);
    return {
      ...tokens,
      consentNd13Required: !user.consent_nd13,
    };
  }

  async acceptConsentNd13(userId: string, tenantId: string, accepted: boolean) {
    if (!accepted) {
      throw new BadRequestException(
        'Cần xác nhận đồng ý Nghị định 13/2023/NĐ-CP để tiếp tục sử dụng hệ thống',
      );
    }

    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; consent_nd13: boolean; consent_at: Date }>
    >`
      UPDATE users
      SET consent_nd13 = TRUE,
          consent_at = COALESCE(consent_at, NOW()),
          updated_at = NOW()
      WHERE id = ${userId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND is_deleted = FALSE
      RETURNING id, consent_nd13, consent_at
    `;

    if (!rows[0]) {
      throw new NotFoundException('Không tìm thấy tài khoản');
    }

    return {
      userId: rows[0].id,
      consentNd13: rows[0].consent_nd13,
      consentAt: rows[0].consent_at,
    };
  }

  private async findActiveUserByPhone(
    phone: string,
    tenantCode?: string,
  ): Promise<PhoneUserRow | undefined> {
    const rows = tenantCode
      ? await this.prisma.$queryRaw<PhoneUserRow[]>`
          SELECT u.id, u.tenant_id, u.username, u.phone, u.email, u.password_hash,
                 u.full_name, u.failed_attempts, u.locked_until, u.consent_nd13, u.status
          FROM users u
          INNER JOIN tenants t ON t.id = u.tenant_id
          WHERE t.code = ${tenantCode.trim().toUpperCase()}
            AND t.is_deleted = FALSE
            AND u.phone = ${phone}
            AND u.is_deleted = FALSE
          LIMIT 1
        `
      : await this.prisma.$queryRaw<PhoneUserRow[]>`
          SELECT id, tenant_id, username, phone, email, password_hash,
                 full_name, failed_attempts, locked_until, consent_nd13, status
          FROM users
          WHERE phone = ${phone}
            AND is_deleted = FALSE
          LIMIT 1
        `;
    return rows[0];
  }

  private otpKey(phone: string): string {
    return `auth:otp:code:${phone}`;
  }

  private rateKey(phone: string): string {
    return `auth:otp:rate:${phone}`;
  }

  private attemptsKey(phone: string): string {
    return `auth:otp:attempts:${phone}`;
  }
}
