export type OrderLifecycle = 'draft' | 'confirmed' | 'cancelled';

export type FulfillmentStatus =
  | 'draft'
  | 'awaiting_purchase'
  | 'partially_fulfilled'
  | 'ready_for_delivery'
  | 'delivered'
  | 'cancelled';

export type FinancialStatus = 'pending' | 'partially_paid' | 'paid' | 'refunded';

export interface ItemQuantities {
  readonly quantity: number;
  readonly allocatedQuantity: number;
  readonly deliveredQuantity: number;
}

export function fulfillmentStatus(
  lifecycle: OrderLifecycle,
  items: readonly ItemQuantities[],
): FulfillmentStatus {
  if (lifecycle !== 'confirmed') return lifecycle;
  const total = (pick: (item: ItemQuantities) => number) =>
    items.reduce((sum, item) => sum + pick(item), 0);
  const ordered = total((item) => item.quantity);
  const allocated = total((item) => item.allocatedQuantity);
  const delivered = total((item) => item.deliveredQuantity);

  if (delivered === ordered) return 'delivered';
  if (allocated === ordered) return 'ready_for_delivery';
  return allocated > 0 ? 'partially_fulfilled' : 'awaiting_purchase';
}

export function financialStatus(input: {
  lifecycle: OrderLifecycle;
  totalMinor: bigint;
  paidMinor: bigint;
  hasRefunds: boolean;
}): FinancialStatus {
  if (input.lifecycle === 'cancelled' && input.paidMinor === 0n && input.hasRefunds) {
    return 'refunded';
  }
  // Um pedido confirmado de total zero (brinde) já nasce pago.
  const settled = input.paidMinor >= input.totalMinor;
  if (settled && (input.paidMinor > 0n || input.lifecycle === 'confirmed')) return 'paid';
  return input.paidMinor === 0n ? 'pending' : 'partially_paid';
}
