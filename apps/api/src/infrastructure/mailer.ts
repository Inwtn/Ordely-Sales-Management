import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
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
