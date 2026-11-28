import { authOptionsSchema } from '@ordely/contracts';
import { z } from 'zod';
import { ApiError, api } from '@/lib/api';

const redirectSchema = z.object({ url: z.url() });

export const auth = {
  options: () => api.get('/auth-options', authOptionsSchema),
  signIn: (email: string, password: string, callbackURL: string) =>
    api.post('/auth/sign-in/email', { email, password, callbackURL }),
  signUp: (input: { name: string; email: string; password: string; callbackURL: string }) =>
    api.post('/auth/sign-up/email', input),
  signOut: () => api.post('/auth/sign-out'),
  requestPasswordReset: (email: string) =>
    api.post('/auth/request-password-reset', { email, redirectTo: '/redefinir-senha' }),
  resetPassword: (token: string, newPassword: string) =>
    api.post('/auth/reset-password', { token, newPassword }),
  async signInWithGoogle(callbackURL: string): Promise<void> {
    const response = await api.post('/auth/sign-in/social', {
      provider: 'google',
      callbackURL,
      errorCallbackURL: '/entrar',
    });
    window.location.assign(redirectSchema.parse(response).url);
  },
};

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'E-mail ou senha incorretos.',
  EMAIL_NOT_VERIFIED: 'Confirme seu e-mail para entrar. Enviamos um novo link.',
  PASSWORD_TOO_SHORT: 'A senha precisa de pelo menos 10 caracteres.',
  PASSWORD_TOO_LONG: 'A senha é longa demais.',
  INVALID_TOKEN: 'Este link expirou. Peça um novo.',
};

/** Mensagens em português para os erros de acesso. */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir. Tente novamente.';
  if (error.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  return MESSAGES[error.code] ?? error.message;
}
