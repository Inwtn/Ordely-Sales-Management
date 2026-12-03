import type { OrderDto, OrderSummaryDto, OrganizationDto } from '@ordely/contracts';
import { amountIn, balanceOf } from './labels';

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

type Store = Pick<OrganizationDto, 'name' | 'messageGreeting' | 'messageFooter'>;

const greeting = (store: Store, customer: string) =>
  (store.messageGreeting ?? 'Olá, {nome}.').replaceAll('{nome}', firstName(customer));

const footer = (store: Store) => (store.messageFooter ? ['', store.messageFooter] : []);

/** Texto de "Enviar proposta" (PRODUCT §6.11). */
export function orderSummaryText(order: OrderDto, store: Store): string {
  const amount = amountIn(order.currency);
  const lines = [
    `${greeting(store, order.customer.name)} Pedido #${order.number} na ${store.name}:`,
    '',
    ...order.items.map(
      (item) => `${item.quantity}x ${item.productName}: ${amount(item.subtotalMinor)}`,
    ),
    '',
  ];
  if (order.discountMinor !== '0') lines.push(`Desconto: ${amount(order.discountMinor)}`);
  lines.push(`Total: ${amount(order.totalMinor)}`, `Pago: ${amount(order.paidMinor)}`);
  if (order.lifecycle === 'confirmed') lines.push(`Saldo: ${amount(balanceOf(order))}`);
  if (order.lifecycle === 'cancelled') lines.push('Pedido cancelado.');
  return [...lines, ...footer(store)].join('\n');
}

/** Texto de "Enviar saldo": os pedidos confirmados que ainda têm o que receber. */
export function balanceText(
  customerName: string,
  orders: readonly OrderSummaryDto[],
  store: Store,
  totalMinor: string,
): string {
  const amount = amountIn(orders[0]?.currency ?? 'BRL');
  return [
    `${greeting(store, customerName)} Seus pedidos em aberto na ${store.name}:`,
    '',
    ...orders.map(
      (order) =>
        `#${order.number}: total ${amount(order.totalMinor)}, saldo ${amount(balanceOf(order))}`,
    ),
    '',
    `Saldo total: ${amount(totalMinor)}`,
    ...footer(store),
  ].join('\n');
}

/** Sem número em formato internacional, o WhatsApp pergunta para quem enviar. */
export function whatsappUrl(phone: string | null, text: string): string {
  const number = phone?.startsWith('+') ? phone.slice(1) : '';
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}
