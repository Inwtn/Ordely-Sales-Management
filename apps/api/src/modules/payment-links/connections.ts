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
export async function connectionOf(
  prisma: Pick<TenantPrisma, 'paymentConnection'>,
  provider: PaymentProvider,
) {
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
  const read = (connection: Awaited<ReturnType<typeof connectionOf>>) => {
    const secret = JSON.parse(
      open(connection.secret ?? '', keyRingOf(env), PURPOSE, connection.organizationId),
    ) as MercadoPagoSecret;
    const expiring =
      connection.expiresAt !== null &&
      connection.expiresAt.getTime() - Date.now() < RENEW_BEFORE_MS;
    return { secret, renew: expiring && secret.refreshToken !== null };
  };
  const first = read(await connectionOf(prisma, 'mercadopago'));
  if (!first.renew) return first.secret.accessToken;

  // O token de renovação vale uma vez: duas renovações juntas, uma perderia a conexão. A trava
  // na linha faz a segunda esperar e usar o token que a primeira gravou.
  return prisma.$transaction(
    async (tx) => {
      const connection = await connectionOf(tx, 'mercadopago');
      await tx.$queryRaw`
        SELECT id FROM payment_connections
        WHERE organization_id = ${connection.organizationId}::uuid AND id = ${connection.id}::uuid
        FOR UPDATE`;
      const locked = await tx.paymentConnection.findFirstOrThrow({ where: { id: connection.id } });
      const { secret, renew } = read(locked);
      if (!renew) return secret.accessToken;
      let tokens: Awaited<ReturnType<MercadoPagoApi['refresh']>>;
      try {
        tokens = await api.refresh(secret.refreshToken!);
      } catch (error) {
        // Ainda faltam dias para vencer: usa o token atual e tenta renovar na próxima vez.
        if (locked.expiresAt && locked.expiresAt.getTime() > Date.now()) {
          return secret.accessToken;
        }
        throw error;
      }
      await tx.paymentConnection.update({
        where: { id: locked.id },
        data: {
          secret: sealTokens(
            {
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken ?? secret.refreshToken,
            },
            env,
            locked.organizationId,
          ),
          expiresAt: new Date(Date.now() + tokens.expiresIn * 1000),
        },
      });
      return tokens.accessToken;
    },
    { timeout: 20_000 },
  );
}
