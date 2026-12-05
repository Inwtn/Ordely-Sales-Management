import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { MemberDto, RoleDto } from '@ordely/contracts';
import { canAssignRole } from '@ordely/domain';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { PlansService } from '../plans/plans.service.js';
import { AuditLog } from '../platform/audit-log.service.js';

type Transaction = Parameters<Parameters<TenantPrisma['$transaction']>[0]>[0];

@Injectable()
export class MembersService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly plans: PlansService,
  ) {}

  async list(): Promise<MemberDto[]> {
    const memberships = await this.prisma.membership.findMany({
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map(({ id, userId, role, deactivatedAt, user }) => ({
      id,
      userId,
      role,
      active: deactivatedAt === null,
      ...user,
    }));
  }

  async changeRole(membershipId: string, role: RoleDto): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const owners = await this.lockOwners(tx);
      const membership = await this.find(tx, membershipId);
      this.assertMayTouch(membership.role, role);
      if (membership.role === role) return;
      if (membership.role === 'owner' && !membership.deactivatedAt) {
        this.assertAnotherOwner(owners, membershipId);
      }
      await tx.membership.update({ where: { id: membershipId }, data: { role } });
      await this.record(tx, 'member.role_changed', membershipId, {
        userId: membership.userId,
        from: membership.role,
        to: role,
      });
    });
  }

  /** Desativar tira o acesso na hora e mantém o histórico; reativar devolve o mesmo perfil. */
  async setActive(membershipId: string, active: boolean): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const owners = await this.lockOwners(tx);
      const membership = await this.find(tx, membershipId);
      this.assertMayTouch(membership.role);
      if (active === (membership.deactivatedAt === null)) return;
      // Voltar ocupa um lugar do plano, como entrar.
      if (active) await this.plans.assertRoomForPerson(tx);
      if (!active && membership.role === 'owner') this.assertAnotherOwner(owners, membershipId);
      await tx.membership.update({
        where: { id: membershipId },
        data: { deactivatedAt: active ? null : new Date() },
      });
      await this.record(tx, active ? 'member.reactivated' : 'member.deactivated', membershipId, {
        userId: membership.userId,
        role: membership.role,
      });
    });
  }

  /** Só um proprietário mexe em proprietários, ou cria um. */
  private assertMayTouch(...roles: RoleDto[]): void {
    const actor = this.tenant.require().role;
    if (roles.every((role) => canAssignRole(actor, role))) return;
    throw new ForbiddenException({
      code: 'OWNER_ONLY',
      message: 'Só um proprietário pode fazer isso.',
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
        AND deactivated_at IS NULL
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
