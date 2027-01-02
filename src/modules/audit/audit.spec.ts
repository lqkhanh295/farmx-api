import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { RoleCode } from '../../common/auth/auth.types.js';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { AuditInterceptor } from './audit.interceptor.js';
import { AuditService, sanitizeAuditData } from './audit.service.js';

describe('AuditInterceptor & AuditService', () => {
  it('redacts sensitive secrets/PII before writing JSONB audit payloads', () => {
    const cleaned = sanitizeAuditData({
      username: 'admin',
      password: 'plain-secret',
      nested: { national_id_enc: 'enc', refreshToken: 'tok' },
    });
    expect(cleaned).toEqual({
      username: 'admin',
      password: '[REDACTED]',
      nested: { national_id_enc: '[REDACTED]', refreshToken: '[REDACTED]' },
    });
  });

  it('propagates X-Correlation-ID and records audit log on POST/PATCH writes', async () => {
    const reflector = { getAllAndOverride: vi.fn(() => undefined) } as unknown as Reflector;
    const auditService = { record: vi.fn().mockResolvedValue(undefined) } as unknown as AuditService;
    const interceptor = new AuditInterceptor(reflector, auditService);

    const setHeader = vi.fn();
    const req = {
      method: 'PATCH',
      originalUrl: '/api/v1/tenants/settings',
      ip: '127.0.0.1',
      headers: { 'x-correlation-id': 'corr-123' },
      body: { overlapTolerancePct: 3.0 },
      params: {},
      user: {
        id: '11111111-1111-1111-1111-111111111111',
        tenantId: '22222222-2222-2222-2222-222222222222',
        roles: [RoleCode.COMPANY_ADMIN],
        permissions: [],
      },
    };
    const ctx = {
      getType: () => 'http',
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => ({ setHeader }),
      }),
    } as unknown as ExecutionContext;

    const output = await firstValueFrom(
      interceptor.intercept(ctx, {
        handle: () => of({ overlapTolerancePct: 3.0 }),
      }),
    );

    expect(output).toEqual({ overlapTolerancePct: 3.0 });
    expect(setHeader).toHaveBeenCalledWith('X-Correlation-ID', 'corr-123');
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: '22222222-2222-2222-2222-222222222222',
        action: 'PATCH',
        entityName: 'tenants',
        correlationId: 'corr-123',
      }),
    );
  });

  it('queries paginated audit_logs with entityName and date-range filters', async () => {
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([{ id: 'log-1', entity_name: 'org_units', action: 'POST' }])
        .mockResolvedValueOnce([{ total: 1n }]),
    } as unknown as PrismaService;

    const service = new AuditService(prisma);
    const res = await service.queryLogs('22222222-2222-2222-2222-222222222222', {
      page: 1,
      limit: 20,
      entityName: 'org_units',
      from: '2027-01-01T00:00:00Z',
      to: '2027-01-31T23:59:59Z',
    });

    expect(res.total).toBe(1);
    expect(res.items).toHaveLength(1);
  });
});
