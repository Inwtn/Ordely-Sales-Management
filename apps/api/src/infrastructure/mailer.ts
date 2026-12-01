import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { type GmailAccount, GmailTransport } from './gmail.js';

export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html?: string;
  /** Nome que aparece como remetente; o endereço é o do provedor. */
  readonly fromName?: string;
  readonly replyTo?: string;
}

export abstract class Mailer {
  abstract send(email: Email): Promise<void>;
}

/** Fora de produção não há provedor: a mensagem aparece no log, com o link para clicar. */
@Injectable()
export class DevelopmentMailer extends Mailer {
  private readonly logger = new Logger(DevelopmentMailer.name);

  send(email: Email): Promise<void> {
    this.logger.log(`E-mail para ${email.to}: ${email.subject}\n${email.text}`);
    return Promise.resolve();
  }
}

/**
 * Produção sem provedor configurado (ARCHITECTURE.md T5): recusa o envio em vez de
 * escrever links de acesso no log.
 */
@Injectable()
export class UnconfiguredMailer extends Mailer {
  send(): Promise<void> {
    return Promise.reject(
      new ServiceUnavailableException({
        code: 'EMAIL_NOT_CONFIGURED',
        message: 'O envio de e-mails ainda não está configurado.',
      }),
    );
  }
}

/** Envio pela API do Resend (https://resend.com/docs/api-reference/emails/send-email). */
export class ResendMailer extends Mailer {
  private readonly logger = new Logger(ResendMailer.name);

  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {
    super();
  }

  async send({ to, subject, text, html, replyTo }: Email): Promise<void> {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to,
        subject,
        text,
        html,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (response?.ok) return;
    // Só o status vai para o log: a mensagem leva um link de acesso.
    this.logger.error(`Falha no envio de e-mail (status ${response?.status ?? 'sem resposta'})`);
    throw new ServiceUnavailableException({
      code: 'EMAIL_FAILED',
      message: 'Não foi possível enviar o e-mail. Tente novamente em instantes.',
    });
  }
}

/** Remetente padrão da Ordely: uma conta Gmail, sem precisar de domínio. */
export class GmailMailer extends Mailer {
  private readonly logger = new Logger(GmailMailer.name);

  constructor(
    private readonly gmail: GmailTransport,
    private readonly account: GmailAccount,
  ) {
    super();
  }

  async send(email: Email): Promise<void> {
    try {
      await this.gmail.send(this.account, email.fromName ?? 'Ordely', email);
    } catch (error) {
      // Só o código vai para o log: a mensagem leva um link de acesso.
      const code = (error as { code?: string }).code ?? 'desconhecido';
      this.logger.error(`Falha no envio de e-mail pelo Gmail (${code})`);
      throw new ServiceUnavailableException({
        code: 'EMAIL_FAILED',
        message: 'Não foi possível enviar o e-mail. Tente novamente em instantes.',
      });
    }
  }
}

export function createMailer(
  env: {
    NODE_ENV: string;
    GMAIL_USER?: string;
    GMAIL_APP_PASSWORD?: string;
    RESEND_API_KEY?: string;
    EMAIL_FROM?: string;
  },
  gmail: GmailTransport = new GmailTransport(),
): Mailer {
  if (env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    return new GmailMailer(gmail, {
      address: env.GMAIL_USER,
      appPassword: env.GMAIL_APP_PASSWORD,
    });
  }
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    return new ResendMailer(env.RESEND_API_KEY, env.EMAIL_FROM);
  }
  return env.NODE_ENV === 'production' ? new UnconfiguredMailer() : new DevelopmentMailer();
}
