import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../common/prisma/prisma.service.js';
import { OrgUnitType } from './dto/org-unit.dto.js';
import { OrgUnitsService } from './org-units.service.js';

describe('OrgUnitsService (Hierarchy CRUD & Recursive CTE)', () => {
  it('enforces Company -> Province -> Region -> Station -> Area hierarchy', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce([{ unit_type: OrgUnitType.COMPANY }]),
    } as unknown as PrismaService;
    const service = new OrgUnitsService(prisma);

    await expect(
      service.create('t-1', {
        parentId: 'c-1',
        unitType: OrgUnitType.AREA,
        code: 'AREA-01',
        name: 'Địa bàn 1',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns recursive descendants ordered by depth via CTE', async () => {
    const now = new Date();
    const rows = [
      {
        id: 'reg-1',
        tenant_id: 't-1',
        parent_id: 'prov-1',
        unit_type: OrgUnitType.REGION,
        code: 'REG-DLK',
        name: 'Vùng Đắk Lắk',
        admin_region_code: '66',
        version: 1,
        created_at: now,
        updated_at: now,
        depth: 0,
      },
      {
        id: 'sta-1',
        tenant_id: 't-1',
        parent_id: 'reg-1',
        unit_type: OrgUnitType.STATION,
        code: 'STA-01',
        name: 'Trạm 1',
        admin_region_code: null,
        version: 1,
        created_at: now,
        updated_at: now,
        depth: 1,
      },
    ];
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce(rows),
    } as unknown as PrismaService;
    const service = new OrgUnitsService(prisma);

    const descendants = await service.getDescendants('t-1', 'reg-1');
    expect(descendants).toHaveLength(2);
    expect(descendants[1].depth).toBe(1);
  });

  it('blocks softDelete when active child org units exist', async () => {
    const prisma = {
      $queryRaw: vi.fn().mockResolvedValueOnce([{ cnt: 2n }]),
      $executeRaw: vi.fn(),
    } as unknown as PrismaService;
    const service = new OrgUnitsService(prisma);

    await expect(service.softDelete('t-1', 'reg-1')).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });
});
