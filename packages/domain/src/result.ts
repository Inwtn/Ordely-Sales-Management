/**
 * Reparte um valor na proporção dos pesos, somando exatamente o total: cada parte difere da
 * proporção exata em menos de 1 unidade mínima (método das maiores sobras). Com pesos
 * zerados não há a quem atribuir, e o resultado é vazio.
 */
export function apportion(
  totalMinor: bigint,
  weights: ReadonlyMap<string, bigint>,
): Map<string, bigint> {
  const base = [...weights.values()].reduce((sum, weight) => sum + weight, 0n);
  if (totalMinor < 0n) throw new RangeError('Total must not be negative');
  if (base <= 0n) return new Map();
  const parts = [...weights].map(([key, weight]) => ({
    key,
    share: (totalMinor * weight) / base,
    rest: (totalMinor * weight) % base,
  }));
  let leftover = totalMinor - parts.reduce((sum, part) => sum + part.share, 0n);
  // Empate decidido pela chave, para a mesma consulta dar sempre o mesmo resultado.
  parts.sort((a, b) => (a.rest === b.rest ? a.key.localeCompare(b.key) : a.rest > b.rest ? -1 : 1));
  return new Map(
    parts.map((part) => {
      const extra = leftover > 0n ? 1n : 0n;
      leftover -= extra;
      return [part.key, part.share + extra];
    }),
  );
}

export interface ItemCostInput {
  readonly quantity: number;
  readonly allocatedQuantity: number;
  /** Custo das unidades já compradas, na moeda base (um arredondamento por alocação). */
  readonly allocatedCostMinor: bigint;
  /** Custo estimado das unidades que faltam; `null` sem estimativa utilizável. */
  readonly pendingEstimateMinor: bigint | null;
}

export interface ItemCost {
  /** `null` é "custo incompleto": falta estimativa para o que ainda não foi comprado. */
  readonly estimatedMinor: bigint | null;
  /** Só existe com todas as unidades compradas. */
  readonly realizedMinor: bigint | null;
}

export function itemCost(item: ItemCostInput): ItemCost {
  const complete = item.allocatedQuantity >= item.quantity;
  return {
    estimatedMinor: complete
      ? item.allocatedCostMinor
      : item.pendingEstimateMinor === null
        ? null
        : item.allocatedCostMinor + item.pendingEstimateMinor,
    realizedMinor: complete ? item.allocatedCostMinor : null,
  };
}

export interface OrderResult {
  readonly estimatedCostMinor: bigint | null;
  readonly realizedCostMinor: bigint | null;
  readonly expensesMinor: bigint;
  readonly estimatedProfitMinor: bigint | null;
  readonly realizedProfitMinor: bigint | null;
}

const sumOrNull = (values: readonly (bigint | null)[]): bigint | null =>
  values.reduce<bigint | null>(
    (sum, value) => (sum === null || value === null ? null : sum + value),
    0n,
  );

/** Lucro = total − custo − despesas rateadas (PRODUCT §6.10). */
export function orderResult(
  totalMinor: bigint,
  expensesMinor: bigint,
  items: readonly ItemCost[],
): OrderResult {
  const estimated = sumOrNull(items.map((item) => item.estimatedMinor));
  const realized = sumOrNull(items.map((item) => item.realizedMinor));
  const profit = (cost: bigint | null) =>
    cost === null ? null : totalMinor - cost - expensesMinor;
  return {
    estimatedCostMinor: estimated,
    realizedCostMinor: realized,
    expensesMinor,
    estimatedProfitMinor: profit(estimated),
    realizedProfitMinor: profit(realized),
  };
}
