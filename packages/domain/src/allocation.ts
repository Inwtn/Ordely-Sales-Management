export interface PendingDemand {
  readonly itemId: string;
  readonly orderNumber: number;
  readonly confirmedAt: Date;
  readonly pendingQuantity: number;
}

export interface PlannedAllocation {
  readonly itemId: string;
  readonly quantity: number;
}

/**
 * Distribui as unidades pela ordem de confirmação do pedido (mais antigo primeiro);
 * em empate, o menor número de pedido. Regra de PRODUCT.md §6.6.
 */
export function planAllocation(
  demands: readonly PendingDemand[],
  availableQuantity: number,
): PlannedAllocation[] {
  if (!Number.isSafeInteger(availableQuantity) || availableQuantity < 0) {
    throw new RangeError('Available quantity must be a non-negative integer');
  }

  const byPriority = [...demands].sort(
    (a, b) => a.confirmedAt.getTime() - b.confirmedAt.getTime() || a.orderNumber - b.orderNumber,
  );

  const plan: PlannedAllocation[] = [];
  let remaining = availableQuantity;
  for (const demand of byPriority) {
    if (remaining === 0) break;
    const quantity = Math.min(demand.pendingQuantity, remaining);
    if (quantity <= 0) continue;
    plan.push({ itemId: demand.itemId, quantity });
    remaining -= quantity;
  }
  return plan;
}

export type AcquisitionState = 'not_bought' | 'partially_bought' | 'bought' | 'unavailable';

export function acquisitionState(input: {
  needed: number;
  bought: number;
  markedUnavailable: boolean;
}): AcquisitionState {
  if (input.markedUnavailable) return 'unavailable';
  if (input.bought === 0) return 'not_bought';
  return input.bought < input.needed ? 'partially_bought' : 'bought';
}
