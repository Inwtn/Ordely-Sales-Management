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

const twoFactorSetupSchema = z.object({ totpURI: z.string(), backupCodes: z.array(z.string()) });
export type TwoFactorSetup = z.output<typeof twoFactorSetupSchema>;
const backupCodesSchema = z.object({ backupCodes: z.array(z.string()) });

/** A senha confere, mas a conta pede o código do aplicativo autenticador. */
export const needsSecondFactor = (response: unknown) =>
  z.object({ twoFactorRedirect: z.literal(true) }).safeParse(response).success;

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
  /** Segundo passo da entrada: o código do aplicativo ou um código de reserva. */
  verifySecondFactor: (code: string, backup: boolean) =>
    api.post(`/auth/two-factor/${backup ? 'verify-backup-code' : 'verify-totp'}`, {
      code: backup ? code.trim() : code.replace(/\s/g, ''),
    }),
  /** Prepara o segundo fator; só liga depois de confirmar um código (`confirmTwoFactor`). */
  async startTwoFactor(password: string): Promise<TwoFactorSetup> {
    return twoFactorSetupSchema.parse(await api.post('/auth/two-factor/enable', { password }));
  },
  confirmTwoFactor: (code: string) =>
    api.post('/auth/two-factor/verify-totp', { code: code.replace(/\s/g, '') }),
  disableTwoFactor: (password: string) => api.post('/auth/two-factor/disable', { password }),
  /** Troca os códigos de reserva; os anteriores deixam de valer. */
  async newBackupCodes(password: string): Promise<string[]> {
    const response = await api.post('/auth/two-factor/generate-backup-codes', { password });
    return backupCodesSchema.parse(response).backupCodes;
  },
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
  INVALID_CODE: 'Código incorreto. Confira o aplicativo e digite o código atual.',
  INVALID_BACKUP_CODE: 'Código de reserva incorreto ou já usado.',
  INVALID_TWO_FACTOR_COOKIE: 'O tempo para informar o código acabou. Entre de novo.',
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'Muitas tentativas erradas. Entre de novo.',
  ACCOUNT_TEMPORARILY_LOCKED: 'Muitas tentativas erradas. Aguarde alguns minutos e entre de novo.',
  LAST_OWNER:
    'Nenhuma outra pessoa é Proprietário de uma das suas lojas. Passe o perfil a alguém em Equipe ou peça a exclusão da loja antes.',
};

/** Mensagens em português para os erros de acesso. */
export function authErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Não foi possível concluir. Tente novamente.';
  if (error.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.';
  return MESSAGES[error.code] ?? error.message;
}
