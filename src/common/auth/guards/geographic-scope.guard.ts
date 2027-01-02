import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ScopeLevel } from '../auth.types.js';
import type { AuthUser, GeoScopeContext } from '../auth.types.js';
import { IS_PUBLIC_KEY } from '../decorators/auth.decorators.js';

interface RoleScopeRow {
  scope_level: ScopeLevel;
  org_unit_ids: string[] | null;
  coop_id: string | null;
}

interface ScopedRequest {
  user?: AuthUser;
  scope?: GeoScopeContext;
  query?: Record<string, unknown>;
  body?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

const SCOPE_PRIORITY: Record<ScopeLevel, number> = {
  [ScopeLevel.COMPANY]: 7,
  [ScopeLevel.PROVINCE]: 6,
  [ScopeLevel.REGION]: 5,
  [ScopeLevel.STATION]: 4,
  [ScopeLevel.AREA]: 3,
  [ScopeLevel.COOP]: 2,
  [ScopeLevel.SELF]: 1,
};

@Injectable()
export class GeographicScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<ScopedRequest>();
    const user = request.user;
    if (!user?.id || !user?.tenantId) {
      throw new ForbiddenException('Thiếu ngữ cảnh người dùng để kiểm tra phạm vi');
    }

    const scopes = await this.prisma.$queryRaw<RoleScopeRow[]>`
      SELECT urs.scope_level, urs.org_unit_ids, urs.coop_id
      FROM user_role_scopes urs
      INNER JOIN roles r ON r.id = urs.role_id
      WHERE urs.user_id = ${user.id}::uuid
        AND r.tenant_id = ${user.tenantId}::uuid
        AND r.is_deleted = FALSE
        AND urs.valid_from <= CURRENT_DATE
        AND (urs.valid_to IS NULL OR urs.valid_to >= CURRENT_DATE)
    `;

    if (scopes.length === 0) {
      throw new ForbiddenException('Tài khoản chưa được cấp phạm vi dữ liệu địa lý');
    }

    const highest = scopes.reduce((best, cur) =>
      SCOPE_PRIORITY[cur.scope_level] > SCOPE_PRIORITY[best.scope_level]
        ? cur
        : best,
    );

    const isCompanyWide = scopes.some((s) => s.scope_level === ScopeLevel.COMPANY);
    const rootOrgIds = Array.from(
      new Set(scopes.flatMap((s) => s.org_unit_ids ?? [])),
    );
    const allowedOrgUnitIds =
      isCompanyWide || rootOrgIds.length === 0
        ? []
        : await this.expandOrgUnitTree(user.tenantId, rootOrgIds);

    const coopId = scopes.find((s) => s.coop_id)?.coop_id ?? null;
    let growerId: string | null = null;
    if (!isCompanyWide && highest.scope_level === ScopeLevel.SELF) {
      const growerRows = await this.prisma.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM growers
        WHERE tenant_id = ${user.tenantId}::uuid
          AND user_id = ${user.id}::uuid
          AND is_deleted = FALSE
        LIMIT 1
      `;
      growerId = growerRows[0]?.id ?? null;
    }

    const geoScope: GeoScopeContext = {
      tenantId: user.tenantId,
      scopeLevel: highest.scope_level,
      isCompanyWide,
      allowedOrgUnitIds,
      coopId,
      growerId,
    };

    if (!isCompanyWide) {
      this.assertClientParamsWithinScope(request, geoScope);
    }

    request.scope = geoScope;
    user.scope = geoScope;
    return true;
  }

  private async expandOrgUnitTree(
    tenantId: string,
    rootIds: string[],
  ): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      WITH RECURSIVE tree AS (
        SELECT id FROM org_units
        WHERE tenant_id = ${tenantId}::uuid
          AND id = ANY(${rootIds}::uuid[])
          AND is_deleted = FALSE
        UNION ALL
        SELECT o.id FROM org_units o
        INNER JOIN tree t ON o.parent_id = t.id
        WHERE o.tenant_id = ${tenantId}::uuid
          AND o.is_deleted = FALSE
      )
      SELECT DISTINCT id FROM tree
    `;
    return rows.map((r) => r.id);
  }

  private assertClientParamsWithinScope(
    request: ScopedRequest,
    scope: GeoScopeContext,
  ): void {
    const sources = [request.query, request.body, request.params];
    const readParam = (...keys: string[]): string | undefined => {
      for (const src of sources) {
        if (!src || typeof src !== 'object') continue;
        for (const key of keys) {
          const val = src[key];
          if (typeof val === 'string' && val.trim().length > 0) {
            return val.trim();
          }
        }
      }
      return undefined;
    };

    const requestedRegion = readParam('regionId', 'region_id', 'orgUnitId', 'org_unit_id');
    if (
      requestedRegion &&
      scope.allowedOrgUnitIds.length > 0 &&
      !scope.allowedOrgUnitIds.includes(requestedRegion)
    ) {
      throw new ForbiddenException('Truy cập ngoài phạm vi vùng trồng được phân công');
    }

    const requestedCoop = readParam('coopId', 'coop_id');
    if (scope.coopId && requestedCoop && requestedCoop !== scope.coopId) {
      throw new ForbiddenException('Không có quyền truy cập dữ liệu của Hợp tác xã khác');
    }

    const requestedGrower = readParam('growerId', 'grower_id');
    if (
      scope.scopeLevel === ScopeLevel.SELF &&
      requestedGrower &&
      requestedGrower !== scope.growerId
    ) {
      throw new ForbiddenException('Chỉ được phép truy cập hồ sơ của chính mình');
    }
  }
}
