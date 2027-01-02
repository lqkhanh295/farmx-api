import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { GeoScopeContext } from '../../common/auth/auth.types.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import {
  CreateOrgUnitDto,
  EXPECTED_PARENT_TYPE,
  OrgUnitType,
  UpdateOrgUnitDto,
} from './dto/org-unit.dto.js';

export interface OrgUnitRow {
  id: string;
  tenant_id: string;
  parent_id: string | null;
  unit_type: OrgUnitType;
  code: string;
  name: string;
  admin_region_code: string | null;
  version: number;
  created_at: Date;
  updated_at: Date;
}

export interface OrgUnitDescendantRow extends OrgUnitRow {
  depth: number;
}

export interface OrgUnitTreeNode extends OrgUnitRow {
  children: OrgUnitTreeNode[];
}

@Injectable()
export class OrgUnitsService {
  constructor(private readonly prisma: PrismaService) {}

  async listTree(tenantId: string, scope?: GeoScopeContext) {
    const rows =
      scope && !scope.isCompanyWide && scope.allowedOrgUnitIds.length > 0
        ? await this.prisma.$queryRaw<OrgUnitRow[]>`
            SELECT id, tenant_id, parent_id, unit_type, code, name,
                   admin_region_code, version, created_at, updated_at
            FROM org_units
            WHERE tenant_id = ${tenantId}::uuid
              AND id = ANY(${scope.allowedOrgUnitIds}::uuid[])
              AND is_deleted = FALSE
            ORDER BY created_at ASC
          `
        : await this.prisma.$queryRaw<OrgUnitRow[]>`
            SELECT id, tenant_id, parent_id, unit_type, code, name,
                   admin_region_code, version, created_at, updated_at
            FROM org_units
            WHERE tenant_id = ${tenantId}::uuid
              AND is_deleted = FALSE
            ORDER BY created_at ASC
          `;

    return { items: rows, tree: this.buildTree(rows) };
  }

  async create(tenantId: string, dto: CreateOrgUnitDto): Promise<OrgUnitRow> {
    const expectedParent = EXPECTED_PARENT_TYPE[dto.unitType];
    if (expectedParent === null && dto.parentId) {
      throw new BadRequestException('Đơn vị cấp COMPANY không được có parentId');
    }
    if (expectedParent !== null) {
      if (!dto.parentId) {
        throw new BadRequestException(
          `Đơn vị cấp ${dto.unitType} bắt buộc thuộc đơn vị cha cấp ${expectedParent}`,
        );
      }
      const parents = await this.prisma.$queryRaw<Array<{ unit_type: OrgUnitType }>>`
        SELECT unit_type FROM org_units
        WHERE id = ${dto.parentId}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND is_deleted = FALSE
        LIMIT 1
      `;
      if (!parents[0]) {
        throw new NotFoundException('Không tìm thấy đơn vị cha');
      }
      if (parents[0].unit_type !== expectedParent) {
        throw new BadRequestException(
          `Sai phân cấp cây tổ chức: ${dto.unitType} phải trực thuộc ${expectedParent}, không phải ${parents[0].unit_type}`,
        );
      }
    }

    const inserted = await this.prisma.$queryRaw<OrgUnitRow[]>`
      INSERT INTO org_units (tenant_id, parent_id, unit_type, code, name, admin_region_code)
      VALUES (
        ${tenantId}::uuid,
        ${dto.parentId ?? null}::uuid,
        ${dto.unitType},
        ${dto.code.trim().toUpperCase()},
        ${dto.name.trim()},
        ${dto.adminRegionCode?.trim() ?? null}
      )
      RETURNING id, tenant_id, parent_id, unit_type, code, name,
                admin_region_code, version, created_at, updated_at
    `;
    return inserted[0];
  }

  async update(
    tenantId: string,
    id: string,
    dto: UpdateOrgUnitDto,
  ): Promise<OrgUnitRow> {
    const rows = await this.prisma.$queryRaw<OrgUnitRow[]>`
      UPDATE org_units
      SET name = COALESCE(${dto.name?.trim() ?? null}, name),
          admin_region_code = COALESCE(${dto.adminRegionCode?.trim() ?? null}, admin_region_code),
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND version = ${dto.version}
        AND is_deleted = FALSE
      RETURNING id, tenant_id, parent_id, unit_type, code, name,
                admin_region_code, version, created_at, updated_at
    `;
    if (!rows[0]) {
      throw new ConflictException(
        'Không tìm thấy đơn vị tổ chức hoặc version đã bị thay đổi',
      );
    }
    return rows[0];
  }

  async softDelete(tenantId: string, id: string): Promise<{ id: string; deleted: boolean }> {
    const children = await this.prisma.$queryRaw<Array<{ cnt: bigint | number }>>`
      SELECT COUNT(*)::bigint AS cnt
      FROM org_units
      WHERE tenant_id = ${tenantId}::uuid
        AND parent_id = ${id}::uuid
        AND is_deleted = FALSE
    `;
    if (Number(children[0]?.cnt ?? 0) > 0) {
      throw new ConflictException(
        'Không thể xóa đơn vị tổ chức đang còn đơn vị con hoạt động',
      );
    }

    const affected = await this.prisma.$executeRaw`
      UPDATE org_units
      SET is_deleted = TRUE, version = version + 1, updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND is_deleted = FALSE
    `;
    if (affected === 0) {
      throw new NotFoundException('Không tìm thấy đơn vị tổ chức');
    }
    return { id, deleted: true };
  }

  /** Recursive CTE returning the root org unit and all active descendant nodes. */
  async getDescendants(
    tenantId: string,
    rootOrgUnitId: string,
  ): Promise<OrgUnitDescendantRow[]> {
    const rows = await this.prisma.$queryRaw<OrgUnitDescendantRow[]>`
      WITH RECURSIVE org_tree AS (
        SELECT id, tenant_id, parent_id, unit_type, code, name,
               admin_region_code, version, created_at, updated_at, 0 AS depth
        FROM org_units
        WHERE id = ${rootOrgUnitId}::uuid
          AND tenant_id = ${tenantId}::uuid
          AND is_deleted = FALSE
        UNION ALL
        SELECT o.id, o.tenant_id, o.parent_id, o.unit_type, o.code, o.name,
               o.admin_region_code, o.version, o.created_at, o.updated_at, t.depth + 1
        FROM org_units o
        INNER JOIN org_tree t ON o.parent_id = t.id
        WHERE o.tenant_id = ${tenantId}::uuid
          AND o.is_deleted = FALSE
      )
      SELECT * FROM org_tree
      ORDER BY depth ASC, code ASC
    `;

    if (rows.length === 0) {
      throw new NotFoundException('Không tìm thấy đơn vị tổ chức gốc');
    }
    return rows;
  }

  async getAllowedOrgUnitIds(tenantId: string, rootIds: string[]): Promise<string[]> {
    if (rootIds.length === 0) return [];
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

  private buildTree(rows: OrgUnitRow[]): OrgUnitTreeNode[] {
    const map = new Map<string, OrgUnitTreeNode>();
    for (const row of rows) {
      map.set(row.id, { ...row, children: [] });
    }
    const roots: OrgUnitTreeNode[] = [];
    for (const node of map.values()) {
      if (node.parent_id && map.has(node.parent_id)) {
        map.get(node.parent_id)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }
}
