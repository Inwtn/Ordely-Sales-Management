import { createdInvitationSchema, emailSenderSchema } from '@ordely/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type Client,
  type TestApp,
  addMember,
  createOrganization,
  createTestApp,
  databaseUrl,
  resetDatabase,
  signUp,
} from './support/app.js';

const PASSWORD = 'abcd efgh ijkl mnop';
const STORED = 'abcdefghijklmnop';
const url = '/api/v1/organizations/current/email-sender';

describe.skipIf(!databaseUrl)('store e-mail sender', () => {
  let context: TestApp;
  let ana: Client;
  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(context.prisma);
    context.gmail.sent.length = 0;
    context.gmail.refused.clear();
    context.mailer.failing = false;
    ana = await signUp(context, 'ana@teste.dev');
    await createOrganization(ana, 'Loja da Ana');
  });
  afterAll(() => context.app.close());

  const connect = (appPassword = PASSWORD) =>
    ana.put(url).send({ address: 'Loja.Ana@gmail.com', appPassword });
  const invite = async (email = 'beto@teste.dev') =>
    createdInvitationSchema.parse(
      (await ana.post('/api/v1/invitations').send({ email, role: 'seller' }).expect(201)).body,
    );

  it('connects after sending a test message, and keeps the password encrypted', async () => {
    await connect().expect(200, { address: 'loja.ana@gmail.com' });
    expect(context.gmail.sent).toHaveLength(1);
    expect(context.gmail.sent[0]!.account).toEqual({
      address: 'loja.ana@gmail.com',
      appPassword: STORED,
    });
    expect(context.gmail.sent[0]!.email.to).toBe('loja.ana@gmail.com');
    const stored = await context.prisma.organizationEmailSender.findFirstOrThrow();
    expect(stored.secret).not.toContain(STORED);
    const read = await ana.get(url).expect(200);
    expect(emailSenderSchema.strict().parse(read.body)).toEqual({ address: 'loja.ana@gmail.com' });
    const events = await context.prisma.auditEvent.findMany();
    expect(JSON.stringify(events)).not.toContain(STORED);
  });

  it('does not keep a password Google refuses', async () => {
    context.gmail.refused.add(STORED);
    const response = await connect().expect(400);
    expect(response.body.errors[0].path).toBe('appPassword');
    expect(JSON.stringify(response.body)).not.toContain(STORED);
    expect(await context.prisma.organizationEmailSender.count()).toBe(0);
  });

  it('refuses a password that is not an app password', async () => {
    await connect('minha-senha-comum').expect(400);
    expect(context.gmail.sent).toHaveLength(0);
  });

  it('is only for owners', async () => {
    const manager = await addMember(context, ana, 'bia@teste.dev', 'manager');
    await manager.get(url).expect(403);
    await manager.put(url).send({ address: 'x@gmail.com', appPassword: PASSWORD }).expect(403);
    await manager.delete(url).expect(403);
  });

  it('sends invitations by the default sender, with the store name and contact', async () => {
    await ana
      .patch('/api/v1/organizations/current')
      .send({ contactEmail: 'contato@loja.dev' })
      .expect(200);
    const created = await invite();
    expect(created.sentBy).toBe('default');
    const email = context.mailer.sent.at(-1)!;
    expect(email).toMatchObject({
      to: 'beto@teste.dev',
      fromName: 'Loja da Ana (pela Ordely)',
      replyTo: 'contato@loja.dev',
    });
    expect(email.text).toContain(created.link);
    expect(context.gmail.sent).toHaveLength(0);
  });

  it('sends invitations by the store Gmail once connected, and stops after disconnecting', async () => {
    await connect().expect(200);
    const created = await invite();
    expect(created.sentBy).toBe('store');
    expect(context.gmail.sent.at(-1)).toMatchObject({
      fromName: 'Loja da Ana',
      account: { address: 'loja.ana@gmail.com' },
      email: { to: 'beto@teste.dev' },
    });
    await ana.delete(url).expect(204);
    await ana.get(url).expect(200, { address: null });
    expect((await invite('carla@teste.dev')).sentBy).toBe('default');
  });

  it('falls back to the default sender when the store Gmail stops working', async () => {
    await connect().expect(200);
    context.gmail.refused.add(STORED);
    expect((await invite()).sentBy).toBe('default');
    expect(context.mailer.sent.at(-1)!.to).toBe('beto@teste.dev');
  });

  it('still creates a usable invitation when nothing can send', async () => {
    context.mailer.failing = true;
    const created = await invite();
    expect(created.sentBy).toBe('none');
    context.mailer.failing = false;
    const beto = await signUp(context, 'beto@teste.dev');
    const token = new URL(created.link).hash.slice(1);
    await beto.post('/api/v1/invitations/accept').send({ token }).expect(204);
  });
});
