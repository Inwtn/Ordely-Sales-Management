import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { MemberDto, RoleDto } from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AuditLog } from '../platform/audit-log.service.js';

type Transaction = Parameters<Parameters<TenantPrisma['$transaction']>[0]>[0];

@Injectable()
export class MembersService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  async list(): Promise<MemberDto[]> {
    const memberships = await this.prisma.membership.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map(({ id, userId, role, user }) => ({ id, userId, role, ...user }));
  }

  async changeRole(membershipId: string, role: RoleDto): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const owners = await this.lockOwners(tx);
      const membership = await this.find(tx, membershipId);
      if (membership.role === role) return;
      if (membership.role === 'owner') this.assertAnotherOwner(owners, membershipId);
      await tx.membership.update({ where: { id: membershipId }, data: { role } });
      await this.record(tx, 'member.role_changed', membershipId, {
        userId: membership.userId,
        from: membership.role,
        to: role,
      });
    });
  }

  async remove(membershipId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const owners = await this.lockOwners(tx);
      const membership = await this.find(tx, membershipId);
      if (membership.role === 'owner') this.assertAnotherOwner(owners, membershipId);
      await tx.membership.delete({ where: { id: membershipId } });
      await this.record(tx, 'member.removed', membershipId, {
        userId: membership.userId,
        role: membership.role,
      });
    });
  }

  /**
   * Trava os proprietários antes de qualquer decisão: duas remoções simultâneas não podem
   * deixar a organização sem nenhum.
   */
  private async lockOwners(tx: Transaction): Promise<string[]> {
    const { organizationId } = this.tenant.require();
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM memberships
      WHERE organization_id = ${organizationId}::uuid AND role = 'owner'
      ORDER BY id
      FOR UPDATE`;
    return rows.map((row) => row.id);
  }

  private async find(tx: Transaction, id: string) {
    const membership = await tx.membership.findUnique({ where: { id } });
    if (!membership) throw new NotFoundException();
    return membership;
  }

  private assertAnotherOwner(owners: string[], membershipId: string): void {
    if (owners.some((id) => id !== membershipId)) return;
    throw new ConflictException({
      code: 'LAST_OWNER',
      message: 'A organização precisa de pelo menos um proprietário.',
    });
  }

  private record(
    tx: Transaction,
    action: string,
    entityId: string,
    data: Record<string, string>,
  ): Promise<void> {
    const { organizationId, userId } = this.tenant.require();
    return this.audit.record(tx, {
      organizationId,
      actorUserId: userId,
      action,
      entityType: 'membership',
      entityId,
      data,
    });
  }
}
