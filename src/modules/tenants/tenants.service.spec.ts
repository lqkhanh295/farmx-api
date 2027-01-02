import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import type { RedisService } from '../../common/redis/redis.service.js';
import {
  TENANT_SETTINGS_CACHE_TTL_SECONDS,
  TenantsService,
} from './tenants.service.js';

describe('TenantsService (Threshold Settings & Redis Cache Invalidation)', () => {
  it('returns cached tenant settings on Redis hit without hitting DB', async () => {
    const cached = {
      tenantId: 't-1',
      code: 'NAFOODS',
      name: 'Nafoods Group',
      overlapTolerancePct: 2.0,
      fuzzyDedupThreshold: 0.8,
    };
    const prisma = { $queryRaw: vi.fn() } as unknown as PrismaService;
    const redis = {
      get: vi.fn().mockResolvedValueOnce(JSON.stringify(cached)),
      set: vi.fn(),
      del: vi.fn(),
    } as unknown as RedisService;

    const service = new TenantsService(prisma, redis);
    const result = await service.getSettings('t-1');
    expect(result).toEqual(cached);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('loads from DB on cache miss, caches in Redis, and invalidates on update', async () => {
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([
          {
            id: 't-1',
            code: 'NAFOODS',
            name: 'Nafoods Group',
            overlap_tolerance_pct: '2.00',
            fuzzy_dedup_threshold: '0.800',
          },
        ])
        .mockResolvedValueOnce([
          {
            id: 't-1',
            code: 'NAFOODS',
            name: 'Nafoods Group',
            overlap_tolerance_pct: '3.50',
            fuzzy_dedup_threshold: '0.850',
          },
        ]),
    } as unknown as PrismaService;
    const redis = {
      get: vi.fn().mockResolvedValueOnce(null),
      set: vi.fn().mockResolvedValueOnce(undefined),
      del: vi.fn().mockResolvedValueOnce(undefined),
    } as unknown as RedisService;

    const service = new TenantsService(prisma, redis);
    const fetched = await service.getSettings('t-1');
    expect(fetched.overlapTolerancePct).toBe(2);
    expect(redis.set).toHaveBeenCalledWith(
      'tenant:settings:t-1',
      JSON.stringify(fetched),
      TENANT_SETTINGS_CACHE_TTL_SECONDS,
    );

    const updated = await service.updateSettings('t-1', {
      overlapTolerancePct: 3.5,
      fuzzyDedupThreshold: 0.85,
    });
    expect(updated.overlapTolerancePct).toBe(3.5);
    expect(updated.fuzzyDedupThreshold).toBe(0.85);
    expect(redis.del).toHaveBeenCalledWith('tenant:settings:t-1');
  });
});
