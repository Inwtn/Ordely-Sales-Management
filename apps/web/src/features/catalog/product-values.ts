import type { ProductDto, ProductInput } from '@ordely/contracts';
import { type CurrencyCode, isCurrencyCode } from '@ordely/domain';

/** O que o formulário guarda: valores em unidades mínimas, com zero valendo "não informado". */
export interface ProductValues {
  name: string;
  brand: string;
  description: string;
  categoryId: string | null;
  price: bigint;
  cost: bigint;
  costCurrency: CurrencyCode;
}

export function valuesOf(product: ProductDto | null, baseCurrency: CurrencyCode): ProductValues {
  const currency = product?.estimatedCost?.currency;
  return {
    name: product?.name ?? '',
    brand: product?.brand ?? '',
    description: product?.description ?? '',
    categoryId: product?.category?.id ?? null,
    price: BigInt(product?.suggestedPriceMinor ?? 0),
    cost: BigInt(product?.estimatedCost?.amountMinor ?? 0),
    costCurrency: currency && isCurrencyCode(currency) ? currency : baseCurrency,
  };
}

export function inputOf(values: ProductValues): ProductInput {
  return {
    name: values.name,
    brand: values.brand,
    description: values.description,
    categoryId: values.categoryId,
    suggestedPriceMinor: values.price > 0n ? String(values.price) : null,
    estimatedCost:
      values.cost > 0n ? { amountMinor: String(values.cost), currency: values.costCurrency } : null,
  };
}
