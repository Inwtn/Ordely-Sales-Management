import { subscriptionSchema } from '@ordely/contracts';
import { api } from '@/lib/api';

export const SUBSCRIPTION_KEY = ['subscription'] as const;

export const plansApi = {
  subscription: () => api.get('/subscription', subscriptionSchema),
};

/** Baixa o arquivo com os dados da loja. Vale também com a assinatura vencida. */
export async function downloadStoreData(): Promise<void> {
  const response = await fetch('/api/v1/organizations/current/export');
  if (!response.ok) throw new Error('Não foi possível exportar os dados. Tente novamente.');
  const name = /filename="([^"]+)"/.exec(response.headers.get('content-disposition') ?? '')?.[1];
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = name ?? 'ordely-dados.json';
  link.click();
  URL.revokeObjectURL(url);
}
