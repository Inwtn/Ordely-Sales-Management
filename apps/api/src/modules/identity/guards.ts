import {
  type CanActivate,
  ConflictException,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { fromNodeHeaders } from 'better-auth/node';
import type { Response } from 'express';
import { ENV, type Env } from '../../infrastructure/env.js';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { type Role, TenantContext } from '../../infrastructure/tenant-context.js';
import { type AuthenticatedRequest, IS_PUBLIC, NO_TENANT, ROLES } from './access.js';
import { AUTH, type Auth } from './auth.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const metadata = <T>(reflector: Reflector, key: string, context: ExecutionContext) =>
  reflector.getAllAndOverride<T | undefined>(key, [context.getHandler(), context.getClass()]);

/** Proteção contra CSRF: escrita só a partir da origem do web. */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowedOrigin: string;

  constructor(@Inject(ENV) env: Env) {
    this.allowedOrigin = new URL(env.APP_URL).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (SAFE_METHODS.has(request.method)) return true;
    if (request.headers.origin === this.allowedOrigin) return true;
    throw new ForbiddenException({ code: 'INVALID_ORIGIN', message: 'Origem não permitida.' });
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(AUTH) private readonly auth: Auth,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (metadata<boolean>(this.reflector, IS_PUBLIC, context)) return true;
    const http = context.switchToHttp();
    const request = http.getRequest<AuthenticatedRequest>();
    const { response: result, headers } = await this.auth.api.getSession({
      headers: fromNodeHeaders(request.headers),
      returnHeaders: true,
    });
    // Repassa a renovação do cookie quando a biblioteca estende a sessão.
    const cookies = headers?.getSetCookie() ?? [];
    if (cookies.length > 0) http.getResponse<Response>().append('Set-Cookie', cookies);
    if (!result) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Entre para continuar.',
      });
    }
    request.auth = {
      sessionId: result.session.id,
      activeOrganizationId: result.session.activeOrganizationId ?? null,
      user: result.user,
    };
    return true;
  }
}

/** Resolve a organização a partir da sessão, nunca de um dado enviado pelo cliente. */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (metadata<boolean>(this.reflector, IS_PUBLIC, context)) return true;
    if (metadata<boolean>(this.reflector, NO_TENANT, context)) return true;
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const organizationId = auth?.activeOrganizationId;
    const membership =
      auth && organizationId
        ? await this.prisma.membership.findUnique({
            where: { organizationId_userId: { organizationId, userId: auth.user.id } },
          })
        : null;
    if (!membership) {
      throw new ConflictException({
        code: 'NO_ACTIVE_ORGANIZATION',
        message: 'Escolha ou crie uma organização.',
      });
    }
    this.tenant.set({
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role,
    });
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tenant: TenantContext,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = metadata<Role[]>(this.reflector, ROLES, context);
    if (!roles || roles.includes(this.tenant.require().role)) return true;
    throw new ForbiddenException({
      code: 'OWNER_ONLY',
      message: 'Só um proprietário pode fazer isso.',
    });
  }
}
