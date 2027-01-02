import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth.types.js';
import { RoleCode } from '../../common/auth/auth.types.js';
import { CurrentUser, Roles } from '../../common/auth/decorators/auth.decorators.js';
import { GeographicScopeGuard } from '../../common/auth/guards/geographic-scope.guard.js';
import { JwtAuthGuard } from '../../common/auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/auth/guards/permissions.guard.js';
import { UpdateTenantSettingsDto } from './dto/tenant-settings.dto.js';
import { TenantsService } from './tenants.service.js';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, GeographicScopeGuard)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get('settings')
  @ApiOperation({ summary: 'Đọc tham số ngưỡng overlap_tolerance_pct & fuzzy_dedup_threshold (có cache Redis)' })
  getSettings(@CurrentUser() user: AuthUser) {
    return this.tenantsService.getSettings(user.tenantId);
  }

  @Patch('settings')
  @Roles(RoleCode.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Cập nhật ngưỡng kiểm soát chồng lấn/trùng lặp và tự động xóa cache Redis' })
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateTenantSettingsDto,
  ) {
    return this.tenantsService.updateSettings(user.tenantId, dto);
  }
}
