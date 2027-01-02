export enum RoleCode {
  COMPANY_ADMIN = 'COMPANY_ADMIN',
  FIELD_OFFICER = 'FIELD_OFFICER',
  COOP_MANAGER = 'COOP_MANAGER',
  CONTRACT_OFFICER = 'CONTRACT_OFFICER',
  WAREHOUSE_KEEPER = 'WAREHOUSE_KEEPER',
  GROWER = 'GROWER',
}

export const GROWERLINK_ROLES: ReadonlySet<string> = new Set(
  Object.values(RoleCode),
);

export enum ScopeLevel {
  COMPANY = 'COMPANY',
  PROVINCE = 'PROVINCE',
  REGION = 'REGION',
  STATION = 'STATION',
  AREA = 'AREA',
  COOP = 'COOP',
  SELF = 'SELF',
}

export interface GeoScopeContext {
  tenantId: string;
  scopeLevel: ScopeLevel;
  isCompanyWide: boolean;
  allowedOrgUnitIds: string[];
  coopId: string | null;
  growerId: string | null;
}

export interface JwtPayload {
  sub: string;
  tenantId: string;
  username?: string | null;
  phone?: string | null;
  roles: RoleCode[];
  permissions?: string[];
  type: 'access' | 'refresh';
  jti?: string;
}

export interface AuthUser {
  id: string;
  tenantId: string;
  username?: string | null;
  phone?: string | null;
  roles: RoleCode[];
  permissions: string[];
  scope?: GeoScopeContext;
}
