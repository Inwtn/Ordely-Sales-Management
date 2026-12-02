import {
  type CanActivate,
  type ExecutionContext,
  Inject,
  Injectable,
  NotFoundException,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { ENV, type Env } from '../../infrastructure/env.js';
import { type AuthenticatedRequest, NoTenant } from './access.js';

/** Quem cuida da plataforma: um e-mail da lista de `PLATFORM_ADMIN_EMAILS`, já verificado. */
export const isPlatformAdmin = (env: Env, user: { email: string; emailVerified?: boolean }) =>
  user.emailVerified !== false && env.PLATFORM_ADMIN_EMAILS.includes(user.email.toLowerCase());

/**
 * Para os outros, estas rotas não existem: respondem `404`, como um recurso de outra loja. Entram
 * sem loja ativa, porque quem administra a plataforma não opera nenhuma.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const { auth } = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (auth && isPlatformAdmin(this.env, auth.user)) return true;
    throw new NotFoundException();
  }
}

export const PlatformAdmin = () => applyDecorators(NoTenant(), UseGuards(PlatformAdminGuard));
