import { type CurrencyCode, formatSku, planAllocation } from '@ordely/domain';
import type { Order, PaymentMethod, PrototypeState } from './model';
import { allocatedQuantity, leftoverQuantity, orderView, pendingDemands } from './selectors';

export interface NewOrderItem {
  productId: string;
  quantity: number;
  unitPriceMinor: bigint;
  useLeftover: boolean;
}

export type Action =
  | { type: 'createCustomer'; id: string; name: string }
  | { type: 'createProduct'; id: string; name: string }
  | {
      type: 'createOrder';
      id: string;
      customerId: string;
      draft: boolean;
      items: NewOrderItem[];
      discountMinor: bigint;
      expectedDate: string | null;
      notes: string;
      advance: { amountMinor: bigint; method: PaymentMethod } | null;
      at: Date;
    }
  | {
      type: 'registerPurchase';
      productId: string;
      quantity: number;
      unitCostMinor: bigint;
      currency: CurrencyCode;
      exchangeRate: string;
      at: Date;
    }
  | { type: 'undoPurchase'; purchaseId: string; at: Date }
  | { type: 'toggleUnavailable'; productId: string }
  | { type: 'confirmDelivery'; orderId: string; quantities: Record<string, number>; at: Date }
  | {
      type: 'registerPayment';
      orderId: string;
      amountMinor: bigint;
      method: PaymentMethod;
      at: Date;
    };

function updateOrder(
  state: PrototypeState,
  orderId: string,
  update: (order: Order) => Order,
): PrototypeState {
  return {
    ...state,
    orders: state.orders.map((order) => (order.id === orderId ? update(order) : order)),
  };
}

function createOrder(
  state: PrototypeState,
  action: Extract<Action, { type: 'createOrder' }>,
): PrototypeState {
  const number = state.nextOrderNumber;
  const items = action.items.map((item, index) => ({
    id: `${action.id}-item-${index}`,
    productId: item.productId,
    productName: state.products.find((p) => p.id === item.productId)?.name ?? '',
    unitPriceMinor: item.unitPriceMinor,
    quantity: item.quantity,
    deliveredQuantity: 0,
  }));
  const order: Order = {
    id: action.id,
    number,
    customerId: action.customerId,
    lifecycle: action.draft ? 'draft' : 'confirmed',
    confirmedAt: action.at,
    items,
    discountMinor: action.discountMinor,
    expectedDate: action.expectedDate,
    notes: action.notes,
    payments:
      action.advance && action.advance.amountMinor > 0n
        ? [{ id: `${action.id}-pay`, paidAt: action.at, advance: true, ...action.advance }]
        : [],
    history: [{ at: action.at, text: action.draft ? 'Rascunho salvo' : 'Pedido confirmado' }],
  };

  let next: PrototypeState = {
    ...state,
    orders: [order, ...state.orders],
    nextOrderNumber: number + 1,
  };
  if (action.draft) return next;

  action.items.forEach((requested, index) => {
    const item = items[index];
    if (!requested.useLeftover || !item) return;
    let pending = Math.min(item.quantity, leftoverQuantity(next, item.productId));
    // Sobras saem da compra mais antiga primeiro (PRODUCT.md §6.6).
    for (const purchase of next.purchases.filter((p) => p.productId === item.productId)) {
      const used = next.allocations
        .filter((a) => a.purchaseId === purchase.id)
        .reduce((total, a) => total + a.quantity, 0);
      const quantity = Math.min(pending, purchase.quantity - used);
      if (quantity <= 0) continue;
      next = {
        ...next,
        allocations: [...next.allocations, { purchaseId: purchase.id, itemId: item.id, quantity }],
      };
      pending -= quantity;
    }
  });
  return next;
}

function registerPurchase(
  state: PrototypeState,
  action: Extract<Action, { type: 'registerPurchase' }>,
): PrototypeState {
  const purchaseId = `purchase-${state.nextId}`;
  const plan = planAllocation(pendingDemands(state, action.productId), action.quantity);
  let next: PrototypeState = {
    ...state,
    nextId: state.nextId + 1,
    purchases: [
      ...state.purchases,
      {
        id: purchaseId,
        productId: action.productId,
        inCycle: true,
        quantity: action.quantity,
        unitCostMinor: action.unitCostMinor,
        currency: action.currency,
        exchangeRate: action.exchangeRate,
      },
    ],
    allocations: [...state.allocations, ...plan.map((entry) => ({ purchaseId, ...entry }))],
  };
  for (const entry of plan) {
    const order = next.orders.find((o) => o.items.some((item) => item.id === entry.itemId));
    const item = order?.items.find((i) => i.id === entry.itemId);
    if (!order || !item) continue;
    next = updateOrder(next, order.id, (current) => ({
      ...current,
      history: [
        ...current.history,
        { at: action.at, text: `${entry.quantity} × ${item.productName} comprado e alocado` },
      ],
    }));
  }
  return next;
}

/** Uma compra pode ser desfeita enquanto nenhuma unidade dela precisou ser entregue. */
export function canUndoPurchase(state: PrototypeState, purchaseId: string): boolean {
  return state.allocations
    .filter((allocation) => allocation.purchaseId === purchaseId)
    .every((allocation) => {
      const delivered =
        state.orders.flatMap((o) => o.items).find((item) => item.id === allocation.itemId)
          ?.deliveredQuantity ?? 0;
      return delivered <= allocatedQuantity(state, allocation.itemId) - allocation.quantity;
    });
}

function undoPurchase(state: PrototypeState, purchaseId: string, at: Date): PrototypeState {
  const purchase = state.purchases.find((p) => p.id === purchaseId);
  if (!purchase || !canUndoPurchase(state, purchaseId)) return state;
  const affected = new Set(
    state.allocations.filter((a) => a.purchaseId === purchaseId).map((a) => a.itemId),
  );
  return {
    ...state,
    purchases: state.purchases.filter((p) => p.id !== purchaseId),
    allocations: state.allocations.filter((a) => a.purchaseId !== purchaseId),
    orders: state.orders.map((order) => {
      const item = order.items.find((i) => affected.has(i.id));
      if (!item) return order;
      return {
        ...order,
        history: [...order.history, { at, text: `Compra de ${item.productName} desfeita` }],
      };
    }),
  };
}

export function reducer(state: PrototypeState, action: Action): PrototypeState {
  switch (action.type) {
    case 'createCustomer':
      return { ...state, customers: [...state.customers, { id: action.id, name: action.name }] };

    case 'createProduct':
      return {
        ...state,
        nextSkuNumber: state.nextSkuNumber + 1,
        products: [
          ...state.products,
          {
            id: action.id,
            sku: formatSku('P', state.nextSkuNumber),
            name: action.name,
            category: 'Sem categoria',
            estimatedCostUsdMinor: null,
            suggestedPriceMinor: 0n,
          },
        ],
      };

    case 'createOrder':
      return createOrder(state, action);

    case 'registerPurchase':
      return action.quantity > 0 ? registerPurchase(state, action) : state;

    case 'undoPurchase':
      return undoPurchase(state, action.purchaseId, action.at);

    case 'toggleUnavailable': {
      const marked = state.unavailableProductIds.includes(action.productId);
      return {
        ...state,
        unavailableProductIds: marked
          ? state.unavailableProductIds.filter((id) => id !== action.productId)
          : [...state.unavailableProductIds, action.productId],
      };
    }

    case 'confirmDelivery': {
      const order = state.orders.find((o) => o.id === action.orderId);
      if (!order) return state;
      const view = orderView(state, order);
      let delivered = 0;
      const items = view.items.map((item) => {
        const requested = action.quantities[item.id] ?? 0;
        const quantity = Math.max(
          0,
          Math.min(requested, item.allocatedQuantity - item.deliveredQuantity),
        );
        delivered += quantity;
        return {
          ...order.items.find((i) => i.id === item.id)!,
          deliveredQuantity: item.deliveredQuantity + quantity,
        };
      });
      if (delivered === 0) return state;
      return updateOrder(state, order.id, (current) => ({
        ...current,
        items,
        history: [
          ...current.history,
          { at: action.at, text: `Entrega confirmada: ${delivered} un.` },
        ],
      }));
    }

    case 'registerPayment': {
      const order = state.orders.find((o) => o.id === action.orderId);
      if (!order) return state;
      const view = orderView(state, order);
      if (action.amountMinor <= 0n || action.amountMinor > view.balanceMinor) return state;
      const nothingDelivered = order.items.every((item) => item.deliveredQuantity === 0);
      return {
        ...updateOrder(state, order.id, (current) => ({
          ...current,
          payments: [
            ...current.payments,
            {
              id: `payment-${state.nextId}`,
              amountMinor: action.amountMinor,
              method: action.method,
              paidAt: action.at,
              advance: nothingDelivered,
            },
          ],
          history: [...current.history, { at: action.at, text: 'Pagamento registrado' }],
        })),
        nextId: state.nextId + 1,
      };
    }
  }
}
