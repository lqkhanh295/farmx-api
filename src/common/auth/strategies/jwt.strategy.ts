import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { GROWERLINK_ROLES } from '../auth.types.js';
import type { AuthUser, JwtPayload, RoleCode } from '../auth.types.js';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('JWT_SECRET', 'change-me-in-dev'),
    });
  }

  validate(payload: JwtPayload): AuthUser {
    if (!payload?.sub || !payload?.tenantId || payload.type !== 'access') {
      throw new UnauthorizedException('Access token không hợp lệ');
    }
    const validRoles = (payload.roles ?? []).filter((r): r is RoleCode =>
      GROWERLINK_ROLES.has(r),
    );
    return {
      id: payload.sub,
      tenantId: payload.tenantId,
      username: payload.username ?? null,
      phone: payload.phone ?? null,
      roles: validRoles,
      permissions: payload.permissions ?? [],
    };
  }
}
