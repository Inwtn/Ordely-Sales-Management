import type { ExpenseDto } from '@ordely/contracts';
import { type CurrencyCode, costInBase, isCurrencyCode } from '@ordely/domain';
import type { Transaction } from '../orders/transaction.js';

export const asCurrency = (code: string): CurrencyCode => (isCurrencyCode(code) ? code : 'BRL');

type Expense = Awaited<ReturnType<Transaction['expense']['findMany']>>[number];

export function toExpense(row: Expense, base: string): ExpenseDto {
  const exchangeRate = row.exchangeRate.toFixed();
  return {
    id: row.id,
    cycleId: row.purchaseCycleId,
    description: row.description,
    amount: { amountMinor: String(row.amountMinor), currency: row.currency },
    exchangeRate,
    baseMinor: String(
      costInBase({
        quantity: 1,
        unitCostMinor: row.amountMinor,
        currency: asCurrency(row.currency),
        baseCurrency: asCurrency(base),
        exchangeRate,
      }),
    ),
    incurredOn: row.incurredOn.toISOString().slice(0, 10),
  };
}

export const totalOf = (expenses: readonly ExpenseDto[]): bigint =>
  expenses.reduce((sum, expense) => sum + BigInt(expense.baseMinor), 0n);
