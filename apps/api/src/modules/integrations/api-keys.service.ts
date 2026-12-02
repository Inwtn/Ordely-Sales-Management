import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  API_KEY_PREFIX,
  type ApiKeyDto,
  type ApiKeyInput,
  type CreatedApiKeyDto,
  MAX_API_KEYS,
} from '@ordely/contracts';
import { hasFeature } from '@ordely/domain';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { hashApiKey } from '../identity/api-key.guard.js';
import { AuditLog } from '../platform/audit-log.service.js';

/** Quanto do começo da chave aparece na lista: o prefixo comum e mais alguns caracteres. */
const SHOWN = API_KEY_PREFIX.length + 5;

@Injectable()
export class ApiKeysService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  async list(): Promise<ApiKeyDto[]> {
    const keys = await this.prisma.apiKey.findMany({
      where: { revokedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    const people = await this.prisma.user.findMany({
      where: { id: { in: keys.map((key) => key.createdById) } },
      select: { id: true, name: true },
    });
    const names = new Map(people.map((person) => [person.id, person.name]));
    return keys.map((key) => ({
      id: key.id,
      name: key.name,
      prefix: key.prefix,
      createdAt: key.createdAt.toISOString(),
      lastUsedAt: key.lastUsedAt?.toISOString() ?? null,
      createdByName: names.get(key.createdById) ?? null,
    }));
  }

  /** A chave inteira só existe na resposta desta chamada. */
  async create({ name }: ApiKeyInput): Promise<CreatedApiKeyDto> {
    const { organizationId, userId, access } = this.tenant.require();
    if (!hasFeature(access, 'siteOrders')) {
      throw new HttpException(
        { code: 'PLAN_FEATURE', message: 'O plano da loja não inclui os pedidos do site.' },
        HttpStatus.PAYMENT_REQUIRED,
      );
    }
    const key = `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
    return this.prisma.$transaction(async (tx) => {
      const active = await tx.apiKey.count({ where: { revokedAt: null } });
      if (active >= MAX_API_KEYS) {
        throw new ConflictException({
          code: 'TOO_MANY_API_KEYS',
          message: `Há ${MAX_API_KEYS} chaves ativas. Revogue uma antes de criar outra.`,
        });
      }
      const created = await tx.apiKey.create({
        data: {
          organizationId,
          name,
          prefix: key.slice(0, SHOWN),
          keyHash: hashApiKey(key),
          createdById: userId,
        },
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'api_key.created',
        entityType: 'api_key',
        entityId: created.id,
        data: { name, prefix: created.prefix },
      });
      const person = await tx.user.findUnique({ where: { id: userId }, select: { name: true } });
      return {
        id: created.id,
        name: created.name,
        prefix: created.prefix,
        createdAt: created.createdAt.toISOString(),
        lastUsedAt: null,
        createdByName: person?.name ?? null,
        key,
      };
    });
  }

  async revoke(id: string): Promise<void> {
    const { organizationId, userId } = this.tenant.require();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.apiKey.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw new NotFoundException();
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'api_key.revoked',
        entityType: 'api_key',
        entityId: id,
      });
    });
  }
}
