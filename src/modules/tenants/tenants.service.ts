import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { RedisService } from '../../common/redis/redis.service.js';
import type { UpdateTenantSettingsDto } from './dto/tenant-settings.dto.js';

export const TENANT_SETTINGS_CACHE_TTL_SECONDS = 600;

export interface TenantSettings {
  tenantId: string;
  code: string;
  name: string;
  overlapTolerancePct: number;
  fuzzyDedupThreshold: number;
}

interface TenantRow {
  id: string;
  code: string;
  name: string;
  overlap_tolerance_pct: string | number;
  fuzzy_dedup_threshold: string | number;
}

@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async getSettings(tenantId: string): Promise<TenantSettings> {
    const cacheKey = this.cacheKey(tenantId);
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as TenantSettings;
      }
    } catch {
      // Fall back to DB if Redis is temporarily unreachable
    }

    const rows = await this.prisma.$queryRaw<TenantRow[]>`
      SELECT id, code, name, overlap_tolerance_pct, fuzzy_dedup_threshold
      FROM tenants
      WHERE id = ${tenantId}::uuid
        AND is_deleted = FALSE
      LIMIT 1
    `;
    const tenant = rows[0];
    if (!tenant) {
      throw new NotFoundException('Không tìm thấy cấu hình doanh nghiệp (tenant)');
    }

    const settings = this.toSettings(tenant);
    await this.redis
      .set(cacheKey, JSON.stringify(settings), TENANT_SETTINGS_CACHE_TTL_SECONDS)
      .catch(() => undefined);

    return settings;
  }

  async updateSettings(
    tenantId: string,
    dto: UpdateTenantSettingsDto,
  ): Promise<TenantSettings> {
    if (
      dto.overlapTolerancePct === undefined &&
      dto.fuzzyDedupThreshold === undefined
    ) {
      throw new BadRequestException(
        'Cần truyền ít nhất overlapTolerancePct hoặc fuzzyDedupThreshold',
      );
    }

    const rows = await this.prisma.$queryRaw<TenantRow[]>`
      UPDATE tenants
      SET overlap_tolerance_pct = COALESCE(${dto.overlapTolerancePct ?? null}::numeric, overlap_tolerance_pct),
          fuzzy_dedup_threshold = COALESCE(${dto.fuzzyDedupThreshold ?? null}::numeric, fuzzy_dedup_threshold)
      WHERE id = ${tenantId}::uuid
        AND is_deleted = FALSE
      RETURNING id, code, name, overlap_tolerance_pct, fuzzy_dedup_threshold
    `;

    const updated = rows[0];
    if (!updated) {
      throw new NotFoundException('Không tìm thấy cấu hình doanh nghiệp (tenant)');
    }

    await this.redis.del(this.cacheKey(tenantId)).catch(() => undefined);
    return this.toSettings(updated);
  }

  private toSettings(row: TenantRow): TenantSettings {
    return {
      tenantId: row.id,
      code: row.code,
      name: row.name,
      overlapTolerancePct: Number(row.overlap_tolerance_pct),
      fuzzyDedupThreshold: Number(row.fuzzy_dedup_threshold),
    };
  }

  private cacheKey(tenantId: string): string {
    return `tenant:settings:${tenantId}`;
  }
}
