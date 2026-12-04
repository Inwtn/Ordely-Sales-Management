import { z } from 'zod';

const optionalSecret = z
  .string()
  .optional()
  .transform((value) => value || undefined);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    API_PORT: z.coerce.number().int().positive().default(3001),
    // Definida por provedores de hospedagem; tem prioridade sobre API_PORT.
    PORT: z.coerce.number().int().positive().optional(),
    DATABASE_URL: z.string().min(1),
    // O banco embutido do desenvolvimento aceita uma consulta por vez: usar 1 com ele.
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    // Endereço público do web. Origem confiável e base dos links enviados por e-mail.
    APP_URL: z.url().default('http://localhost:3000'),
    AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: optionalSecret,
    GOOGLE_CLIENT_SECRET: optionalSecret,
    // Remetente padrão: uma conta Gmail com senha de app. Tem prioridade sobre o Resend.
    GMAIL_USER: optionalSecret,
    // O Google mostra a senha em blocos de quatro: os espaços são ignorados.
    GMAIL_APP_PASSWORD: optionalSecret.transform((value) => value?.replace(/\s/g, '')),
    // Alternativa pelo Resend, que exige domínio. Sem nenhum provedor, produção não envia.
    RESEND_API_KEY: optionalSecret,
    EMAIL_FROM: optionalSecret,
    // Erros 500 vão para o Sentry. Sem o DSN, nada sai daqui (OPERATIONS, "Acompanhar o serviço").
    SENTRY_DSN: optionalSecret,
    // O aplicativo da Ordely no Mercado Pago, para a loja conectar a própria conta (ROADMAP E11).
    MERCADOPAGO_CLIENT_ID: optionalSecret,
    MERCADOPAGO_CLIENT_SECRET: optionalSecret,
    // Quem cuida da plataforma e vê a administração das assinaturas: e-mails separados por vírgula.
    PLATFORM_ADMIN_EMAILS: optionalSecret.transform((value) =>
      (value ?? '')
        .split(',')
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  })
  .refine((env) => Boolean(env.GOOGLE_CLIENT_ID) === Boolean(env.GOOGLE_CLIENT_SECRET), {
    path: ['GOOGLE_CLIENT_SECRET'],
    message: 'Defina as duas credenciais do Google ou nenhuma.',
  })
  .refine((env) => Boolean(env.GMAIL_USER) === Boolean(env.GMAIL_APP_PASSWORD), {
    path: ['GMAIL_APP_PASSWORD'],
    message: 'Defina o endereço do Gmail e a senha de app, ou nenhum dos dois.',
  })
  .refine((env) => Boolean(env.MERCADOPAGO_CLIENT_ID) === Boolean(env.MERCADOPAGO_CLIENT_SECRET), {
    path: ['MERCADOPAGO_CLIENT_SECRET'],
    message: 'Defina as duas credenciais do Mercado Pago ou nenhuma.',
  })
  .refine((env) => Boolean(env.RESEND_API_KEY) === Boolean(env.EMAIL_FROM), {
    path: ['EMAIL_FROM'],
    message: 'Defina a chave do Resend e o remetente, ou nenhum dos dois.',
  })
  // Em produção, um endereço local denunciaria configuração esquecida.
  .refine((env) => env.NODE_ENV !== 'production' || new URL(env.APP_URL).protocol === 'https:', {
    path: ['APP_URL'],
    message: 'Em produção, o endereço do web precisa usar HTTPS.',
  });

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Na Vercel, o endereço de produção já é conhecido pela plataforma.
  const vercelDomain = source['VERCEL_PROJECT_PRODUCTION_URL'];
  const appUrl = source['APP_URL'] || (vercelDomain ? `https://${vercelDomain}` : undefined);
  const parsed = envSchema.safeParse({ ...source, APP_URL: appUrl });
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  return parsed.data;
}
