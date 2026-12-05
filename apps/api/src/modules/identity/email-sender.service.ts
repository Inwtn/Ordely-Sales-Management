import { Inject, Injectable, Logger } from '@nestjs/common';
import type { EmailSenderDto, EmailSenderInput } from '@ordely/contracts';
import { actionEmail } from '../../infrastructure/email-template.js';
import { ENV, type Env } from '../../infrastructure/env.js';
import { GmailTransport } from '../../infrastructure/gmail.js';
import { type Email, Mailer } from '../../infrastructure/mailer.js';
import { keyRingOf, open, seal } from '../../infrastructure/secret-box.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';
import { AuditLog } from '../platform/audit-log.service.js';

const PURPOSE = 'email-sender';

/** Por onde a mensagem saiu; `none` quando não saiu. */
export type SentBy = 'store' | 'default' | 'none';

/**
 * Remetente dos e-mails da loja: o Gmail que ela conectou ou, sem ele, o padrão da Ordely com
 * o nome dela. A senha de app fica cifrada e nunca volta numa resposta.
 */
@Injectable()
export class EmailSenderService {
  private readonly logger = new Logger(EmailSenderService.name);

  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly gmail: GmailTransport,
    private readonly mailer: Mailer,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async current(): Promise<EmailSenderDto> {
    const sender = await this.prisma.organizationEmailSender.findFirst({
      select: { address: true },
    });
    return { address: sender?.address ?? null };
  }

  /** Só grava depois de o Google aceitar: a própria mensagem de teste é a prova. */
  async connect({ address, appPassword }: EmailSenderInput): Promise<EmailSenderDto> {
    const { organizationId, userId } = this.tenant.require();
    const { name } = await this.prisma.organization.findFirstOrThrow({ select: { name: true } });
    try {
      await this.gmail.send(
        { address, appPassword },
        name,
        actionEmail(this.env.APP_URL, {
          to: address,
          subject: `E-mail de ${name} conectado à Ordely`,
          title: 'E-mail conectado',
          message: `A partir de agora, os e-mails de ${name} saem deste endereço.`,
          details: [
            { label: 'Loja', value: name },
            { label: 'Envia de', value: address },
          ],
          action: { label: 'Abrir a Ordely', url: this.env.APP_URL },
          note: 'Se não foi você, revogue a senha de app na sua conta Google.',
        }),
      );
    } catch {
      throw new ValidationFailed([
        {
          path: 'appPassword',
          message: 'O Google recusou a conexão. Confira o e-mail e a senha de app.',
        },
      ]);
    }
    const stored = {
      address,
      secret: seal(appPassword, keyRingOf(this.env), PURPOSE, organizationId),
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.organizationEmailSender.upsert({
        where: { organizationId },
        create: { organizationId, ...stored },
        update: stored,
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'organization.email_connected',
        entityType: 'organization',
        entityId: organizationId,
        data: { address },
      });
    });
    return { address };
  }

  async disconnect(): Promise<void> {
    const { organizationId, userId } = this.tenant.require();
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.organizationEmailSender.deleteMany({});
      if (count === 0) return;
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'organization.email_disconnected',
        entityType: 'organization',
        entityId: organizationId,
      });
    });
  }

  /**
   * Envia em nome da loja. Se o Gmail dela falhar, a mensagem ainda sai pelo padrão; se nada
   * enviar, quem chamou decide o que mostrar.
   */
  async send(email: Email): Promise<SentBy> {
    const { organizationId } = this.tenant.require();
    const organization = await this.prisma.organization.findFirstOrThrow({
      select: { name: true, contactEmail: true },
    });
    const sender = await this.prisma.organizationEmailSender.findFirst();
    if (sender) {
      try {
        const appPassword = open(sender.secret, keyRingOf(this.env), PURPOSE, organizationId);
        await this.gmail.send({ address: sender.address, appPassword }, organization.name, email);
        return 'store';
      } catch {
        // Sem detalhes: a mensagem leva um link de acesso.
        this.logger.warn('Falha no envio pelo Gmail da loja; usando o remetente padrão.');
      }
    }
    try {
      await this.mailer.send({
        ...email,
        fromName: `${organization.name} (pela Ordely)`,
        ...(organization.contactEmail ? { replyTo: organization.contactEmail } : {}),
      });
      return 'default';
    } catch {
      return 'none';
    }
  }
}
