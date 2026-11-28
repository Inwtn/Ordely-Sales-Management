import {
  invitationListSchema,
  invitationPreviewSchema,
  memberListSchema,
  meSchema,
  organizationSchema,
} from '@ordely/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type TestApp,
  addMember,
  createClient,
  createOrganization,
  createTestApp,
  databaseUrl,
  invite,
  membershipIdOf,
  resetDatabase,
  signUp,
} from './support/app.js';

describe.skipIf(!databaseUrl)('organizations, members and invitations', () => {
  let context: TestApp;

  beforeAll(async () => {
    context = await createTestApp();
  });
  beforeEach(() => resetDatabase(context.prisma));
  afterAll(() => context.app.close());

  const owner = async (name = 'Loja da Ana', email = 'ana@teste.dev') => {
    const client = await signUp(context, email);
    const organizationId = await createOrganization(client, name);
    return { client, organizationId };
  };

  it('creates an organization with its owner and makes it active', async () => {
    const { client, organizationId } = await owner();
    const me = meSchema.parse((await client.get('/api/v1/me').expect(200)).body);
    expect(me.activeOrganizationId).toBe(organizationId);
    expect(me.organizations).toMatchObject([{ id: organizationId, role: 'owner' }]);
    const current = await client.get('/api/v1/organizations/current').expect(200);
    expect(organizationSchema.parse(current.body).name).toBe('Loja da Ana');
  });

  it('asks for an organization before any business route', async () => {
    const client = await signUp(context, 'ana@teste.dev');
    const response = await client.get('/api/v1/organizations/current').expect(409);
    expect(response.body.code).toBe('NO_ACTIVE_ORGANIZATION');
  });

  it('validates input with the shared schemas', async () => {
    const client = await signUp(context, 'ana@teste.dev');
    const response = await client
      .post('/api/v1/organizations')
      .send({ name: '  ', baseCurrency: 'XXX' })
      .expect(400);
    expect(response.body.code).toBe('VALIDATION_FAILED');
    expect(response.body.errors.map((e: { path: string }) => e.path)).toEqual([
      'name',
      'baseCurrency',
    ]);
  });

  it('switches between the organizations of the same user', async () => {
    const { client, organizationId: first } = await owner();
    const second = await createOrganization(client, 'Segunda loja');
    expect((await client.get('/api/v1/organizations/current')).body.id).toBe(second);
    await client.post('/api/v1/session/organization').send({ organizationId: first }).expect(204);
    expect((await client.get('/api/v1/organizations/current')).body.id).toBe(first);
  });

  it('restores an active organization on a new sign in', async () => {
    const { organizationId } = await owner();
    const again = createClient(context);
    await again
      .post('/api/v1/auth/sign-in/email')
      .send({ email: 'ana@teste.dev', password: 'uma-senha-de-teste-longa' })
      .expect(200);
    expect((await again.get('/api/v1/me')).body.activeOrganizationId).toBe(organizationId);
  });

  it('keeps members out of members and settings routes', async () => {
    const { client } = await owner();
    const member = await addMember(context, client, 'beto@teste.dev');
    await member.get('/api/v1/organizations/current').expect(200);
    for (const response of [
      await member.get('/api/v1/members'),
      await member.get('/api/v1/invitations'),
      await member.post('/api/v1/invitations').send({ email: 'x@teste.dev', role: 'owner' }),
      await member
        .patch('/api/v1/organizations/current')
        .send({ name: 'Minha', baseCurrency: 'BRL' }),
    ]) {
      expect(response.status).toBe(403);
      expect(response.body.code).toBe('OWNER_ONLY');
    }
  });

  it('lists members and applies role changes', async () => {
    const { client } = await owner();
    const member = await addMember(context, client, 'beto@teste.dev');
    const list = memberListSchema.parse((await client.get('/api/v1/members')).body);
    expect(list.map((m) => [m.email, m.role])).toEqual([
      ['ana@teste.dev', 'owner'],
      ['beto@teste.dev', 'member'],
    ]);
    const id = await membershipIdOf(client, 'beto@teste.dev');
    await client.patch(`/api/v1/members/${id}`).send({ role: 'owner' }).expect(204);
    await member.get('/api/v1/members').expect(200);
  });

  it('removes access immediately when a member is removed', async () => {
    const { client } = await owner();
    const member = await addMember(context, client, 'beto@teste.dev');
    const id = await membershipIdOf(client, 'beto@teste.dev');
    await client.delete(`/api/v1/members/${id}`).expect(204);
    await member.get('/api/v1/organizations/current').expect(409);
  });

  it('never leaves an organization without an owner', async () => {
    const { client } = await owner();
    const id = await membershipIdOf(client, 'ana@teste.dev');
    for (const response of [
      await client.delete(`/api/v1/members/${id}`),
      await client.patch(`/api/v1/members/${id}`).send({ role: 'member' }),
    ]) {
      expect(response.status).toBe(409);
      expect(response.body.code).toBe('LAST_OWNER');
    }
  });

  it('keeps one owner when two owners remove each other at once', async () => {
    const { client: ana } = await owner();
    const beto = await addMember(context, ana, 'beto@teste.dev', 'owner');
    const anaId = await membershipIdOf(ana, 'ana@teste.dev');
    const betoId = await membershipIdOf(ana, 'beto@teste.dev');
    const responses = await Promise.all([
      ana.delete(`/api/v1/members/${betoId}`),
      beto.delete(`/api/v1/members/${anaId}`),
    ]);
    // Uma vence; a outra é recusada (último proprietário ou acesso já removido), sem erro 500.
    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([204, 409]);
    expect(await context.prisma.membership.count({ where: { role: 'owner' } })).toBe(1);
  });

  it('lets only the invited e-mail accept', async () => {
    const { client } = await owner();
    const { token } = await invite(context, client, 'beto@teste.dev');
    const intruder = await signUp(context, 'carla@teste.dev');
    const response = await intruder.post('/api/v1/invitations/accept').send({ token }).expect(403);
    expect(response.body.code).toBe('INVITATION_EMAIL_MISMATCH');
    expect(await context.prisma.membership.count()).toBe(1);
  });

  it('matches the invited e-mail regardless of letter case', async () => {
    const { client } = await owner();
    const response = await client
      .post('/api/v1/invitations')
      .send({ email: 'Beto@Teste.dev', role: 'member' })
      .expect(201);
    expect(response.body.email).toBe('beto@teste.dev');
  });

  it('previews an invitation without a session', async () => {
    const { client } = await owner();
    const { token } = await invite(context, client, 'beto@teste.dev');
    const response = await createClient(context)
      .post('/api/v1/invitations/preview')
      .send({ token })
      .expect(200);
    expect(invitationPreviewSchema.parse(response.body)).toEqual({
      organizationName: 'Loja da Ana',
      email: 'beto@teste.dev',
      role: 'member',
    });
  });

  it('stores only a hash of the invitation token', async () => {
    const { client } = await owner();
    const { token } = await invite(context, client, 'beto@teste.dev');
    const stored = await context.prisma.invitation.findFirstOrThrow();
    expect(stored.tokenHash).not.toBe(token);
    expect(stored.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    ['expired', { expiresAt: new Date(Date.now() - 1000) }],
    ['revoked', { revokedAt: new Date() }],
  ])('refuses an %s invitation', async (_label, change) => {
    const { client } = await owner();
    const { id, token } = await invite(context, client, 'beto@teste.dev');
    await context.prisma.invitation.update({ where: { id }, data: change });
    const guest = await signUp(context, 'beto@teste.dev');
    const response = await guest.post('/api/v1/invitations/accept').send({ token }).expect(404);
    expect(response.body.code).toBe('INVITATION_INVALID');
  });

  it('uses an invitation only once and replaces older ones', async () => {
    const { client } = await owner();
    const first = await invite(context, client, 'beto@teste.dev');
    const second = await invite(context, client, 'beto@teste.dev');
    const pending = invitationListSchema.parse((await client.get('/api/v1/invitations')).body);
    expect(pending.map((i) => i.id)).toEqual([second.id]);
    const guest = await signUp(context, 'beto@teste.dev');
    await guest.post('/api/v1/invitations/accept').send({ token: first.token }).expect(404);
    await guest.post('/api/v1/invitations/accept').send({ token: second.token }).expect(204);
    await guest.post('/api/v1/invitations/accept').send({ token: second.token }).expect(404);
  });

  it('revokes a pending invitation', async () => {
    const { client } = await owner();
    const { id } = await invite(context, client, 'beto@teste.dev');
    await client.delete(`/api/v1/invitations/${id}`).expect(204);
    await client.delete(`/api/v1/invitations/${id}`).expect(404);
  });

  it('does not invite someone who is already a member', async () => {
    const { client } = await owner();
    const response = await client
      .post('/api/v1/invitations')
      .send({ email: 'ana@teste.dev', role: 'member' })
      .expect(409);
    expect(response.body.code).toBe('ALREADY_MEMBER');
  });

  it('limits how many invitations an organization sends per hour', async () => {
    const { client } = await owner();
    for (let index = 0; index < 20; index += 1) {
      await invite(context, client, `pessoa${index}@teste.dev`);
    }
    await client
      .post('/api/v1/invitations')
      .send({ email: 'mais-uma@teste.dev', role: 'member' })
      .expect(429);
  });

  it('records critical actions in an append-only audit log', async () => {
    const { client } = await owner();
    await addMember(context, client, 'beto@teste.dev');
    const id = await membershipIdOf(client, 'beto@teste.dev');
    await client.delete(`/api/v1/members/${id}`).expect(204);
    const events = await context.prisma.auditEvent.findMany({ orderBy: { occurredAt: 'asc' } });
    expect(events.map((event) => event.action)).toEqual([
      'organization.created',
      'invitation.created',
      'invitation.accepted',
      'member.removed',
    ]);
    const where = { id: events[0]!.id };
    await expect(
      context.prisma.auditEvent.update({ where, data: { action: 'outra' } }),
    ).rejects.toThrow(/append-only/);
    await expect(context.prisma.auditEvent.delete({ where })).rejects.toThrow(/append-only/);
  });
});
