import { BadRequestException, HttpException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import type { RedisService } from '../../common/redis/redis.service.js';
import type { AuthService } from './auth.service.js';
import {
  OTP_TTL_SECONDS,
  OtpService,
  normalizeVnPhone,
} from './otp.service.js';

describe('OtpService (Redis OTP 5m, Rate Limit 3/15m & ND13 Consent)', () => {
  const config = {
    get: vi.fn((key: string) => (key === 'NODE_ENV' ? 'test' : undefined)),
  } as unknown as ConfigService;

  const sampleUser = {
    id: 'u-grower',
    tenant_id: 't-1',
    username: null,
    phone: '0912345678',
    email: null,
    password_hash: null,
    full_name: 'Nguyễn Văn An',
    failed_attempts: 0,
    locked_until: null,
    consent_nd13: false,
    status: 'ACTIVE',
  };

  it('stores 6-digit OTP in Redis (TTL 300s) and enforces 429 after 3 requests/15m', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([sampleUser]),
    } as unknown as PrismaService;
    const redis = {
      get: vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce('3'),
      set: vi.fn(),
      del: vi.fn(),
    } as unknown as RedisService;
    const authService = { issueTokenPair: vi.fn() } as unknown as AuthService;

    const service = new OtpService(prisma, redis, authService, config);
    expect(normalizeVnPhone('+84912345678')).toBe('0912345678');

    const sent = await service.requestOtp({ phone: '+84912345678' });
    expect(sent.sent).toBe(true);
    expect(sent.expiresInSeconds).toBe(OTP_TTL_SECONDS);
    expect(sent.devOtp).toMatch(/^\d{6}$/);
    expect(redis.set).toHaveBeenCalledWith(
      'auth:otp:code:0912345678',
      sent.devOtp,
      OTP_TTL_SECONDS,
    );

    await expect(service.requestOtp({ phone: '0912345678' })).rejects.toThrow(
      HttpException,
    );
  });

  it('verifies OTP, flags consentNd13Required=true, and rejects invalid OTP', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValue([sampleUser]),
    } as unknown as PrismaService;
    const redis = {
      get: vi
        .fn()
        .mockResolvedValueOnce('654321')
        .mockResolvedValueOnce('0')
        .mockResolvedValueOnce('654321')
        .mockResolvedValueOnce('0'),
      set: vi.fn(),
      del: vi.fn(),
    } as unknown as RedisService;
    const authService = {
      issueTokenPair: vi.fn().mockResolvedValue({
        accessToken: 'at',
        refreshToken: 'rt',
      }),
    } as unknown as AuthService;

    const service = new OtpService(prisma, redis, authService, config);
    await expect(
      service.verifyOtp({ phone: '0912345678', otp: '000000' }),
    ).rejects.toThrow(UnauthorizedException);

    const verified = await service.verifyOtp({
      phone: '0912345678',
      otp: '654321',
    });
    expect(verified.accessToken).toBe('at');
    expect(verified.consentNd13Required).toBe(true);
  });

  it('records ND13 consent timestamp and rejects false acceptance', async () => {
    const consentAt = new Date('2027-01-02T10:00:00Z');
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce([
        { id: 'u-grower', consent_nd13: true, consent_at: consentAt },
      ]),
    } as unknown as PrismaService;
    const redis = {} as unknown as RedisService;
    const authService = {} as unknown as AuthService;

    const service = new OtpService(prisma, redis, authService, config);
    await expect(
      service.acceptConsentNd13('u-grower', 't-1', false),
    ).rejects.toThrow(BadRequestException);

    const result = await service.acceptConsentNd13('u-grower', 't-1', true);
    expect(result).toEqual({
      userId: 'u-grower',
      consentNd13: true,
      consentAt,
    });
  });
});
