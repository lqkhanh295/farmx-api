import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type {
  CreateUserDto,
  ListUsersQueryDto,
  ResetPasswordDto,
  UpdateUserDto,
} from './dto/users.dto.js';

export interface SafeUserRow {
  id: string;
  tenant_id: string;
  org_unit_id: string | null;
  username: string | null;
  phone: string | null;
  email: string | null;
  full_name: string;
  status: string;
  consent_nd13: boolean;
  failed_attempts: number;
  locked_until: Date | null;
  version: number;
  created_at: Date;
  updated_at: Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string, query: ListUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;

    const items = query.status
      ? await this.prisma.$queryRaw<SafeUserRow[]>`
          SELECT id, tenant_id, org_unit_id, username, phone, email, full_name,
                 status, consent_nd13, failed_attempts, locked_until, version, created_at, updated_at
          FROM users
          WHERE tenant_id = ${tenantId}::uuid AND is_deleted = FALSE AND status = ${query.status}
          ORDER BY created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `
      : await this.prisma.$queryRaw<SafeUserRow[]>`
          SELECT id, tenant_id, org_unit_id, username, phone, email, full_name,
                 status, consent_nd13, failed_attempts, locked_until, version, created_at, updated_at
          FROM users
          WHERE tenant_id = ${tenantId}::uuid AND is_deleted = FALSE
          ORDER BY created_at DESC
          LIMIT ${limit} OFFSET ${offset}
        `;

    const countRows = await this.prisma.$queryRaw<Array<{ total: bigint | number }>>`
      SELECT COUNT(*)::bigint AS total
      FROM users
      WHERE tenant_id = ${tenantId}::uuid AND is_deleted = FALSE
    `;
    return {
      items,
      page,
      limit,
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async create(tenantId: string, dto: CreateUserDto): Promise<SafeUserRow> {
    if (!dto.username && !dto.phone && !dto.email) {
      throw new BadRequestException('Cần ít nhất username, phone hoặc email');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.$transaction(async (tx) => {
      const inserted = await tx.$queryRaw<SafeUserRow[]>`
        INSERT INTO users (tenant_id, org_unit_id, username, phone, email, password_hash, full_name)
        VALUES (
          ${tenantId}::uuid,
          ${dto.orgUnitId ?? null}::uuid,
          ${dto.username?.trim() ?? null},
          ${dto.phone?.trim() ?? null},
          ${dto.email?.trim().toLowerCase() ?? null},
          ${passwordHash},
          ${dto.fullName.trim()}
        )
        RETURNING id, tenant_id, org_unit_id, username, phone, email, full_name,
                  status, consent_nd13, failed_attempts, locked_until, version, created_at, updated_at
      `;
      const created = inserted[0];

      if (dto.roleCode) {
        const roles = await tx.$queryRaw<Array<{ id: string; default_scope: string }>>`
          SELECT id, default_scope FROM roles
          WHERE tenant_id = ${tenantId}::uuid AND code = ${dto.roleCode} AND is_deleted = FALSE
          LIMIT 1
        `;
        if (!roles[0]) {
          throw new BadRequestException(`Không tìm thấy vai trò ${dto.roleCode}`);
        }
        const scopeLevel = dto.scopeLevel ?? roles[0].default_scope;
        await tx.$executeRaw`
          INSERT INTO user_role_scopes (user_id, role_id, scope_level, org_unit_ids, coop_id)
          VALUES (
            ${created.id}::uuid,
            ${roles[0].id}::uuid,
            ${scopeLevel},
            ${dto.orgUnitIds ?? []}::uuid[],
            ${dto.coopId ?? null}::uuid
          )
        `;
      }

      return created;
    });
  }

  async update(tenantId: string, id: string, dto: UpdateUserDto): Promise<SafeUserRow> {
    const updated = await this.prisma.$queryRaw<SafeUserRow[]>`
      UPDATE users
      SET full_name = COALESCE(${dto.fullName?.trim() ?? null}, full_name),
          email = COALESCE(${dto.email?.trim().toLowerCase() ?? null}, email),
          phone = COALESCE(${dto.phone?.trim() ?? null}, phone),
          org_unit_id = COALESCE(${dto.orgUnitId ?? null}::uuid, org_unit_id),
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND version = ${dto.version}
        AND is_deleted = FALSE
      RETURNING id, tenant_id, org_unit_id, username, phone, email, full_name,
                status, consent_nd13, failed_attempts, locked_until, version, created_at, updated_at
    `;

    if (!updated[0]) {
      throw new ConflictException('Không tìm thấy tài khoản hoặc version đã thay đổi');
    }
    return updated[0];
  }

  async setLockStatus(tenantId: string, id: string, locked: boolean): Promise<SafeUserRow> {
    const nextStatus = locked ? 'LOCKED' : 'ACTIVE';
    const rows = await this.prisma.$queryRaw<SafeUserRow[]>`
      UPDATE users
      SET status = ${nextStatus},
          failed_attempts = ${locked ? 5 : 0},
          locked_until = NULL,
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND is_deleted = FALSE
      RETURNING id, tenant_id, org_unit_id, username, phone, email, full_name,
                status, consent_nd13, failed_attempts, locked_until, version, created_at, updated_at
    `;

    if (!rows[0]) {
      throw new NotFoundException('Không tìm thấy tài khoản');
    }
    return rows[0];
  }

  async resetPassword(
    tenantId: string,
    id: string,
    dto: ResetPasswordDto,
  ): Promise<{ id: string; reset: boolean }> {
    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    const updatedCount = await this.prisma.$executeRaw`
      UPDATE users
      SET password_hash = ${passwordHash},
          failed_attempts = 0,
          locked_until = NULL,
          status = 'ACTIVE',
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND is_deleted = FALSE
    `;
    if (updatedCount === 0) {
      throw new NotFoundException('Không tìm thấy tài khoản');
    }
    return { id, reset: true };
  }
}
