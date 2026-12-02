/** Um pedido com saldo que pode receber parte de um valor. */
export interface OpenBalance {
  orderId: string;
  /** Do pedido confirmado mais antigo para o mais novo, o desempate da alocação (PRODUCT §6.6). */
  orderNumber: number;
  balanceMinor: bigint;
}

export interface ReceiptShare {
  orderId: string;
  amountMinor: bigint;
}

/**
 * Distribui um valor recebido entre os pedidos com saldo, do mais antigo ao mais novo, sem
 * passar do saldo de nenhum (PRODUCT §6.8: não há crédito de cliente). O que não cabe nos
 * saldos volta em `leftoverMinor`, e quem chama decide recusar.
 */
export function distributeReceipt(
  amountMinor: bigint,
  balances: readonly OpenBalance[],
): { shares: ReceiptShare[]; leftoverMinor: bigint } {
  if (amountMinor < 0n) throw new RangeError('O valor recebido não pode ser negativo.');
  const shares: ReceiptShare[] = [];
  let rest = amountMinor;
  const oldestFirst = [...balances].sort((a, b) => a.orderNumber - b.orderNumber);
  for (const { orderId, balanceMinor } of oldestFirst) {
    if (rest === 0n) break;
    if (balanceMinor <= 0n) continue;
    const share = rest < balanceMinor ? rest : balanceMinor;
    shares.push({ orderId, amountMinor: share });
    rest -= share;
  }
  return { shares, leftoverMinor: rest };
}
