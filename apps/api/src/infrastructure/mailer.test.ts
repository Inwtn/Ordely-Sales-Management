import { afterEach, describe, expect, it, vi } from 'vitest';
import { DevelopmentMailer, ResendMailer, UnconfiguredMailer, createMailer } from './mailer.js';

const email = {
  to: 'ana@teste.dev',
  subject: 'Assunto',
  text: 'https://exemplo.test/token',
  html: '<p>Oi</p>',
};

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
