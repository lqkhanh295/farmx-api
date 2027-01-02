import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GROWERLINK_ROLES } from '../auth.types.js';
import type { AuthUser, RoleCode } from '../auth.types.js';
import {
  IS_PUBLIC_KEY,
  PERMISSIONS_KEY,
  ROLES_KEY,
} from '../decorators/auth.decorators.js';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = request.user;
    if (!user || !Array.isArray(user.roles) || user.roles.length === 0) {
      throw new ForbiddenException('Tài khoản chưa được gán vai trò hợp lệ');
    }

    const hasUnknownRole = user.roles.some((role) => !GROWERLINK_ROLES.has(role));
    if (hasUnknownRole) {
      throw new ForbiddenException('Vai trò không thuộc phạm vi GrowerLink');
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredRoles && requiredRoles.length > 0) {
      const matched = requiredRoles.some((role) => user.roles.includes(role));
      if (!matched) {
        throw new ForbiddenException(
          `Yêu cầu vai trò: ${requiredRoles.join(', ')}`,
        );
      }
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      const perms = new Set(user.permissions ?? []);
      const hasAll =
        perms.has('*') || requiredPermissions.every((perm) => perms.has(perm));
      if (!hasAll) {
        throw new ForbiddenException(
          `Thiếu quyền thao tác: ${requiredPermissions.join(', ')}`,
        );
      }
    }

    return true;
  }
}
