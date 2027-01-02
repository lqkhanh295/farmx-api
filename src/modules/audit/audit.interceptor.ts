import { randomUUID } from 'node:crypto';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import type { AuthUser } from '../../common/auth/auth.types.js';
import { AUDIT_METADATA_KEY } from './audit.decorator.js';
import type { AuditMetadata } from './audit.decorator.js';
import { AuditService } from './audit.service.js';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

interface AuditableRequest {
  method: string;
  originalUrl?: string;
  url?: string;
  ip?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  params?: Record<string, string>;
  user?: AuthUser;
  correlationId?: string;
  auditBeforeData?: unknown;
}

interface AuditableResponse {
  setHeader?: (name: string, value: string) => void;
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') {
      return next.handle();
    }

    const http = context.switchToHttp();
    const request = http.getRequest<AuditableRequest>();
    const response = http.getResponse<AuditableResponse>();

    const headerVal = request.headers['x-correlation-id'];
    const correlationId =
      (Array.isArray(headerVal) ? headerVal[0] : headerVal)?.trim() ||
      randomUUID();
    request.correlationId = correlationId;
    response.setHeader?.('X-Correlation-ID', correlationId);

    const metadata = this.reflector.getAllAndOverride<AuditMetadata>(
      AUDIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );
    const shouldAudit =
      Boolean(metadata) || WRITE_METHODS.has(request.method.toUpperCase());

    if (!shouldAudit) {
      return next.handle();
    }

    const beforeData =
      request.auditBeforeData !== undefined
        ? request.auditBeforeData
        : request.body;

    return next.handle().pipe(
      tap((result) => {
        const user = request.user;
        if (!user?.tenantId) return;

        const entityName =
          metadata?.entityName ??
          this.inferEntityName(request.originalUrl ?? request.url ?? 'unknown');
        const action = metadata?.action ?? request.method.toUpperCase();
        const resultId =
          result && typeof result === 'object' && 'id' in result
            ? String((result as { id: unknown }).id)
            : undefined;
        const entityId = request.params?.id ?? resultId ?? null;

        void this.auditService
          .record({
            tenantId: user.tenantId,
            actorId: user.id,
            action,
            entityName,
            entityId,
            beforeData,
            afterData: result,
            correlationId,
            ipAddress: request.ip ?? null,
          })
          .catch(() => undefined);
      }),
    );
  }

  private inferEntityName(rawUrl: string): string {
    const clean = rawUrl.split('?')[0].replace(/^\/api\/v\d+\//, '');
    const segment = clean.split('/').filter(Boolean)[0];
    return segment ?? 'unknown';
  }
}
