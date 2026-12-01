import { Injectable } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { Email } from './mailer.js';

export interface GmailAccount {
  readonly address: string;
  /** Senha de app do Google: 16 letras, diferente da senha da conta. */
  readonly appPassword: string;
}

/**
 * Envio pelo Gmail (SMTP). O servidor é fixo: o endereço informado por uma loja nunca decide
 * para onde a API se conecta.
 */
@Injectable()
export class GmailTransport {
  async send(account: GmailAccount, fromName: string, email: Email): Promise<void> {
    const transport = createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: account.address, pass: account.appPassword },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
    try {
      // O Gmail exige que o remetente seja a própria conta; o nome é livre.
      await transport.sendMail({
        from: { name: fromName, address: account.address },
        to: email.to,
        ...(email.replyTo ? { replyTo: email.replyTo } : {}),
        subject: email.subject,
        text: email.text,
        ...(email.html ? { html: email.html } : {}),
      });
    } finally {
      transport.close();
    }
  }
}
