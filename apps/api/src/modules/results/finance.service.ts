import { Inject, Injectable } from '@nestjs/common';
import type { FinanceDto, FinanceEntryDto, FinanceQuery } from '@ordely/contracts';
import { costInBase } from '@ordely/domain';
import {
  businessDay,
  businessMonth,
  monthDates,
  monthInstants,
} from '../../infrastructure/business-time.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { baseCurrencyOf } from '../purchasing/currency.js';
import { asCurrency, toExpense } from '../purchasing/expense-view.js';
import { ReceivablesService } from './receivables.service.js';

const sum = (entries: readonly FinanceEntryDto[]) =>
  entries.reduce((total, entry) => total + BigInt(entry.amountMinor), 0n);

const blank = {
  orderId: null,
  orderNumber: null,
  cancelledOrder: false,
  method: null,
  transactionId: null,
  cycleId: null,
  cycleName: null,
  quantity: null,
  foreign: null,
} as const;

interface PaymentRow {
  id: string;
  amountMinor: bigint;
  method: NonNullable<FinanceEntryDto['method']>;
  transactionId: string | null;
  paidAt: Date;
  orderId: string;
  orderNumber: number;
  cancelledOrder: boolean;
  customerName: string;
}

/**
 * O dinheiro do negócio (PRODUCT §6.13): somente leitura sobre pagamentos, compras e despesas.
 * Os totais são a soma dos próprios movimentos listados, então não há como divergirem.
 */
@Injectable()
export class FinanceService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly receivables: ReceivablesService,
    private readonly tenant: TenantContext,
  ) {}

  async read(query: FinanceQuery): Promise<FinanceDto> {
    const month = query.month ?? businessMonth(new Date());
    const base = await baseCurrencyOf(this.prisma);
    const [payments, purchases, expenses, receivables] = await Promise.all([
      this.payments(month),
      this.purchases(month, base),
      this.expenses(month, base),
      this.receivables.byCustomer(),
    ]);

    const received = sum(payments.filter((entry) => !entry.cancelledOrder));
    const retained = sum(payments.filter((entry) => entry.cancelledOrder));
    // As saídas são negativas nos movimentos e positivas nos totais.
    const bought = -sum(purchases);
    const spent = -sum(expenses);

    return {
      month,
      receivableMinor: String(
        receivables.reduce((total, row) => total + BigInt(row.balanceMinor), 0n),
      ),
      receivables,
      receivedMinor: String(received),
      retainedMinor: String(retained),
      inflowMinor: String(received + retained),
      purchasesMinor: String(bought),
      expensesMinor: String(spent),
      outflowMinor: String(bought + spent),
      netMinor: String(received + retained - bought - spent),
      // A ordem de chegada (a mais nova primeiro) desempata o mesmo dia.
      entries: [...payments, ...purchases, ...expenses].sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    };
  }

  /**
   * Uma consulta só, porque um mês cheio tem milhares de pagamentos. É SQL cru: filtra a
   * organização.
   */
  private async payments(month: string): Promise<FinanceEntryDto[]> {
    const { organizationId } = this.tenant.require();
    const { gte, lt } = monthInstants(month);
    const rows = await this.prisma.$queryRaw<PaymentRow[]>`
      SELECT p.id, p.amount_minor AS "amountMinor", p.method::text AS method,
        p.transaction_id AS "transactionId", p.paid_at AS "paidAt", o.id AS "orderId", o.number AS "orderNumber",
        o.lifecycle = 'cancelled' AS "cancelledOrder", c.name AS "customerName"
      FROM payments p
      JOIN orders o ON o.id = p.order_id AND o.organization_id = p.organization_id
      JOIN customers c ON c.id = o.customer_id AND c.organization_id = o.organization_id
      WHERE p.organization_id = ${organizationId}::uuid
        AND p.paid_at >= ${gte} AND p.paid_at < ${lt}
        AND o.lifecycle <> 'draft'
      ORDER BY p.paid_at DESC, p.created_at DESC`;
    return rows.map(({ customerName, paidAt, amountMinor, ...payment }) => ({
      ...blank,
      ...payment,
      kind: amountMinor < 0n ? 'refund' : 'payment',
      date: businessDay(paidAt),
      amountMinor: String(amountMinor),
      title: customerName,
    }));
  }

  private async purchases(month: string, base: string): Promise<FinanceEntryDto[]> {
    const rows = await this.prisma.purchaseLine.findMany({
      where: { purchasedAt: monthInstants(month) },
      orderBy: [{ purchasedAt: 'desc' }, { createdAt: 'desc' }],
      select: {
        id: true,
        quantity: true,
        unitCostMinor: true,
        currency: true,
        exchangeRate: true,
        purchasedAt: true,
        purchaseCycleId: true,
        product: { select: { name: true } },
        cycle: { select: { name: true } },
      },
    });
    return rows.map((line) => {
      const cost = costInBase({
        quantity: line.quantity,
        unitCostMinor: line.unitCostMinor,
        currency: asCurrency(line.currency),
        baseCurrency: asCurrency(base),
        exchangeRate: line.exchangeRate.toFixed(),
      });
      return {
        ...blank,
        id: line.id,
        kind: 'purchase',
        date: businessDay(line.purchasedAt),
        amountMinor: String(-cost),
        title: line.product.name,
        cycleId: line.purchaseCycleId,
        cycleName: line.cycle?.name ?? null,
        quantity: line.quantity,
        foreign:
          line.currency === base
            ? null
            : {
                amountMinor: String(line.unitCostMinor * BigInt(line.quantity)),
                currency: line.currency,
              },
      };
    });
  }

  private async expenses(month: string, base: string): Promise<FinanceEntryDto[]> {
    const rows = await this.prisma.expense.findMany({
      where: { incurredOn: monthDates(month) },
      orderBy: [{ incurredOn: 'desc' }, { createdAt: 'desc' }],
      include: { cycle: { select: { name: true } } },
    });
    return rows.map((row) => {
      const expense = toExpense(row, base);
      return {
        ...blank,
        id: expense.id,
        kind: 'expense',
        date: expense.incurredOn,
        amountMinor: String(-BigInt(expense.baseMinor)),
        title: expense.description,
        cycleId: expense.cycleId,
        cycleName: row.cycle?.name ?? null,
        foreign: expense.amount.currency === base ? null : expense.amount,
      };
    });
  }
}
