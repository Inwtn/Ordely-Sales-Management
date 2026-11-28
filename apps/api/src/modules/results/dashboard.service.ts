import { Inject, Injectable } from '@nestjs/common';
import type { DashboardDto, DashboardQuery } from '@ordely/contracts';
import {
  businessDay,
  businessMonth,
  monthDates,
  monthInstants,
  shiftMonth,
} from '../../infrastructure/business-time.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { baseCurrencyOf, freeDemand } from '../purchasing/currency.js';
import { toExpense, totalOf } from '../purchasing/expense-view.js';
import { ResultsService } from './results.service.js';

interface AttentionFilter {
  lifecycle?: 'confirmed';
  fulfillmentStatus?: 'ready_for_delivery' | 'delivered' | { not: 'delivered' };
  financialStatus?: { in: ('pending' | 'partially_paid')[] };
  expectedFulfillmentDate?: { lt: Date };
}

/** Quantos pedidos cada grupo de atenção mostra; o total aparece sempre. */
const SHOWN = 8;

/** Os indicadores são exatamente os do PRODUCT §8: nenhum outro. */
@Injectable()
export class DashboardService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly results: ResultsService,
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

    return {
      month,
      orders: await this.prisma.order.count(),
      attention: { late, ready, unpaid, unavailable: await this.unavailable() },
      period: await this.figures(month),
      previous: await this.figures(shiftMonth(month, -1)),
      receivableMinor: String(
        (receivable._sum.totalMinor ?? 0n) - (receivable._sum.paidMinor ?? 0n),
      ),
      ordersWithoutCycle: withoutCycle.length,
      ordersReady: ready.total,
    };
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
    const range = monthInstants(month);
    const sales = await this.prisma.order.aggregate({
      where: { lifecycle: 'confirmed', confirmedAt: range },
      _sum: { totalMinor: true },
    });
    const received = await this.prisma.payment.aggregate({
      where: { paidAt: range, order: { lifecycle: 'confirmed' } },
      _sum: { amountMinor: true },
    });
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
      salesMinor: String(sales._sum.totalMinor ?? 0n),
      receivedMinor: String(received._sum.amountMinor ?? 0n),
      realizedProfitMinor: String(profit),
    };
  }
}
