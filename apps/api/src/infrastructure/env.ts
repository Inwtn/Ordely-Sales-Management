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
  })
  .refine((env) => Boolean(env.GOOGLE_CLIENT_ID) === Boolean(env.GOOGLE_CLIENT_SECRET), {
    path: ['GOOGLE_CLIENT_SECRET'],
    message: 'Defina as duas credenciais do Google ou nenhuma.',
  });

export type Env = z.infer<typeof envSchema>;

export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  return parsed.data;
}
