import {
  type AcquisitionState,
  type FinancialStatus,
  type FulfillmentStatus,
  type Money,
  type PendingDemand,
  acquisitionState,
  convert,
  financialStatus,
  fulfillmentStatus,
  money,
  parseExchangeRate,
  sum,
} from '@ordely/domain';
import type { Order, OrderItem, Product, PrototypeState } from './model';

export const BASE_CURRENCY = 'BRL';
export const SUGGESTED_USD_RATE = '5.42';

export function allocatedQuantity(state: PrototypeState, itemId: string): number {
  return state.allocations
    .filter((allocation) => allocation.itemId === itemId)
    .reduce((total, allocation) => total + allocation.quantity, 0);
}

export function leftoverQuantity(state: PrototypeState, productId: string): number {
  return state.purchases
    .filter((purchase) => purchase.productId === productId)
    .reduce((total, purchase) => {
      const used = state.allocations
        .filter((allocation) => allocation.purchaseId === purchase.id)
        .reduce((sumUsed, allocation) => sumUsed + allocation.quantity, 0);
      return total + purchase.quantity - used;
    }, 0);
}

export interface ItemView extends OrderItem {
  allocatedQuantity: number;
  subtotalMinor: bigint;
}

export interface OrderView {
  order: Order;
  customerName: string;
  items: ItemView[];
  subtotalMinor: bigint;
  totalMinor: bigint;
  paidMinor: bigint;
  balanceMinor: bigint;
  fulfillment: FulfillmentStatus;
  financial: FinancialStatus;
}

export function orderView(state: PrototypeState, order: Order): OrderView {
  const items = order.items.map((item) => ({
    ...item,
    allocatedQuantity: allocatedQuantity(state, item.id),
    subtotalMinor: item.unitPriceMinor * BigInt(item.quantity),
  }));
  const subtotalMinor = items.reduce((total, item) => total + item.subtotalMinor, 0n);
  const totalMinor = subtotalMinor - order.discountMinor;
  const paidMinor = order.payments.reduce((total, payment) => total + payment.amountMinor, 0n);
  return {
    order,
    customerName: state.customers.find((c) => c.id === order.customerId)?.name ?? '—',
    items,
    subtotalMinor,
    totalMinor,
    paidMinor,
    balanceMinor: totalMinor - paidMinor,
    fulfillment: fulfillmentStatus(order.lifecycle, items),
    financial: financialStatus({
      lifecycle: order.lifecycle,
      totalMinor,
      paidMinor,
      hasRefunds: false,
    }),
  };
}

export function pendingDemands(state: PrototypeState, productId: string): PendingDemand[] {
  return state.orders
    .filter((order) => order.lifecycle === 'confirmed')
    .flatMap((order) =>
      order.items
        .filter((item) => item.productId === productId)
        .map((item) => ({
          itemId: item.id,
          orderNumber: order.number,
          confirmedAt: order.confirmedAt,
          pendingQuantity: item.quantity - allocatedQuantity(state, item.id),
        })),
    )
    .filter((demand) => demand.pendingQuantity > 0);
}

export interface LinkedOrder {
  itemId: string;
  orderId: string;
  orderNumber: number;
  customerName: string;
  quantity: number;
  allocated: number;
}

export interface PurchaseRow {
  product: Product;
  needed: number;
  bought: number;
  missing: number;
  excess: number;
  state: AcquisitionState;
  estimated: Money | null;
  spent: Money;
  linked: LinkedOrder[];
}

export function purchaseRows(state: PrototypeState): PurchaseRow[] {
  const cyclePurchaseIds = new Set(state.purchases.filter((p) => p.inCycle).map((p) => p.id));
  const rate = parseExchangeRate(SUGGESTED_USD_RATE);

  return state.products.flatMap((product) => {
    const purchases = state.purchases.filter((p) => p.inCycle && p.productId === product.id);
    const fromCycle = state.allocations.filter((a) => cyclePurchaseIds.has(a.purchaseId));
    const linked = state.orders
      .filter((order) => order.lifecycle === 'confirmed')
      .sort((a, b) => a.confirmedAt.getTime() - b.confirmedAt.getTime() || a.number - b.number)
      .flatMap((order) =>
        order.items
          .filter((item) => item.productId === product.id)
          .map((item) => {
            const allocated = allocatedQuantity(state, item.id);
            const allocatedFromCycle = fromCycle
              .filter((a) => a.itemId === item.id)
              .reduce((total, a) => total + a.quantity, 0);
            return {
              itemId: item.id,
              orderId: order.id,
              orderNumber: order.number,
              customerName: state.customers.find((c) => c.id === order.customerId)?.name ?? '—',
              // Demanda que cabe a este ciclo: o pendente mais o que ele já atendeu.
              quantity: item.quantity - allocated + allocatedFromCycle,
              allocated: allocatedFromCycle,
            };
          }),
      )
      .filter((link) => link.quantity > 0);

    const needed = linked.reduce((total, link) => total + link.quantity, 0);
    const bought = purchases.reduce((total, p) => total + p.quantity, 0);
    if (needed === 0 && bought === 0) return [];

    const allocated = linked.reduce((total, link) => total + link.allocated, 0);
    const cost = product.estimatedCostUsdMinor;
    return [
      {
        product,
        needed,
        bought,
        missing: needed - allocated,
        excess: bought - allocated,
        state: acquisitionState({
          needed,
          bought,
          markedUnavailable: state.unavailableProductIds.includes(product.id),
        }),
        estimated:
          cost === null ? null : convert(money(cost * BigInt(needed), 'USD'), BASE_CURRENCY, rate),
        spent: sum(
          purchases.map((p) =>
            convert(
              money(p.unitCostMinor * BigInt(p.quantity), p.currency),
              BASE_CURRENCY,
              parseExchangeRate(p.exchangeRate),
            ),
          ),
          BASE_CURRENCY,
        ),
        linked,
      },
    ];
  });
}

export interface Dashboard {
  overdue: OrderView[];
  ready: OrderView[];
  deliveredOwing: OrderView[];
  unavailable: PurchaseRow[];
  salesMinor: bigint;
  receivedMinor: bigint;
  receivableMinor: bigint;
  realizedProfitMinor: bigint;
  awaitingPurchase: number;
}

/** Custo realizado: unidades alocadas ao custo da compra de origem, arredondado por alocação. */
export function realizedCostMinor(state: PrototypeState, view: OrderView): bigint {
  const itemIds = new Set(view.items.map((item) => item.id));
  return state.allocations
    .filter((allocation) => itemIds.has(allocation.itemId))
    .reduce((total, allocation) => {
      const purchase = state.purchases.find((p) => p.id === allocation.purchaseId);
      if (!purchase) return total;
      const cost = convert(
        money(purchase.unitCostMinor * BigInt(allocation.quantity), purchase.currency),
        BASE_CURRENCY,
        parseExchangeRate(purchase.exchangeRate),
      );
      return total + cost.amountMinor;
    }, 0n);
}

/** Indicadores de PRODUCT.md §8, com o mês de `now` como período. */
export function dashboard(state: PrototypeState, now: Date): Dashboard {
  const month = (date: Date) => date.toISOString().slice(0, 7);
  const today = now.toISOString().slice(0, 10);
  const views = state.orders
    .filter((order) => order.lifecycle === 'confirmed')
    .map((order) => orderView(state, order));
  const total = (values: bigint[]) => values.reduce((sumMinor, value) => sumMinor + value, 0n);
  const delivered = views.filter((view) => view.fulfillment === 'delivered');

  return {
    overdue: views.filter(
      (view) =>
        view.fulfillment !== 'delivered' &&
        view.order.expectedDate !== null &&
        view.order.expectedDate < today,
    ),
    ready: views.filter((view) => view.fulfillment === 'ready_for_delivery'),
    deliveredOwing: delivered.filter((view) => view.balanceMinor > 0n),
    unavailable: purchaseRows(state).filter(
      (row) => row.state === 'unavailable' && row.missing > 0,
    ),
    salesMinor: total(
      views
        .filter((view) => month(view.order.confirmedAt) === month(now))
        .map((view) => view.totalMinor),
    ),
    receivedMinor: total(
      state.orders
        .flatMap((order) => order.payments)
        .filter((payment) => month(payment.paidAt) === month(now))
        .map((payment) => payment.amountMinor),
    ),
    receivableMinor: total(views.map((view) => view.balanceMinor)),
    realizedProfitMinor: total(
      delivered.map((view) => view.totalMinor - realizedCostMinor(state, view)),
    ),
    awaitingPurchase: views.filter((view) => view.fulfillment === 'awaiting_purchase').length,
  };
}
