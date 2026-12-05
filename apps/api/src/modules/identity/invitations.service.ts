import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreatedInvitationDto,
  InvitationDto,
  InvitationInput,
  InvitationPreviewDto,
  RoleDto,
} from '@ordely/contracts';
import { canAssignRole } from '@ordely/domain';
import { actionEmail } from '../../infrastructure/email-template.js';
import { ENV, type Env } from '../../infrastructure/env.js';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AuditLog } from '../platform/audit-log.service.js';
import type { AuthenticatedSession } from './access.js';
import { EmailSenderService } from './email-sender.service.js';
import { PlansService } from '../plans/plans.service.js';

export const INVITATION_TTL_DAYS = 7;
export const INVITATIONS_PER_HOUR = 20;

const ROLE_NAMES: Record<RoleDto, string> = {
  owner: 'Proprietário',
  manager: 'Gerente',
  seller: 'Vendedor',
  buyer: 'Comprador',
};

/** "8 de dezembro de 2026", no horário de Brasília. */
const DAY = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'America/Sao_Paulo',
});

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

const invalidInvitation = () =>
  new NotFoundException({
    code: 'INVITATION_INVALID',
    message: 'Este convite não é válido. Peça um novo.',
  });

const toDto = (invitation: {
  id: string;
  email: string;
  role: RoleDto;
  expiresAt: Date;
}): InvitationDto => ({
  id: invitation.id,
  email: invitation.email,
  role: invitation.role,
  expiresAt: invitation.expiresAt.toISOString(),
});

@Injectable()
export class InvitationsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly tenantPrisma: TenantPrisma,
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly sender: EmailSenderService,
    private readonly plans: PlansService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(): Promise<InvitationDto[]> {
    const invitations = await this.tenantPrisma.invitation.findMany({
      where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    return invitations.map(toDto);
  }

  async invite({ email, role }: InvitationInput): Promise<CreatedInvitationDto> {
    const { organizationId, userId } = this.tenant.require();
    this.assertMayAssign(role);
    const sentLastHour = await this.tenantPrisma.invitation.count({
      where: { createdAt: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    if (sentLastHour >= INVITATIONS_PER_HOUR) {
      throw new HttpException(
        { code: 'TOO_MANY_REQUESTS', message: 'Muitos convites. Tente novamente mais tarde.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const existing = await this.tenantPrisma.membership.findFirst({
      where: { user: { email } },
    });
    // Convidar de novo quem foi desativado reativa, com o perfil do convite.
    if (existing?.deactivatedAt) this.assertMayAssign(existing.role);
    if (existing && !existing.deactivatedAt) {
      throw new ConflictException({
        code: 'ALREADY_MEMBER',
        message: 'Essa pessoa já faz parte da organização.',
      });
    }

    // Um convite novo substitui o pendente: sobre o de um proprietário, só outro decide.
    const replaced = await this.tenantPrisma.invitation.findMany({
      where: { email, acceptedAt: null, revokedAt: null },
      select: { role: true },
    });
    for (const pending of replaced) this.assertMayAssign(pending.role);

    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
    const invitation = await this.tenantPrisma.$transaction(async (tx) => {
      await this.plans.assertRoomForPerson(tx, email);
      // Um convite novo substitui o pendente para o mesmo e-mail.
      await tx.invitation.updateMany({
        where: { email, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      const created = await tx.invitation.create({
        data: {
          organizationId,
          email,
          role,
          expiresAt,
          tokenHash: hashToken(token),
          invitedById: userId,
        },
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'invitation.created',
        entityType: 'invitation',
        entityId: created.id,
        data: { email, role },
      });
      return created;
    });

    const organization = await this.tenantPrisma.organization.findFirstOrThrow();
    const inviter = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { name: true },
    });
    // O token vai no fragmento: não chega a logs de servidor nem ao cabeçalho Referer.
    const link = new URL(`/convite#${token}`, this.env.APP_URL).toString();
    // O convite vale mesmo sem e-mail: o link volta para ser enviado por outro caminho. Só o
    // dono do endereço convidado consegue usá-lo.
    const sentBy = await this.sender.send(
      actionEmail(this.env.APP_URL, {
        to: email,
        subject: `Convite para ${organization.name} na Ordely`,
        title: 'Você recebeu um convite',
        message: `${inviter?.name ?? 'Alguém'} convidou você para a ${organization.name} na Ordely.`,
        details: [
          { label: 'Loja', value: organization.name },
          { label: 'Seu perfil', value: ROLE_NAMES[role] },
          { label: 'Vale até', value: DAY.format(expiresAt) },
        ],
        action: { label: 'Aceitar convite', url: link },
        note: `O convite vale por ${INVITATION_TTL_DAYS} dias e só para este endereço de e-mail.`,
      }),
    );
    return { ...toDto(invitation), link, sentBy };
  }

  async revoke(id: string): Promise<void> {
    const { organizationId, userId } = this.tenant.require();
    const invitation = await this.tenantPrisma.invitation.findUnique({ where: { id } });
    if (invitation) this.assertMayAssign(invitation.role);
    await this.tenantPrisma.$transaction(async (tx) => {
      const { count } = await tx.invitation.updateMany({
        where: { id, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (count === 0) throw new NotFoundException();
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'invitation.revoked',
        entityType: 'invitation',
        entityId: id,
      });
    });
  }

  async preview(token: string): Promise<InvitationPreviewDto> {
    const invitation = await this.findUsable(token);
    return {
      organizationName: invitation.organization.name,
      email: invitation.email,
      role: invitation.role,
    };
  }

  /** Aceite: o token identifica o convite, e só o e-mail convidado, verificado, pode usá-lo. */
  async accept(session: AuthenticatedSession, token: string): Promise<void> {
    const invitation = await this.findUsable(token);
    const { user } = session;
    if (!user.emailVerified || user.email.toLowerCase() !== invitation.email) {
      throw new ForbiddenException({
        code: 'INVITATION_EMAIL_MISMATCH',
        message: 'Entre com o e-mail que recebeu o convite.',
      });
    }
    const { organizationId } = invitation;
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.invitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (count === 0) throw invalidInvitation();
      const key = { organizationId_userId: { organizationId, userId: user.id } };
      const membership = await tx.membership.findUnique({ where: key });
      if (!membership) {
        await tx.membership.create({
          data: { organizationId, userId: user.id, role: invitation.role },
        });
      } else if (membership.deactivatedAt) {
        await tx.membership.update({
          where: key,
          data: { role: invitation.role, deactivatedAt: null },
        });
      }
      await tx.session.update({
        where: { id: session.sessionId },
        data: { activeOrganizationId: organizationId },
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: user.id,
        action: 'invitation.accepted',
        entityType: 'invitation',
        entityId: invitation.id,
      });
    });
  }

  private assertMayAssign(role: RoleDto): void {
    if (canAssignRole(this.tenant.require().role, role)) return;
    throw new ForbiddenException({
      code: 'OWNER_ONLY',
      message: 'Só um proprietário pode fazer isso.',
    });
  }

  private async findUsable(token: string) {
    const invitation = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { organization: true },
    });
    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.revokedAt ||
      invitation.expiresAt <= new Date()
    ) {
      throw invalidInvitation();
    }
    return invitation;
  }
}
