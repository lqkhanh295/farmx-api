import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth.types.js';
import { RoleCode } from '../../common/auth/auth.types.js';
import { CurrentUser, Roles } from '../../common/auth/decorators/auth.decorators.js';
import { GeographicScopeGuard } from '../../common/auth/guards/geographic-scope.guard.js';
import { JwtAuthGuard } from '../../common/auth/guards/jwt-auth.guard.js';
import { PermissionsGuard } from '../../common/auth/guards/permissions.guard.js';
import {
  CreateUserDto,
  ListUsersQueryDto,
  LockUserDto,
  ResetPasswordDto,
  UpdateUserDto,
} from './dto/users.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, PermissionsGuard, GeographicScopeGuard)
@Roles(RoleCode.COMPANY_ADMIN)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách tài khoản theo tenant có phân trang' })
  list(@CurrentUser() user: AuthUser, @Query() query: ListUsersQueryDto) {
    return this.usersService.list(user.tenantId, query);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo tài khoản người dùng mới và gán vai trò/phạm vi' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateUserDto) {
    return this.usersService.create(user.tenantId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật thông tin tài khoản (optimistic locking)' })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.update(user.tenantId, id, dto);
  }

  @Patch(':id/lock')
  @ApiOperation({ summary: 'Khóa hoặc mở khóa tài khoản người dùng' })
  setLockStatus(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LockUserDto,
  ) {
    return this.usersService.setLockStatus(user.tenantId, id, dto.locked);
  }

  @Post(':id/reset-password')
  @ApiOperation({ summary: 'Đặt lại mật khẩu và mở khóa tài khoản' })
  resetPassword(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResetPasswordDto,
  ) {
    return this.usersService.resetPassword(user.tenantId, id, dto);
  }
}
