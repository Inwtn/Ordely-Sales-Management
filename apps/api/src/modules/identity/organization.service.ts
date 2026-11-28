import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type { OrganizationDto, OrganizationInput } from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AuditLog } from '../platform/audit-log.service.js';

const select = { id: true, name: true, baseCurrency: true, skuPrefix: true } as const;

@Injectable()
export class OrganizationService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  current(): Promise<OrganizationDto> {
    return this.prisma.organization.findFirstOrThrow({ select });
  }

  update(input: OrganizationInput): Promise<OrganizationDto> {
    const { organizationId, userId } = this.tenant.require();
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.organization.findFirstOrThrow({ select });
      // Os pedidos já registrados estão na moeda antiga.
      if (input.baseCurrency !== before.baseCurrency && (await tx.order.count()) > 0) {
        throw new ConflictException({
          code: 'CURRENCY_LOCKED',
          message: 'A moeda não muda depois do primeiro pedido.',
        });
      }
      const organization = await tx.organization.update({
        where: { id: organizationId },
        data: input,
        select,
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'organization.updated',
        entityType: 'organization',
        entityId: organizationId,
        data: { before, after: organization },
      });
      return organization;
    });
  }
}
