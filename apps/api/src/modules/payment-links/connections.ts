import { ConflictException } from '@nestjs/common';
import type { PaymentProvider } from '@ordely/domain';
import type { Env } from '../../infrastructure/env.js';
import type { MercadoPagoApi } from '../../infrastructure/payment-gateways.js';
import type { TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { keyRingOf, open, seal } from '../../infrastructure/secret-box.js';

const PURPOSE = 'payment-provider';
/** Renova o token do Mercado Pago quando falta menos que isto para vencer. */
const RENEW_BEFORE_MS = 7 * 24 * 60 * 60 * 1000;

interface MercadoPagoSecret {
  accessToken: string;
  refreshToken: string | null;
}

export const sealTokens = (secret: MercadoPagoSecret, env: Env, organizationId: string) =>
  seal(JSON.stringify(secret), keyRingOf(env), PURPOSE, organizationId);

export const providerMissing = () =>
  new ConflictException({
    code: 'PAYMENT_PROVIDER_MISSING',
    message: 'A loja não tem uma conta de recebimento conectada.',
  });

/** A conta da loja (a do contexto) no provedor. */
export async function connectionOf(prisma: TenantPrisma, provider: PaymentProvider) {
  const found = await prisma.paymentConnection.findFirst({ where: { provider } });
  if (!found) throw providerMissing();
  return found;
}

/** O token de acesso do Mercado Pago da loja, renovado se estiver perto de vencer. */
export async function mercadoPagoToken(
  prisma: TenantPrisma,
  api: MercadoPagoApi,
  env: Env,
): Promise<string> {
  const connection = await connectionOf(prisma, 'mercadopago');
  const { organizationId } = connection;
  const secret = JSON.parse(
    open(connection.secret ?? '', keyRingOf(env), PURPOSE, organizationId),
  ) as MercadoPagoSecret;
  const expiring =
    connection.expiresAt && connection.expiresAt.getTime() - Date.now() < RENEW_BEFORE_MS;
  if (!expiring || !secret.refreshToken) return secret.accessToken;

  const tokens = await api.refresh(secret.refreshToken);
  await prisma.paymentConnection.update({
    where: { id: connection.id },
    data: {
      secret: sealTokens(
        {
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken ?? secret.refreshToken,
        },
        env,
        organizationId,
      ),
      expiresAt: new Date(Date.now() + tokens.expiresIn * 1000),
    },
  });
  return tokens.accessToken;
}
