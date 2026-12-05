import { authOptionsSchema } from '@ordely/contracts';
import { z } from 'zod';
import { ApiError, api } from '@/lib/api';

const redirectSchema = z.object({ url: z.url() });

const deviceSchema = z.object({
  token: z.string(),
  userAgent: z.string().nullish(),
  updatedAt: z.coerce.date(),
});
export type Device = z.output<typeof deviceSchema>;

export const auth = {
  options: () => api.get('/auth-options', authOptionsSchema),
  signIn: (email: string, password: string, callbackURL: string) =>
    api.post('/auth/sign-in/email', { email, password, callbackURL }),
  signUp: (input: { name: string; email: string; password: string; callbackURL: string }) =>
    api.post('/auth/sign-up/email', input),
  signOut: () => api.post('/auth/sign-out'),
  updateName: (name: string) => api.post('/auth/update-user', { name }),
  /** Trocar a senha encerra as outras sessões. */
  changePassword: (currentPassword: string, newPassword: string) =>
    api.post('/auth/change-password', {
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    }),
  devices: () => api.get('/auth/list-sessions', z.array(deviceSchema)),
  currentDevice: () =>
    api.get('/auth/get-session', z.object({ session: z.object({ token: z.string() }) })),
  endDevice: (token: string) => api.post('/auth/revoke-session', { token }),
  endOtherDevices: () => api.post('/auth/revoke-other-sessions'),
  /** Manda ao e-mail o link que apaga a conta; só o link apaga. */
  requestAccountDeletion: () => api.post('/account/deletion'),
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
  INVALID_PASSWORD: 'A senha atual não confere.',
  CREDENTIAL_ACCOUNT_NOT_FOUND:
    'Sua conta entra com o Google e não tem senha. Para criar uma, use "Esqueci a senha".',
  SESSION_NOT_FRESH: 'Entre de novo para fazer isto.',
  LAST_OWNER:
    'Nenhuma outra pessoa é Proprietário de uma das suas lojas. Passe o perfil a alguém em Equipe ou peça a exclusão da loja antes.',
};

/** Mensagens em português para os erros de acesso. */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir. Tente novamente.';
  if (error.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  return MESSAGES[error.code] ?? error.message;
}
