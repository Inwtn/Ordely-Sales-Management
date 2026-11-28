import { Injectable, NotFoundException } from '@nestjs/common';
import type { MeDto, OrganizationDto, OrganizationInput } from '@ordely/contracts';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { AuditLog } from '../platform/audit-log.service.js';
import type { AuthenticatedSession } from './access.js';

/** Operações do próprio usuário, antes de existir uma organização ativa. */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLog,
  ) {}

  async me({ user, activeOrganizationId }: AuthenticatedSession): Promise<MeDto> {
    const memberships = await this.prisma.membership.findMany({
      where: { userId: user.id },
      include: { organization: true },
      orderBy: { createdAt: 'asc' },
    });
    const organizations = memberships.map(({ role, organization }) => ({
      id: organization.id,
      name: organization.name,
      baseCurrency: organization.baseCurrency,
      skuPrefix: organization.skuPrefix,
      role,
    }));
    return {
      user: { id: user.id, name: user.name, email: user.email },
      organizations,
      activeOrganizationId: organizations.some((o) => o.id === activeOrganizationId)
        ? activeOrganizationId
        : null,
    };
  }

  async createOrganization(
    session: AuthenticatedSession,
    input: OrganizationInput,
  ): Promise<OrganizationDto> {
    return this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({ data: input });
      await tx.membership.create({
        data: { organizationId: organization.id, userId: session.user.id, role: 'owner' },
      });
      await tx.session.update({
        where: { id: session.sessionId },
        data: { activeOrganizationId: organization.id },
      });
      await this.audit.record(tx, {
        organizationId: organization.id,
        actorUserId: session.user.id,
        action: 'organization.created',
        entityType: 'organization',
        entityId: organization.id,
      });
      return {
        id: organization.id,
        name: organization.name,
        baseCurrency: organization.baseCurrency,
        skuPrefix: organization.skuPrefix,
      };
    });
  }

  async switchOrganization(session: AuthenticatedSession, organizationId: string): Promise<void> {
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId: session.user.id } },
    });
    // 404, e não 403: quem não é membro não descobre se a organização existe.
    if (!membership) throw new NotFoundException();
    await this.prisma.session.update({
      where: { id: session.sessionId },
      data: { activeOrganizationId: organizationId },
    });
  }
}
