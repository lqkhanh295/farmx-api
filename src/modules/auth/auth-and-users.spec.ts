import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { RoleCode } from '../../common/auth/auth.types.js';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import type { RedisService } from '../../common/redis/redis.service.js';
import { AuthService } from './auth.service.js';
import { UsersService } from '../users/users.service.js';

describe('AuthService (JWT Login, Lockout 5 Attempts & Refresh Rotation)', () => {
  const config = {
    get: vi.fn((_k: string, fallback?: string) => fallback ?? 'secret'),
  } as unknown as ConfigService;

  it('issues JWT access & refresh tokens and stores refresh key in Redis', async () => {
    const hash = await bcrypt.hash('Secret@123', 4);
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([
          {
            id: 'u-1',
            tenant_id: 't-1',
            username: 'admin',
            phone: '0909000111',
            email: 'admin@nafoods.vn',
            password_hash: hash,
            full_name: 'Admin',
            failed_attempts: 0,
            locked_until: null,
            consent_nd13: true,
            status: 'ACTIVE',
          },
        ])
        .mockResolvedValueOnce([
          { code: RoleCode.COMPANY_ADMIN, permissions: { 'users:write': true } },
        ]),
      $executeRaw: vi.fn(),
    } as unknown as PrismaService;
    const redis = { set: vi.fn(), get: vi.fn(), del: vi.fn() } as unknown as RedisService;
    const jwt = {
      signAsync: vi.fn().mockResolvedValueOnce('access-jwt').mockResolvedValueOnce('refresh-jwt'),
    } as unknown as JwtService;

    const service = new AuthService(prisma, redis, jwt, config);
    const result = await service.login({ identifier: 'admin', password: 'Secret@123' });

    expect(result.accessToken).toBe('access-jwt');
    expect(result.refreshToken).toBe('refresh-jwt');
    expect(result.user.roles).toEqual([RoleCode.COMPANY_ADMIN]);
    expect(redis.set).toHaveBeenCalledTimes(1);
  });

  it('locks account on 5th consecutive failed password attempt', async () => {
    const hash = await bcrypt.hash('Correct@123', 4);
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce([
        {
          id: 'u-2',
          tenant_id: 't-1',
          username: 'cbvt',
          phone: null,
          email: null,
          password_hash: hash,
          full_name: 'CBVT',
          failed_attempts: 4,
          locked_until: null,
          consent_nd13: true,
          status: 'ACTIVE',
        },
      ]),
      $executeRaw: vi.fn().mockResolvedValue(1),
    } as unknown as PrismaService;
    const redis = { set: vi.fn() } as unknown as RedisService;
    const jwt = { signAsync: vi.fn() } as unknown as JwtService;

    const service = new AuthService(prisma, redis, jwt, config);
    await expect(
      service.login({ identifier: 'cbvt', password: 'WrongPassword' }),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects revoked refresh token on rotation', async () => {
    const prisma = { $queryRaw: vi.fn() } as unknown as PrismaService;
    const redis = { get: vi.fn().mockResolvedValue(null), del: vi.fn() } as unknown as RedisService;
    const jwt = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: 'u-1',
        tenantId: 't-1',
        type: 'refresh',
        jti: 'jti-1',
      }),
    } as unknown as JwtService;

    const service = new AuthService(prisma, redis, jwt, config);
    await expect(service.refresh('revoked-token')).rejects.toThrow(UnauthorizedException);
  });
});

describe('UsersService (CRUD, Lock/Unlock & Password Reset)', () => {
  it('hashes password on create & resets failed_attempts on resetPassword', async () => {
    const safeUser = {
      id: 'u-9',
      tenant_id: 't-1',
      org_unit_id: null,
      username: 'newuser',
      phone: '0911222333',
      email: 'new@nafoods.vn',
      full_name: 'New User',
      status: 'ACTIVE',
      consent_nd13: false,
      failed_attempts: 0,
      locked_until: null,
      version: 1,
      created_at: new Date(),
      updated_at: new Date(),
    };
    const tx = {
      $queryRaw: vi.fn().mockResolvedValueOnce([safeUser]),
      $executeRaw: vi.fn(),
    };
    const prisma = {
      $transaction: vi.fn(async (cb: (client: typeof tx) => Promise<unknown>) => cb(tx)),
      $executeRaw: vi.fn().mockResolvedValueOnce(1),
    } as unknown as PrismaService;

    const service = new UsersService(prisma);
    const created = await service.create('t-1', {
      fullName: 'New User',
      username: 'newuser',
      phone: '0911222333',
      email: 'new@nafoods.vn',
      password: 'Password@123',
    });
    expect(created.username).toBe('newuser');
    expect('password_hash' in created).toBe(false);

    const reset = await service.resetPassword('t-1', 'u-9', { newPassword: 'NewPass@456' });
    expect(reset).toEqual({ id: 'u-9', reset: true });
  });
});
