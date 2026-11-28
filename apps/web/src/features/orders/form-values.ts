import type { DiscountInput, OrderDto, OrderItemInput } from '@ordely/contracts';
import { type Discount, orderTotals } from '@ordely/domain';

export interface DraftItem {
  /** Identifica a linha na tela, antes de o item existir no servidor. */
  key: string;
  id?: string;
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPriceMinor: bigint;
  /** Abaixo disto há unidades alocadas ou entregues (PRODUCT §6.4). */
  minimum: number;
}

export interface DiscountValues {
  kind: 'amount' | 'percent';
  amountMinor: bigint;
  percent: string;
}

export const NO_DISCOUNT: DiscountValues = { kind: 'amount', amountMinor: 0n, percent: '' };

const PERCENT_PATTERN = /^\d{1,3}(,\d{1,2})?$/;

/** `null` é um percentual mal escrito ou acima de 100. */
export function discountOf({ kind, amountMinor, percent }: DiscountValues): Discount | null {
  if (kind === 'amount') return { type: 'amount', amountMinor };
  if (percent === '') return { type: 'percent', basisPoints: 0 };
  if (!PERCENT_PATTERN.test(percent)) return null;
  const basisPoints = Math.round(Number(percent.replace(',', '.')) * 100);
  return basisPoints <= 10_000 ? { type: 'percent', basisPoints } : null;
}

export function discountInput(values: DiscountValues): DiscountInput | null {
  const discount = discountOf(values);
  if (!discount) return null;
  if (discount.type === 'percent') {
    return discount.basisPoints > 0 ? discount : null;
  }
  return discount.amountMinor > 0n
    ? { type: 'amount', amountMinor: String(discount.amountMinor) }
    : null;
}

export const totalsOf = (items: readonly DraftItem[], discount: DiscountValues) => {
  const parsed = discountOf(discount);
  return parsed ? orderTotals(items, parsed) : null;
};

export const itemInput = (item: DraftItem): OrderItemInput => ({
  ...(item.id ? { id: item.id } : {}),
  productId: item.productId,
  quantity: item.quantity,
  unitPriceMinor: String(item.unitPriceMinor),
});

export const draftItemsOf = (order: OrderDto): DraftItem[] =>
  order.items.map((item) => ({
    key: item.id,
    id: item.id,
    productId: item.productId,
    name: item.productName,
    sku: item.sku,
    quantity: item.quantity,
    unitPriceMinor: BigInt(item.unitPriceMinor),
    minimum: Math.max(1, item.allocatedQuantity, item.deliveredQuantity),
  }));

/** A primeira razão para não salvar, na ordem em que a tela é preenchida. */
export function problemWith(input: {
  customerId: string | undefined;
  items: readonly DraftItem[];
  discount: DiscountValues;
  advanceMinor: bigint;
  draft: boolean;
}): string | null {
  if (!input.customerId) return 'Escolha ou crie o cliente.';
  if (input.items.length === 0) return 'Adicione ao menos um produto.';
  if (!input.draft && input.items.some((item) => item.unitPriceMinor === 0n)) {
    return 'Informe o preço de todos os produtos.';
  }
  if (!discountOf(input.discount)) return 'Informe um percentual entre 0 e 100.';
  const totals = totalsOf(input.items, input.discount);
  if (!totals) return 'O desconto não pode ser maior que o subtotal.';
  if (input.draft && input.advanceMinor > 0n) return 'Um rascunho não recebe adiantamento.';
  if (input.advanceMinor > totals.totalMinor) {
    return 'O adiantamento não pode ser maior que o total.';
  }
  return null;
}
