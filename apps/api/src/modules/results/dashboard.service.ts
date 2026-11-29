import { Inject, Injectable } from '@nestjs/common';
import type { DashboardDto, DashboardQuery } from '@ordely/contracts';
import { can } from '@ordely/domain';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import {
  businessDay,
  businessMonth,
  monthDates,
  monthInstants,
  monthWeeks,
  shiftMonth,
} from '../../infrastructure/business-time.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { baseCurrencyOf, freeDemand } from '../purchasing/currency.js';
import { toExpense, totalOf } from '../purchasing/expense-view.js';
import { ResultsService } from './results.service.js';

const WITH_BALANCE = {
  lifecycle: 'confirmed' as const,
  financialStatus: { in: ['pending', 'partially_paid'] as ('pending' | 'partially_paid')[] },
};

interface AttentionFilter {
  lifecycle?: 'confirmed';
  fulfillmentStatus?: 'ready_for_delivery' | 'delivered' | { not: 'delivered' };
  financialStatus?: { in: ('pending' | 'partially_paid')[] };
  expectedFulfillmentDate?: { lt: Date };
}

/** Quantos pedidos cada grupo de atenção mostra; o total aparece sempre. */
const SHOWN = 8;

/** Quantos clientes aparecem entre os que mais devem. */
const DEBTORS = 5;

/** Os indicadores são exatamente os do PRODUCT §8: nenhum outro. */
@Injectable()
export class DashboardService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly results: ResultsService,
    private readonly tenant: TenantContext,
  ) {}

  async read(query: DashboardQuery): Promise<DashboardDto> {
    const now = new Date();
    const month = query.month ?? businessMonth(now);
    const today = new Date(`${businessDay(now)}T00:00:00Z`);

    const receivable = await this.prisma.order.aggregate({
      where: { lifecycle: 'confirmed' },
      _sum: { totalMinor: true, paidMinor: true },
    });
    const withoutCycle = await this.prisma.orderItem.findMany({
      where: { ...freeDemand(), allocatedQuantity: { lt: this.prisma.orderItem.fields.quantity } },
      distinct: ['orderId'],
      select: { orderId: true },
    });

    const late = await this.group({
      lifecycle: 'confirmed',
      fulfillmentStatus: { not: 'delivered' },
      expectedFulfillmentDate: { lt: today },
    });
    const ready = await this.group({ fulfillmentStatus: 'ready_for_delivery' });
    const unpaid = await this.group({
      fulfillmentStatus: 'delivered',
      financialStatus: { in: ['pending', 'partially_paid'] },
    });

    // Independentes entre si: em paralelo, para o painel não somar as esperas.
    const { role } = this.tenant.require();
    const finance = can(role, 'finance.read');
    const [periodOrders, weeks, debtors, ordersWithBalance, unitsToBuy] = await Promise.all([
      this.prisma.order.count({
        where: { lifecycle: 'confirmed', confirmedAt: monthInstants(month) },
      }),
      finance ? this.weeks(month) : [],
      finance ? this.debtors() : [],
      this.prisma.order.count({ where: WITH_BALANCE }),
      this.unitsToBuy(),
    ]);

    return {
      month,
      orders: await this.prisma.order.count(),
      attention: { late, ready, unpaid, unavailable: await this.unavailable() },
      period: await this.figures(month),
      previous: await this.figures(shiftMonth(month, -1)),
      receivableMinor: finance
        ? String((receivable._sum.totalMinor ?? 0n) - (receivable._sum.paidMinor ?? 0n))
        : null,
      periodOrders,
      weeks,
      debtors,
      ordersWithBalance,
      unitsToBuy,
      ordersWithoutCycle: withoutCycle.length,
      ordersReady: ready.total,
    };
  }

  private weeks(month: string): Promise<DashboardDto['weeks']> {
    return Promise.all(
      monthWeeks(month).map(async ({ fromDay, toDay, range }) => {
        const [salesMinor, receivedMinor] = await Promise.all([
          this.sales(range),
          this.received(range),
        ]);
        return { fromDay, toDay, salesMinor, receivedMinor };
      }),
    );
  }

  private async sales(range: { gte: Date; lt: Date }): Promise<string> {
    const sum = await this.prisma.order.aggregate({
      where: { lifecycle: 'confirmed', confirmedAt: range },
      _sum: { totalMinor: true },
    });
    return String(sum._sum.totalMinor ?? 0n);
  }

  /** Pagamentos menos estornos de pedidos confirmados. */
  private async received(range: { gte: Date; lt: Date }): Promise<string> {
    const sum = await this.prisma.payment.aggregate({
      where: { paidAt: range, order: { lifecycle: 'confirmed' } },
      _sum: { amountMinor: true },
    });
    return String(sum._sum.amountMinor ?? 0n);
  }

  private async debtors(): Promise<DashboardDto['debtors']> {
    const grouped = await this.prisma.order.groupBy({
      by: ['customerId'],
      where: WITH_BALANCE,
      _sum: { totalMinor: true, paidMinor: true },
      _count: { _all: true },
    });
    const top = grouped
      .map((row) => ({
        customerId: row.customerId,
        balance: (row._sum.totalMinor ?? 0n) - (row._sum.paidMinor ?? 0n),
        orders: row._count._all,
      }))
      .filter((row) => row.balance > 0n)
      .sort((a, b) => (a.balance === b.balance ? 0 : a.balance > b.balance ? -1 : 1))
      .slice(0, DEBTORS);
    const customers = await this.prisma.customer.findMany({
      where: { id: { in: top.map((row) => row.customerId) } },
      select: { id: true, name: true },
    });
    const names = new Map(customers.map((customer) => [customer.id, customer.name]));
    return top.map((row) => ({
      customerId: row.customerId,
      customerName: names.get(row.customerId) ?? '',
      balanceMinor: String(row.balance),
      orders: row.orders,
    }));
  }

  private async unitsToBuy(): Promise<number> {
    const sum = await this.prisma.orderItem.aggregate({
      where: { order: { lifecycle: 'confirmed' } },
      _sum: { quantity: true, allocatedQuantity: true },
    });
    return (sum._sum.quantity ?? 0) - (sum._sum.allocatedQuantity ?? 0);
  }

  /** Pedidos que pedem ação, do mais urgente (previsão mais antiga) ao menos. */
  private async group(where: AttentionFilter) {
    const total = await this.prisma.order.count({ where });
    const rows = await this.prisma.order.findMany({
      where,
      orderBy: [{ expectedFulfillmentDate: { sort: 'asc', nulls: 'last' } }, { number: 'asc' }],
      take: SHOWN,
      select: {
        id: true,
        number: true,
        totalMinor: true,
        paidMinor: true,
        expectedFulfillmentDate: true,
        customer: { select: { name: true } },
      },
    });
    return {
      total,
      orders: rows.map((order) => ({
        orderId: order.id,
        number: order.number,
        customerName: order.customer.name,
        expectedDate: order.expectedFulfillmentDate?.toISOString().slice(0, 10) ?? null,
        balanceMinor: String(order.totalMinor - order.paidMinor),
      })),
    };
  }

  private async unavailable(): Promise<DashboardDto['attention']['unavailable']> {
    const marked = await this.prisma.cycleProduct.findMany({
      where: { unavailable: true, cycle: { status: 'open' } },
      include: { cycle: { select: { name: true } }, product: { select: { name: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    const items = marked.length
      ? await this.prisma.orderItem.findMany({
          where: {
            order: { lifecycle: 'confirmed' },
            purchaseCycleId: { in: marked.map((row) => row.purchaseCycleId) },
            productId: { in: marked.map((row) => row.productId) },
          },
          select: {
            productId: true,
            purchaseCycleId: true,
            quantity: true,
            allocatedQuantity: true,
          },
        })
      : [];
    return marked.map((row) => ({
      cycleId: row.purchaseCycleId,
      cycleName: row.cycle.name,
      productId: row.productId,
      productName: row.product.name,
      waiting: items
        .filter(
          (item) =>
            item.productId === row.productId && item.purchaseCycleId === row.purchaseCycleId,
        )
        .reduce((sum, item) => sum + item.quantity - item.allocatedQuantity, 0),
    }));
  }

  private async figures(month: string): Promise<DashboardDto['period']> {
    const { role } = this.tenant.require();
    const finance = can(role, 'finance.read');
    const range = monthInstants(month);
    const salesMinor = finance ? await this.sales(range) : null;
    const receivedMinor = finance ? await this.received(range) : null;
    if (!can(role, 'profit.read')) return { salesMinor, receivedMinor, realizedProfitMinor: null };
    // Entregue no mês: totalmente entregue, com a última entrega válida dentro dele.
    const delivered = await this.prisma.order.findMany({
      where: {
        fulfillmentStatus: 'delivered',
        deliveries: {
          some: { revertedAt: null, deliveredAt: range },
          none: { revertedAt: null, deliveredAt: { gte: range.lt } },
        },
      },
      select: { id: true, totalMinor: true },
    });
    const base = await baseCurrencyOf(this.prisma);
    const general = await this.prisma.expense.findMany({
      where: { purchaseCycleId: null, incurredOn: monthDates(month) },
    });
    const profit =
      (await this.results.realizedProfits(delivered)) -
      totalOf(general.map((expense) => toExpense(expense, base)));
    return {
      salesMinor,
      receivedMinor,
      realizedProfitMinor: String(profit),
    };
  }
}
