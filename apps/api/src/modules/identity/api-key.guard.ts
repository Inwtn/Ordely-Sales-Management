import {
  type CanActivate,
  type ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { API_KEY_PREFIX, EXTERNAL_REQUESTS_PER_MINUTE } from '@ordely/contracts';
import { hasFeature } from '@ordely/domain';
import { createHash } from 'node:crypto';
import type { Request, Response } from 'express';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { readOnly } from './guards.js';
import { loadAccess } from './subscription-access.js';

/** Só o hash fica no banco: quem o lê não consegue usar a chave. */
export const hashApiKey = (key: string) => createHash('sha256').update(key).digest('hex');

export type ApiKeyRequest = Request & { apiKey?: { id: string } };

/** A chave que autenticou a requisição, para o histórico dizer de onde o pedido veio. */
export const CurrentApiKey = createParamDecorator(
  (_: unknown, context: ExecutionContext): { id: string } => {
    const { apiKey } = context.switchToHttp().getRequest<ApiKeyRequest>();
    if (!apiKey) throw new Error('CurrentApiKey used on a route without an API key');
    return apiKey;
  },
);

const WINDOW_SECONDS = 60;

/**
 * Autentica o site do vendedor por `Authorization: Bearer <chave>`. A organização vem da chave,
 * nunca de algo que o chamador envie. A chave só vale enquanto quem a criou segue na loja, e
 * cada uma tem um limite de requisições por minuto.
 */
@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<ApiKeyRequest>();
    const response = http.getResponse<Response>();
    const key = /^Bearer (\S{1,200})$/i.exec(request.headers.authorization ?? '')?.[1];
    // Chave ausente, desconhecida, revogada ou de quem saiu da loja: a mesma resposta para todas.
    const refused = () =>
      new UnauthorizedException({
        code: 'API_KEY_INVALID',
        message: 'Chave de API ausente ou inválida.',
      });
    if (!key?.startsWith(API_KEY_PREFIX)) throw refused();

    const found = await this.prisma.apiKey.findUnique({ where: { keyHash: hashApiKey(key) } });
    if (!found || found.revokedAt) throw refused();
    const membership = await this.prisma.membership.findUnique({
      where: {
        organizationId_userId: { organizationId: found.organizationId, userId: found.createdById },
      },
    });
    if (!membership || membership.deactivatedAt) throw refused();

    // Uma consulta só, para duas requisições juntas não furarem o limite.
    const [usage] = await this.prisma.$queryRaw<{ count: number; elapsed: number }[]>`
      UPDATE api_keys SET
        window_count = CASE WHEN window_started_at > now() - make_interval(secs => ${WINDOW_SECONDS})
          THEN window_count + 1 ELSE 1 END,
        window_started_at = CASE WHEN window_started_at > now() - make_interval(secs => ${WINDOW_SECONDS})
          THEN window_started_at ELSE now() END,
        last_used_at = now()
      WHERE id = ${found.id}::uuid
      RETURNING window_count AS count,
        extract(epoch FROM now() - window_started_at)::float8 AS elapsed`;
    const used = usage?.count ?? 1;
    response.setHeader('X-RateLimit-Limit', String(EXTERNAL_REQUESTS_PER_MINUTE));
    response.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, EXTERNAL_REQUESTS_PER_MINUTE - used)),
    );
    if (used > EXTERNAL_REQUESTS_PER_MINUTE) {
      const wait = Math.max(1, Math.ceil(WINDOW_SECONDS - (usage?.elapsed ?? 0)));
      response.setHeader('Retry-After', String(wait));
      throw new HttpException(
        {
          code: 'TOO_MANY_REQUESTS',
          message: `Muitas requisições. Tente de novo em ${wait} segundos.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    // O pedido entra como um vendedor da loja que criou a chave: só cria rascunhos.
    const access = await loadAccess(this.prisma, found.organizationId);
    this.tenant.set({
      organizationId: found.organizationId,
      userId: found.createdById,
      role: 'seller',
      access,
    });
    // O plano e a assinatura valem para o site tanto quanto para quem usa a tela.
    if (!hasFeature(access, 'siteOrders')) {
      throw new HttpException(
        { code: 'PLAN_FEATURE', message: 'O plano da loja não inclui os pedidos do site.' },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    if (access.mode === 'read_only') throw readOnly();
    request.apiKey = { id: found.id };
    return true;
  }
}
