import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth.types.js';
import { RoleCode } from '../../common/auth/auth.types.js';
import { CurrentUser, Roles } from '../../common/auth/decorators/auth.decorators.js';
import { GeographicScopeGuard } from '../../common/auth/guards/geographic-scope.guard.js';
import { JwtAuthGuard } from '../../common/auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/auth/guards/permissions.guard.js';
import { AuditService } from './audit.service.js';
import { QueryAuditLogsDto } from './dto/audit-log.dto.js';

@ApiTags('Audit Logs')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, GeographicScopeGuard)
@Roles(RoleCode.COMPANY_ADMIN)
@Controller('audit-logs')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @ApiOperation({
    summary: 'Tra cứu nhật ký kiểm toán bất biến có phân trang, lọc theo entity_name & khoảng thời gian',
  })
  queryLogs(
    @CurrentUser() user: AuthUser,
    @Query() query: QueryAuditLogsDto,
  ) {
    return this.auditService.queryLogs(user.tenantId, query);
  }
}
