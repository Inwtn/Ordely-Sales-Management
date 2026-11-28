import { Inject, Injectable } from '@nestjs/common';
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
    // A moeda base deixa de ser editável quando houver pedidos (E4).
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.organization.findFirstOrThrow({ select });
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
