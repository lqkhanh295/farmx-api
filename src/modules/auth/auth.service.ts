import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type {
  AuthUser,
  JwtPayload,
  RoleCode,
} from '../../common/auth/auth.types.js';
import { GROWERLINK_ROLES } from '../../common/auth/auth.types.js';
import { PrismaService } from '../../common/prisma/prisma.service.js';
import { RedisService } from '../../common/redis/redis.service.js';
import type { LoginDto } from './dto/auth.dto.js';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_DURATION_MINUTES = 15;
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

interface UserAuthRow {
  id: string;
  tenant_id: string;
  username: string | null;
  phone: string | null;
  email: string | null;
  password_hash: string | null;
  full_name: string;
  failed_attempts: number;
  locked_until: Date | null;
  consent_nd13: boolean;
  status: string;
}

interface RolePermRow {
  code: string;
  permissions: Record<string, unknown> | string[] | null;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const identifier = dto.identifier.trim();
    const users = dto.tenantCode
      ? await this.prisma.$queryRaw<UserAuthRow[]>`
          SELECT u.id, u.tenant_id, u.username, u.phone, u.email, u.password_hash,
                 u.full_name, u.failed_attempts, u.locked_until, u.consent_nd13, u.status
          FROM users u
          INNER JOIN tenants t ON t.id = u.tenant_id
          WHERE t.code = ${dto.tenantCode.trim().toUpperCase()}
            AND t.is_deleted = FALSE
            AND u.is_deleted = FALSE
            AND (u.username = ${identifier} OR LOWER(u.email) = LOWER(${identifier}))
          LIMIT 1
        `
      : await this.prisma.$queryRaw<UserAuthRow[]>`
          SELECT id, tenant_id, username, phone, email, password_hash,
                 full_name, failed_attempts, locked_until, consent_nd13, status
          FROM users
          WHERE is_deleted = FALSE
            AND (username = ${identifier} OR LOWER(email) = LOWER(${identifier}))
          LIMIT 1
        `;

    const user = users[0];
    if (!user || !user.password_hash) {
      throw new UnauthorizedException('Sai tài khoản hoặc mật khẩu');
    }

    const now = new Date();
    if (user.locked_until && new Date(user.locked_until) > now) {
      throw new ForbiddenException(
        `Tài khoản đang bị tạm khóa đến ${new Date(user.locked_until).toISOString()} do nhập sai mật khẩu quá ${MAX_FAILED_ATTEMPTS} lần`,
      );
    }

    if (user.status === 'INACTIVE' || (user.status === 'LOCKED' && !user.locked_until)) {
      throw new ForbiddenException('Tài khoản đã bị khóa hoặc ngừng hoạt động');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordValid) {
      const nextAttempts = user.failed_attempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + LOCK_DURATION_MINUTES * 60 * 1000)
        : null;

      await this.prisma.$executeRaw`
        UPDATE users
        SET failed_attempts = ${nextAttempts},
            locked_until = ${lockedUntil},
            status = ${shouldLock ? 'LOCKED' : user.status},
            updated_at = NOW()
        WHERE id = ${user.id}::uuid
      `;

      if (shouldLock) {
        throw new ForbiddenException(
          `Sai mật khẩu ${MAX_FAILED_ATTEMPTS} lần liên tiếp. Tài khoản bị khóa ${LOCK_DURATION_MINUTES} phút`,
        );
      }
      throw new UnauthorizedException(
        `Sai tài khoản hoặc mật khẩu (còn ${MAX_FAILED_ATTEMPTS - nextAttempts} lần thử)`,
      );
    }

    if (user.failed_attempts > 0 || user.locked_until || user.status === 'LOCKED') {
      await this.prisma.$executeRaw`
        UPDATE users
        SET failed_attempts = 0, locked_until = NULL, status = 'ACTIVE', updated_at = NOW()
        WHERE id = ${user.id}::uuid
      `;
    }

    return this.issueTokenPair(user);
  }

  async refresh(refreshToken: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.configService.get<string>('JWT_SECRET', 'change-me-in-dev'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token không hợp lệ hoặc đã hết hạn');
    }

    if (payload.type !== 'refresh' || !payload.sub || !payload.jti) {
      throw new UnauthorizedException('Refresh token không hợp lệ');
    }

    const redisKey = this.refreshKey(payload.sub, payload.jti);
    const exists = await this.redis.get(redisKey);
    if (!exists) {
      throw new UnauthorizedException('Phiên đăng nhập đã bị thu hồi');
    }
    await this.redis.del(redisKey);

    const rows = await this.prisma.$queryRaw<UserAuthRow[]>`
      SELECT id, tenant_id, username, phone, email, password_hash,
             full_name, failed_attempts, locked_until, consent_nd13, status
      FROM users
      WHERE id = ${payload.sub}::uuid
        AND tenant_id = ${payload.tenantId}::uuid
        AND is_deleted = FALSE
        AND status = 'ACTIVE'
      LIMIT 1
    `;
    if (!rows[0]) {
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }

    return this.issueTokenPair(rows[0]);
  }

  async logout(userId: string, refreshToken?: string): Promise<{ loggedOut: boolean }> {
    if (refreshToken) {
      try {
        const payload = await this.jwtService.verifyAsync<JwtPayload>(refreshToken, {
          secret: this.configService.get<string>('JWT_SECRET', 'change-me-in-dev'),
        });
        if (payload.sub === userId && payload.jti) {
          await this.redis.del(this.refreshKey(userId, payload.jti));
        }
      } catch {
        // Ignore expired/invalid refresh token on logout
      }
    }
    return { loggedOut: true };
  }

  async getMe(authUser: AuthUser) {
    const rows = await this.prisma.$queryRaw<UserAuthRow[]>`
      SELECT id, tenant_id, username, phone, email, full_name,
             consent_nd13, status, failed_attempts, locked_until
      FROM users
      WHERE id = ${authUser.id}::uuid
        AND tenant_id = ${authUser.tenantId}::uuid
        AND is_deleted = FALSE
      LIMIT 1
    `;
    const user = rows[0];
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }
    const { roles, permissions } = await this.loadRolesAndPermissions(
      user.id,
      user.tenant_id,
    );
    return {
      id: user.id,
      tenantId: user.tenant_id,
      username: user.username,
      email: user.email,
      phone: user.phone,
      fullName: user.full_name,
      consentNd13: user.consent_nd13,
      status: user.status,
      roles,
      permissions,
      scope: authUser.scope ?? null,
    };
  }

  async issueTokenPair(user: UserAuthRow) {
    const { roles, permissions } = await this.loadRolesAndPermissions(
      user.id,
      user.tenant_id,
    );
    const accessExpiresIn = this.configService.get<string>('JWT_EXPIRES_IN', '15m');
    const refreshExpiresIn = this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d');
    const jti = randomUUID();

    const accessPayload: JwtPayload = {
      sub: user.id,
      tenantId: user.tenant_id,
      username: user.username,
      phone: user.phone,
      roles,
      permissions,
      type: 'access',
    };
    const refreshPayload: JwtPayload = {
      sub: user.id,
      tenantId: user.tenant_id,
      roles,
      type: 'refresh',
      jti,
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, { expiresIn: accessExpiresIn as '15m' }),
      this.jwtService.signAsync(refreshPayload, { expiresIn: refreshExpiresIn as '7d' }),
    ]);

    await this.redis.set(this.refreshKey(user.id, jti), '1', REFRESH_TTL_SECONDS);

    return {
      accessToken,
      refreshToken,
      expiresIn: accessExpiresIn,
      user: {
        id: user.id,
        tenantId: user.tenant_id,
        username: user.username,
        email: user.email,
        phone: user.phone,
        fullName: user.full_name,
        consentNd13: user.consent_nd13,
        roles,
        permissions,
      },
    };
  }

  private async loadRolesAndPermissions(
    userId: string,
    tenantId: string,
  ): Promise<{ roles: RoleCode[]; permissions: string[] }> {
    const rows = await this.prisma.$queryRaw<RolePermRow[]>`
      SELECT DISTINCT r.code, r.permissions
      FROM user_role_scopes urs
      INNER JOIN roles r ON r.id = urs.role_id
      WHERE urs.user_id = ${userId}::uuid
        AND r.tenant_id = ${tenantId}::uuid
        AND r.is_deleted = FALSE
        AND urs.valid_from <= CURRENT_DATE
        AND (urs.valid_to IS NULL OR urs.valid_to >= CURRENT_DATE)
    `;

    const roles = rows
      .map((r) => r.code)
      .filter((code): code is RoleCode => GROWERLINK_ROLES.has(code));
    const permSet = new Set<string>();
    for (const row of rows) {
      if (Array.isArray(row.permissions)) {
        row.permissions.forEach((p) => typeof p === 'string' && permSet.add(p));
      } else if (row.permissions && typeof row.permissions === 'object') {
        for (const [k, v] of Object.entries(row.permissions)) {
          if (v === true) permSet.add(k);
        }
      }
    }
    return { roles, permissions: Array.from(permSet) };
  }

  private refreshKey(userId: string, jti: string): string {
    return `auth:refresh:${userId}:${jti}`;
  }
}
