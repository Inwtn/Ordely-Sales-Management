import type { CurrencyCode, OrderLifecycle } from '@ordely/domain';

export type PaymentMethod = 'pix' | 'cash' | 'card' | 'transfer' | 'other';

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  pix: 'Pix',
  cash: 'Dinheiro',
  card: 'Cartão',
  transfer: 'Transferência',
  other: 'Outro',
};

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  estimatedCostUsdMinor: bigint | null;
  suggestedPriceMinor: bigint;
}

export interface Customer {
  id: string;
  name: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  unitPriceMinor: bigint;
  quantity: number;
  deliveredQuantity: number;
}

export interface Payment {
  id: string;
  amountMinor: bigint;
  method: PaymentMethod;
  paidAt: Date;
  advance: boolean;
}

export interface HistoryEntry {
  at: Date;
  text: string;
}

export interface Order {
  id: string;
  number: number;
  customerId: string;
  lifecycle: OrderLifecycle;
  confirmedAt: Date;
  items: OrderItem[];
  discountMinor: bigint;
  expectedDate: string | null;
  notes: string;
  payments: Payment[];
  history: HistoryEntry[];
}

export interface Purchase {
  id: string;
  productId: string;
  /** `false` é uma compra avulsa (estoque que o usuário já tinha). */
  inCycle: boolean;
  quantity: number;
  unitCostMinor: bigint;
  currency: CurrencyCode;
  exchangeRate: string;
}

export interface Allocation {
  purchaseId: string;
  itemId: string;
  quantity: number;
}

export interface PrototypeState {
  cycleName: string;
  products: Product[];
  customers: Customer[];
  orders: Order[];
  purchases: Purchase[];
  allocations: Allocation[];
  unavailableProductIds: string[];
  nextSkuNumber: number;
  nextOrderNumber: number;
  nextId: number;
}
