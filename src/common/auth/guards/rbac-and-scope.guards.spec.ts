import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../prisma/prisma.service.js';
import { RoleCode, ScopeLevel } from '../auth.types.js';
import type { AuthUser, GeoScopeContext } from '../auth.types.js';
import {
  IS_PUBLIC_KEY,
  PERMISSIONS_KEY,
  ROLES_KEY,
} from '../decorators/auth.decorators.js';
import { GeographicScopeGuard } from './geographic-scope.guard.js';
import { PermissionsGuard } from './permissions.guard.js';

function createHttpContext(request: Record<string, unknown>): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard (RBAC 6 GrowerLink Roles)', () => {
  it('allows matching role & permissions and blocks unauthorized roles with 403', () => {
    const reflector = {
      getAllAndOverride: vi.fn((key: string) => {
        if (key === IS_PUBLIC_KEY) return false;
        if (key === ROLES_KEY) return [RoleCode.COMPANY_ADMIN];
        if (key === PERMISSIONS_KEY) return ['users:write'];
        return undefined;
      }),
    } as unknown as Reflector;

    const guard = new PermissionsGuard(reflector);

    const adminUser: AuthUser = {
      id: 'u1',
      tenantId: 't1',
      roles: [RoleCode.COMPANY_ADMIN],
      permissions: ['users:write'],
    };
    expect(guard.canActivate(createHttpContext({ user: adminUser }))).toBe(true);

    const growerUser: AuthUser = {
      id: 'u2',
      tenantId: 't1',
      roles: [RoleCode.GROWER],
      permissions: ['grower:read'],
    };
    expect(() =>
      guard.canActivate(createHttpContext({ user: growerUser })),
    ).toThrow(ForbiddenException);
  });
});

describe('GeographicScopeGuard (ABAC Region/Coop/Self Scope)', () => {
  const reflector = {
    getAllAndOverride: vi.fn(() => false),
  } as unknown as Reflector;

  it('expands REGION org tree via CTE and rejects cross-region access with 403', async () => {
    const prisma = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([
          {
            scope_level: ScopeLevel.REGION,
            org_unit_ids: ['region-a'],
            coop_id: null,
          },
        ])
        .mockResolvedValueOnce([{ id: 'region-a' }, { id: 'area-a1' }]),
    } as unknown as PrismaService;

    const guard = new GeographicScopeGuard(reflector, prisma);
    const req: { user: AuthUser; query: Record<string, string>; scope?: GeoScopeContext } = {
      user: {
        id: 'u-fo',
        tenantId: 't1',
        roles: [RoleCode.FIELD_OFFICER],
        permissions: [],
      },
      query: { regionId: 'area-a1' },
    };

    expect(await guard.canActivate(createHttpContext(req))).toBe(true);
    expect(req.scope?.allowedOrgUnitIds).toEqual(['region-a', 'area-a1']);

    // Cross-region request must throw 403
    const prismaCross = {
      $queryRaw: vi
        .fn()
        .mockResolvedValueOnce([
          {
            scope_level: ScopeLevel.REGION,
            org_unit_ids: ['region-a'],
            coop_id: null,
          },
        ])
        .mockResolvedValueOnce([{ id: 'region-a' }]),
    } as unknown as PrismaService;
    const crossGuard = new GeographicScopeGuard(reflector, prismaCross);
    await expect(
      crossGuard.canActivate(
        createHttpContext({
          user: req.user,
          query: { region_id: 'region-b' },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rejects COOP_MANAGER querying another cooperative with 403', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce([
        {
          scope_level: ScopeLevel.COOP,
          org_unit_ids: [],
          coop_id: 'coop-a',
        },
      ]),
    } as unknown as PrismaService;

    const guard = new GeographicScopeGuard(reflector, prisma);
    await expect(
      guard.canActivate(
        createHttpContext({
          user: {
            id: 'u-coop',
            tenantId: 't1',
            roles: [RoleCode.COOP_MANAGER],
            permissions: [],
          },
          query: { coopId: 'coop-b' },
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });
});
