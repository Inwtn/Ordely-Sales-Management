import { PASSWORD_MIN_LENGTH } from '@ordely/contracts';
import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { actionEmail } from '../../infrastructure/email-template.js';
import type { Env } from '../../infrastructure/env.js';
import type { Mailer } from '../../infrastructure/mailer.js';
import type { PrismaService } from '../../infrastructure/prisma.service.js';

export const AUTH_BASE_PATH = '/api/v1/auth';
export const AUTH = Symbol('AUTH');

const DAY_IN_SECONDS = 60 * 60 * 24;

export function createAuth(env: Env, prisma: PrismaService, mailer: Mailer) {
  return betterAuth({
    appName: 'Ordely',
    baseURL: env.APP_URL,
    basePath: AUTH_BASE_PATH,
    secret: env.AUTH_SECRET,
    trustedOrigins: [env.APP_URL],
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    telemetry: { enabled: false },
    advanced: {
      cookiePrefix: 'ordely',
      // Os IDs UUID v7 são gerados pelo Prisma, como nas demais tabelas.
      database: { generateId: false },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: ({ user, url }) =>
        mailer.send(
          actionEmail(env.APP_URL, {
            to: user.email,
            subject: 'Redefinir sua senha da Ordely',
            title: 'Escolha uma nova senha',
            message: 'Recebemos um pedido para trocar a senha da sua conta.',
            details: [{ label: 'Conta', value: user.email }],
            action: { label: 'Criar nova senha', url },
            note: 'O link vale por 1 hora. Se você não pediu, ignore esta mensagem: sua senha continua a mesma.',
          }),
        ),
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      sendVerificationEmail: ({ user, url }) =>
        mailer.send(
          actionEmail(env.APP_URL, {
            to: user.email,
            subject: 'Confirme seu e-mail na Ordely',
            title: 'Confirme seu e-mail',
            message: 'Falta só este passo para ativar sua conta.',
            details: [{ label: 'Conta', value: user.email }],
            action: { label: 'Confirmar e-mail', url },
            note: 'O link vale por 1 hora. Se você não criou uma conta na Ordely, ignore esta mensagem.',
          }),
        ),
    },
    // O vínculo automático com o Google exige que o e-mail local já esteja verificado (padrão
    // da biblioteca), o que impede alguém de "pré-registrar" o e-mail de outra pessoa.
    socialProviders:
      env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
              prompt: 'select_account',
            },
          }
        : {},
    session: {
      expiresIn: 30 * DAY_IN_SECONDS,
      updateAge: DAY_IN_SECONDS,
      additionalFields: {
        activeOrganizationId: { type: 'string', required: false, input: false },
      },
    },
    databaseHooks: {
      session: {
        create: {
          before: async (session) => {
            const membership = await prisma.membership.findFirst({
              where: { userId: session.userId, deactivatedAt: null },
              orderBy: { createdAt: 'asc' },
            });
            return { data: { ...session, activeOrganizationId: membership?.organizationId } };
          },
        },
      },
    },
    // Contador no banco, compartilhado entre instâncias (ARCHITECTURE.md §6).
    rateLimit: {
      enabled: true,
      storage: 'database',
      window: 60,
      max: 100,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/request-password-reset': { window: 300, max: 3 },
        '/send-verification-email': { window: 300, max: 3 },
        '/change-password': { window: 300, max: 5 },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
