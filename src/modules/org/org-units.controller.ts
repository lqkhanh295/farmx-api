import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser, GeoScopeContext } from '../../common/auth/auth.types.js';
import { RoleCode } from '../../common/auth/auth.types.js';
import {
  CurrentUser,
  GeoScope,
  Roles,
} from '../../common/auth/decorators/auth.decorators.js';
import { GeographicScopeGuard } from '../../common/auth/guards/geographic-scope.guard.js';
import { JwtAuthGuard } from '../../common/auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/auth/guards/permissions.guard.js';
import { CreateOrgUnitDto, UpdateOrgUnitDto } from './dto/org-unit.dto.js';
import { OrgUnitsService } from './org-units.service.js';

@ApiTags('Org Units')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, GeographicScopeGuard)
@Controller('org-units')
export class OrgUnitsController {
  constructor(private readonly orgUnitsService: OrgUnitsService) {}

  @Get()
  @ApiOperation({ summary: 'Lấy danh sách & cây tổ chức trong phạm vi dữ liệu của người dùng' })
  listTree(
    @CurrentUser() user: AuthUser,
    @GeoScope() scope: GeoScopeContext | undefined,
  ) {
    return this.orgUnitsService.listTree(user.tenantId, scope);
  }

  @Get(':id/descendants')
  @ApiOperation({ summary: 'Truy vấn CTE đệ quy lấy toàn bộ đơn vị con theo org_unit_id' })
  getDescendants(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orgUnitsService.getDescendants(user.tenantId, id);
  }

  @Post()
  @Roles(RoleCode.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Tạo node mới trên cây tổ chức (Company -> Province -> Region -> Station -> Area)' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrgUnitDto) {
    return this.orgUnitsService.create(user.tenantId, dto);
  }

  @Patch(':id')
  @Roles(RoleCode.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Cập nhật thông tin đơn vị tổ chức (optimistic locking)' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrgUnitDto,
  ) {
    return this.orgUnitsService.update(user.tenantId, id, dto);
  }

  @Delete(':id')
  @Roles(RoleCode.COMPANY_ADMIN)
  @ApiOperation({ summary: 'Xóa mềm đơn vị tổ chức (chặn nếu còn đơn vị con)' })
  softDelete(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.orgUnitsService.softDelete(user.tenantId, id);
  }
}
