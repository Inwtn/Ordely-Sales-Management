import type { UnappliedPaymentDto } from '@ordely/contracts';
import { PAYMENT_PROVIDERS, type PaymentProvider } from '@ordely/domain';
import type { TenantPrisma } from '../../infrastructure/tenant-prisma.js';

/** O provedor confirmou um pagamento pelo link que não coube no pedido. */
export const UNAPPLIED = 'payment_link.unapplied';
/** Alguém da loja devolveu ou acertou esse dinheiro. */
export const UNAPPLIED_RESOLVED = 'payment_link.unapplied_resolved';

interface UnappliedData {
  provider?: unknown;
  providerPaymentId?: unknown;
  amountMinor?: unknown;
}

const isProvider = (value: unknown): value is PaymentProvider =>
  PAYMENT_PROVIDERS.includes(value as PaymentProvider);

/** A mesma chave que o pagamento teria se tivesse sido lançado. */
export const unappliedKey = (provider: PaymentProvider, providerPaymentId: string) =>
  `${provider}:${providerPaymentId}`;

/**
 * O dinheiro pago pelo link que ainda espera a loja: vem do histórico (só inserção), menos o que
 * foi marcado como resolvido e o que acabou lançado no pedido depois.
 */
export async function unappliedPayments(
  prisma: Pick<TenantPrisma, 'auditEvent' | 'payment'>,
  orderId: string,
): Promise<UnappliedPaymentDto[]> {
  const events = await prisma.auditEvent.findMany({
    where: { orderId, action: { in: [UNAPPLIED, UNAPPLIED_RESOLVED] } },
    orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
  });
  const open = new Map<string, UnappliedPaymentDto>();
  for (const event of events) {
    const data = (event.data ?? {}) as UnappliedData;
    if (!isProvider(data.provider) || typeof data.providerPaymentId !== 'string') continue;
    const key = unappliedKey(data.provider, data.providerPaymentId);
    if (event.action === UNAPPLIED_RESOLVED) {
      open.delete(key);
    } else if (!open.has(key) && typeof data.amountMinor === 'string') {
      open.set(key, {
        provider: data.provider,
        providerPaymentId: data.providerPaymentId,
        amountMinor: data.amountMinor,
        occurredAt: event.occurredAt.toISOString(),
      });
    }
  }
  if (open.size === 0) return [];
  const recorded = await prisma.payment.findMany({
    where: { orderId, idempotencyKey: { in: [...open.keys()] } },
    select: { idempotencyKey: true },
  });
  for (const payment of recorded) open.delete(payment.idempotencyKey ?? '');
  return [...open.values()];
}
