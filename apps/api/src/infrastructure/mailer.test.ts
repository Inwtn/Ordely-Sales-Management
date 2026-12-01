import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GmailTransport } from './gmail.js';
import {
  DevelopmentMailer,
  GmailMailer,
  ResendMailer,
  UnconfiguredMailer,
  createMailer,
} from './mailer.js';

const email = {
  to: 'ana@teste.dev',
  subject: 'Assunto',
  text: 'https://exemplo.test/token',
  html: '<p>Oi</p>',
};

describe('GmailMailer', () => {
  const env = {
    NODE_ENV: 'production',
    GMAIL_USER: 'ordely@gmail.com',
    GMAIL_APP_PASSWORD: 'abcdefghijklmnop',
  };

  it('has priority and signs as Ordely unless the message names the sender', async () => {
    const send = vi.fn().mockResolvedValue(undefined);
    const mailer = createMailer(
      { ...env, RESEND_API_KEY: 're_teste', EMAIL_FROM: 'x@exemplo.test' },
      { send } as unknown as GmailTransport,
    );
    expect(mailer).toBeInstanceOf(GmailMailer);
    await mailer.send(email);
    await mailer.send({ ...email, fromName: 'Loja da Ana' });
    expect(send.mock.calls.map(([account, name]) => [account.address, name])).toEqual([
      ['ordely@gmail.com', 'Ordely'],
      ['ordely@gmail.com', 'Loja da Ana'],
    ]);
  });

  it('answers with a service error when Google refuses', async () => {
    const send = vi.fn().mockRejectedValue(Object.assign(new Error('535'), { code: 'EAUTH' }));
    const mailer = createMailer(env, { send } as unknown as GmailTransport);
    await expect(mailer.send(email)).rejects.toMatchObject({ status: 503 });
  });
});

describe('createMailer', () => {
  it('uses Resend when it is configured', () => {
    const mailer = createMailer({
      NODE_ENV: 'production',
      RESEND_API_KEY: 're_teste',
      EMAIL_FROM: 'Ordely <ola@exemplo.test>',
    });
    expect(mailer).toBeInstanceOf(ResendMailer);
  });

  it('logs only outside production', async () => {
    expect(createMailer({ NODE_ENV: 'development' })).toBeInstanceOf(DevelopmentMailer);
    const production = createMailer({ NODE_ENV: 'production' });
    expect(production).toBeInstanceOf(UnconfiguredMailer);
    await expect(production.send(email)).rejects.toThrow();
  });
});

describe('ResendMailer', () => {
  afterEach(() => vi.unstubAllGlobals());

  const mailer = new ResendMailer('re_teste', 'Ordely <ola@exemplo.test>');

  it('sends the message through the API', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{"id":"1"}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await mailer.send(email);
    const [url, request] = fetch.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(request.headers.Authorization).toBe('Bearer re_teste');
    expect(JSON.parse(request.body)).toEqual({ from: 'Ordely <ola@exemplo.test>', ...email });
  });

  it.each([
    ['a refused request', () => Promise.resolve(new Response('{}', { status: 403 }))],
    ['a network failure', () => Promise.reject(new Error('offline'))],
  ])('fails on %s', async (_label, respond) => {
    vi.stubGlobal('fetch', vi.fn(respond));
    await expect(mailer.send(email)).rejects.toMatchObject({ status: 503 });
  });
});
