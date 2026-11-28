import { type ExecutionContext, SetMetadata, createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../../infrastructure/tenant-context.js';

export const IS_PUBLIC = 'ordely:public';
export const NO_TENANT = 'ordely:no-tenant';
export const ROLES = 'ordely:roles';

/** Rota sem sessão. */
export const Public = () => SetMetadata(IS_PUBLIC, true);
/** Exige sessão, mas não uma organização ativa. */
export const NoTenant = () => SetMetadata(NO_TENANT, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export interface AuthenticatedSession {
  readonly sessionId: string;
  readonly activeOrganizationId: string | null;
  readonly user: { id: string; name: string; email: string; emailVerified: boolean };
}

export type AuthenticatedRequest = Request & { auth?: AuthenticatedSession };

export const CurrentSession = createParamDecorator(
  (_: unknown, context: ExecutionContext): AuthenticatedSession => {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!auth) throw new Error('CurrentSession used on a public route');
    return auth;
  },
);
