import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import type { QueryAuditLogsDto } from './dto/audit-log.dto.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'newPassword',
  'password_hash',
  'refreshToken',
  'accessToken',
  'otp',
  'devOtp',
  'national_id_enc',
  'nationalId',
  'bank_account_enc',
  'bankAccount',
]);

export function sanitizeAuditData(input: unknown): unknown {
  if (input === null || input === undefined) return null;
  if (Array.isArray(input)) return input.map((item) => sanitizeAuditData(item));
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEYS.has(k) ? '[REDACTED]' : sanitizeAuditData(v);
    }
    return out;
  }
  return input;
}

export interface CreateAuditLogInput {
  tenantId: string;
  actorId?: string | null;
  action: string;
  entityName: string;
  entityId?: string | null;
  beforeData?: unknown;
  afterData?: unknown;
  correlationId?: string | null;
  ipAddress?: string | null;
}

export interface AuditLogRow {
  id: string;
  tenant_id: string;
  actor_id: string | null;
  action: string;
  entity_name: string;
  entity_id: string | null;
  before_data: unknown;
  after_data: unknown;
  correlation_id: string | null;
  ip_address: string | null;
  created_at: Date;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: CreateAuditLogInput): Promise<void> {
    const safeBefore =
      input.beforeData !== undefined
        ? JSON.stringify(sanitizeAuditData(input.beforeData))
        : null;
    const safeAfter =
      input.afterData !== undefined
        ? JSON.stringify(sanitizeAuditData(input.afterData))
        : null;
    const validEntityId =
      input.entityId && UUID_REGEX.test(input.entityId) ? input.entityId : null;

    await this.prisma.$executeRaw`
      INSERT INTO audit_logs (
        tenant_id, actor_id, action, entity_name, entity_id,
        before_data, after_data, correlation_id, ip_address
      )
      VALUES (
        ${input.tenantId}::uuid,
        ${input.actorId ?? null}::uuid,
        ${input.action.slice(0, 60)},
        ${input.entityName.slice(0, 80)},
        ${validEntityId}::uuid,
        ${safeBefore}::jsonb,
        ${safeAfter}::jsonb,
        ${input.correlationId?.slice(0, 64) ?? null},
        ${input.ipAddress?.slice(0, 45) ?? null}
      )
    `;
  }

  async queryLogs(tenantId: string, query: QueryAuditLogsDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    const entityName = query.entityName?.trim() || null;
    const entityId = query.entityId ?? null;
    const action = query.action?.trim() || null;
    const fromDate = query.from ? new Date(query.from) : null;
    const toDate = query.to ? new Date(query.to) : null;

    const [items, countRows] = await Promise.all([
      this.prisma.$queryRaw<AuditLogRow[]>`
        SELECT id, tenant_id, actor_id, action, entity_name, entity_id,
               before_data, after_data, correlation_id, ip_address, created_at
        FROM audit_logs
        WHERE tenant_id = ${tenantId}::uuid
          AND (${entityName}::text IS NULL OR entity_name = ${entityName})
          AND (${entityId}::uuid IS NULL OR entity_id = ${entityId}::uuid)
          AND (${action}::text IS NULL OR action = ${action})
          AND (${fromDate}::timestamptz IS NULL OR created_at >= ${fromDate}::timestamptz)
          AND (${toDate}::timestamptz IS NULL OR created_at <= ${toDate}::timestamptz)
        ORDER BY created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `,
      this.prisma.$queryRaw<Array<{ total: bigint | number }>>`
        SELECT COUNT(*)::bigint AS total
        FROM audit_logs
        WHERE tenant_id = ${tenantId}::uuid
          AND (${entityName}::text IS NULL OR entity_name = ${entityName})
          AND (${entityId}::uuid IS NULL OR entity_id = ${entityId}::uuid)
          AND (${action}::text IS NULL OR action = ${action})
          AND (${fromDate}::timestamptz IS NULL OR created_at >= ${fromDate}::timestamptz)
          AND (${toDate}::timestamptz IS NULL OR created_at <= ${toDate}::timestamptz)
      `,
    ]);

    return {
      items,
      page,
      limit,
      total: Number(countRows[0]?.total ?? 0),
    };
  }
}
