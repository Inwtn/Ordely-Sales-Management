import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import type { Role } from '@ordely/domain';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/configure-app.js';
import { type GmailAccount, GmailTransport } from '../../src/infrastructure/gmail.js';
import { type Email, Mailer } from '../../src/infrastructure/mailer.js';
import { type FetchedQuote, QuoteFeed } from '../../src/infrastructure/market-quotes.js';
import { PrismaService } from '../../src/infrastructure/prisma.service.js';

export const databaseUrl = process.env['TEST_DATABASE_URL'];
export const APP_URL = 'http://localhost:3000';
export const PASSWORD = 'uma-senha-de-teste-longa';

/** Gmail de mentira: nenhum teste sai para a rede. */
export class MemoryGmail {
  readonly sent: { account: GmailAccount; fromName: string; email: Email }[] = [];
  /** Senhas que o "Google" recusa. */
  readonly refused = new Set<string>();

  send(account: GmailAccount, fromName: string, email: Email): Promise<void> {
    if (this.refused.has(account.appPassword)) return Promise.reject(new Error('EAUTH'));
    this.sent.push({ account, fromName, email });
    return Promise.resolve();
  }
}

/** Cotações de mentira: nenhum teste sai para a rede. */
export class MemoryQuoteFeed {
  quotes: FetchedQuote[] = [];
  failing = false;
  calls = 0;

  fetch(): Promise<FetchedQuote[]> {
    this.calls += 1;
    if (this.failing) return Promise.reject(new Error('offline'));
    return Promise.resolve(this.quotes);
  }
}

export class MemoryMailer extends Mailer {
  readonly sent: Email[] = [];
  failing = false;

  send(email: Email): Promise<void> {
    if (this.failing) return Promise.reject(new Error('offline'));
    this.sent.push(email);
    return Promise.resolve();
  }

  /** Último link enviado ao endereço informado. */
  linkFor(to: string): URL {
    const email = this.sent.findLast((message) => message.to === to);
    const link = email?.text.match(/https?:\/\/\S+/)?.[0];
    if (!link) throw new Error(`No link sent to ${to}`);
    return new URL(link);
  }
}

export function setTestEnv(overrides: Record<string, string> = {}): void {
  Object.assign(process.env, {
    DATABASE_URL: databaseUrl ?? 'postgresql://ordely:ordely@127.0.0.1:1/ordely',
    APP_URL,
    AUTH_SECRET: 'segredo-usado-somente-nos-testes-automatizados',
    GOOGLE_CLIENT_ID: '',
    GOOGLE_CLIENT_SECRET: '',
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
    RESEND_API_KEY: '',
    EMAIL_FROM: '',
    DATABASE_POOL_MAX: process.env['TEST_DATABASE_POOL_MAX'] ?? '10',
    ...overrides,
  });
}

export async function createTestApp(env: Record<string, string> = {}) {
  setTestEnv(env);
  const mailer = new MemoryMailer();
  const gmail = new MemoryGmail();
  const quoteFeed = new MemoryQuoteFeed();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue(mailer)
    .overrideProvider(GmailTransport)
    .useValue(gmail)
    .overrideProvider(QuoteFeed)
    .useValue(quoteFeed)
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ bodyParser: false });
  configureApp(app);
  await app.init();
  return { app, mailer, gmail, quoteFeed, prisma: app.get(PrismaService) };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;

export async function resetDatabase(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE users, verifications, rate_limits, market_quotes, organizations, audit_events CASCADE',
  );
}

let clientCount = 0;

/** Um navegador: guarda cookies e envia a origem do web e um IP próprio. */
export function createClient({ app }: TestApp) {
  const agent = request.agent(app.getHttpServer());
  clientCount += 1;
  const ip = `10.${Math.floor(clientCount / 250)}.${clientCount % 250}.1`;
  agent.set('Origin', APP_URL).set('X-Forwarded-For', ip);
  return agent;
}

export type Client = ReturnType<typeof createClient>;

/** Cria a conta e confirma o e-mail, deixando o cliente autenticado. */
export async function signUp(context: TestApp, email: string): Promise<Client> {
  const client = createClient(context);
  await client
    .post('/api/v1/auth/sign-up/email')
    .send({ name: email.split('@')[0], email, password: PASSWORD, callbackURL: '/' })
    .expect(200);
  const link = context.mailer.linkFor(email);
  await client.get(`${link.pathname}${link.search}`).expect(302);
  return client;
}

export async function createOrganization(client: Client, name: string): Promise<string> {
  const response = await client
    .post('/api/v1/organizations')
    .send({ name, baseCurrency: 'BRL' })
    .expect(201);
  return response.body.id as string;
}

export async function invite(
  context: TestApp,
  owner: Client,
  email: string,
  role: Role = 'seller',
): Promise<{ id: string; token: string }> {
  const response = await owner.post('/api/v1/invitations').send({ email, role }).expect(201);
  return { id: response.body.id, token: context.mailer.linkFor(email).hash.slice(1) };
}

/** Pessoa convidada que aceitou o convite. */
export async function addMember(
  context: TestApp,
  owner: Client,
  email: string,
  role: Role = 'seller',
): Promise<Client> {
  const { token } = await invite(context, owner, email, role);
  const client = await signUp(context, email);
  await client.post('/api/v1/invitations/accept').send({ token }).expect(204);
  return client;
}

/** Cria um registro pela API e devolve o identificador. */
export async function createResource(client: Client, path: string, body: object): Promise<string> {
  const response = await client.post(`/api/v1/${path}`).send(body).expect(201);
  return response.body.id as string;
}

export async function membershipIdOf(owner: Client, email: string): Promise<string> {
  const response = await owner.get('/api/v1/members').expect(200);
  const member = (response.body as { id: string; email: string }[]).find((m) => m.email === email);
  if (!member) throw new Error(`${email} is not a member`);
  return member.id;
}
