import { Inject, Injectable } from '@nestjs/common';
import type { DashboardQuery, InsightsDto } from '@ordely/contracts';
import { apportion, can } from '@ordely/domain';
import { businessMonth, monthInstants, shiftMonth } from '../../infrastructure/business-time.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { DashboardService } from './dashboard.service.js';

/** Quantos meses a evolução mostra. */
const MONTHS = 6;
/** Quantos itens cada classificação mostra. */
const TOP = 5;
const DAY_MS = 86_400_000;

interface MonthRow {
  month: string;
  value: bigint;
  orders: number;
}

interface SoldItem {
  orderId: string;
  orderTotal: bigint;
  itemId: string;
  subtotal: bigint;
  quantity: number;
  productId: string;
  productName: string;
  categoryName: string | null;
}

const descending = (a: bigint, b: bigint) => (a === b ? 0 : a > b ? -1 : 1);

/**
 * A análise do painel (PRODUCT §8): somente leitura. O SQL cru filtra a organização em toda
 * consulta.
 */
@Injectable()
export class InsightsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly dashboard: DashboardService,
  ) {}

  async read(query: DashboardQuery): Promise<InsightsDto> {
    const now = new Date();
    const month = query.month ?? businessMonth(now);
    const months = Array.from({ length: MONTHS }, (_, i) => shiftMonth(month, i - MONTHS + 1));
    const [trend, items, topCustomers, aging] = await Promise.all([
      this.trend(months),
      this.soldItems(month),
      this.topCustomers(month),
      this.aging(now),
    ]);
    const { products, categories } = this.rank(items);
    return { month, trend, topProducts: products, categories, topCustomers, aging };
  }

  private async trend(months: readonly string[]): Promise<InsightsDto['trend']> {
    const { organizationId, role } = this.tenant.require();
    const gte = monthInstants(months[0]!).gte;
    const lt = monthInstants(months.at(-1)!).lt;
    const sales = await this.prisma.$queryRaw<MonthRow[]>`
      SELECT to_char(confirmed_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS month,
        sum(total_minor)::bigint AS value, count(*)::int AS orders
      FROM orders
      WHERE organization_id = ${organizationId}::uuid AND lifecycle = 'confirmed'
        AND confirmed_at >= ${gte} AND confirmed_at < ${lt}
      GROUP BY 1`;
    const received = await this.prisma.$queryRaw<Omit<MonthRow, 'orders'>[]>`
      SELECT to_char(p.paid_at AT TIME ZONE 'America/Sao_Paulo', 'YYYY-MM') AS month,
        sum(p.amount_minor)::bigint AS value
      FROM payments p
      JOIN orders o ON o.id = p.order_id AND o.organization_id = p.organization_id
      WHERE p.organization_id = ${organizationId}::uuid AND o.lifecycle = 'confirmed'
        AND p.paid_at >= ${gte} AND p.paid_at < ${lt}
      GROUP BY 1`;
    const profits = can(role, 'profit.read') ? await this.dashboard.profits(months) : null;
    return months.map((month, index) => {
      const sold = sales.find((row) => row.month === month);
      return {
        month,
        salesMinor: String(sold?.value ?? 0n),
        receivedMinor: String(received.find((row) => row.month === month)?.value ?? 0n),
        realizedProfitMinor: profits ? String(profits[index]) : null,
        orders: sold?.orders ?? 0,
      };
    });
  }

  private soldItems(month: string): Promise<SoldItem[]> {
    const { organizationId } = this.tenant.require();
    const { gte, lt } = monthInstants(month);
    return this.prisma.$queryRaw<SoldItem[]>`
      SELECT o.id AS "orderId", o.total_minor AS "orderTotal", i.id AS "itemId",
        i.quantity * i.unit_price_minor AS subtotal, i.quantity,
        p.id AS "productId", p.name AS "productName", c.name AS "categoryName"
      FROM order_items i
      JOIN orders o ON o.id = i.order_id AND o.organization_id = i.organization_id
      JOIN products p ON p.id = i.product_id AND p.organization_id = i.organization_id
      LEFT JOIN product_categories c
        ON c.id = p.category_id AND c.organization_id = p.organization_id
      WHERE i.organization_id = ${organizationId}::uuid AND o.lifecycle = 'confirmed'
        AND o.confirmed_at >= ${gte} AND o.confirmed_at < ${lt}
      ORDER BY o.id, i.position`;
  }

  /**
   * Produtos e categorias pelo valor vendido: o desconto de cada pedido é repartido entre os
   * itens, para as partes somarem exatamente as vendas.
   */
  private rank(items: SoldItem[]) {
    const orders = new Map<string, SoldItem[]>();
    for (const item of items) {
      orders.set(item.orderId, [...(orders.get(item.orderId) ?? []), item]);
    }
    const products = new Map<string, { name: string; units: number; sales: bigint }>();
    const categories = new Map<string | null, bigint>();
    for (const lines of orders.values()) {
      const shares = apportion(
        lines[0]!.orderTotal,
        new Map(lines.map((line) => [line.itemId, line.subtotal])),
      );
      for (const line of lines) {
        const share = shares.get(line.itemId) ?? 0n;
        const product = products.get(line.productId) ?? {
          name: line.productName,
          units: 0,
          sales: 0n,
        };
        product.units += line.quantity;
        product.sales += share;
        products.set(line.productId, product);
        categories.set(line.categoryName, (categories.get(line.categoryName) ?? 0n) + share);
      }
    }

    const ranked = [...categories].sort((a, b) => descending(a[1], b[1]));
    const rest = ranked.slice(TOP).reduce((sum, [, sales]) => sum + sales, 0n);
    return {
      products: [...products]
        .sort(([, a], [, b]) => descending(a.sales, b.sales) || a.name.localeCompare(b.name))
        .slice(0, TOP)
        .map(([productId, { name, units, sales }]) => ({
          productId,
          name,
          units,
          salesMinor: String(sales),
        })),
      categories: [
        ...ranked
          .slice(0, TOP)
          .map(([name, sales]) => ({ name, others: false, salesMinor: String(sales) })),
        ...(ranked.length > TOP ? [{ name: null, others: true, salesMinor: String(rest) }] : []),
      ],
    };
  }

  private async topCustomers(month: string): Promise<InsightsDto['topCustomers']> {
    const grouped = await this.prisma.order.groupBy({
      by: ['customerId'],
      where: { lifecycle: 'confirmed', confirmedAt: monthInstants(month) },
      _sum: { totalMinor: true },
      _count: { _all: true },
    });
    const top = grouped
      .sort((a, b) => descending(a._sum.totalMinor ?? 0n, b._sum.totalMinor ?? 0n))
      .slice(0, TOP);
    const customers = await this.prisma.customer.findMany({
      where: { id: { in: top.map((row) => row.customerId) } },
      select: { id: true, name: true },
    });
    const names = new Map(customers.map((customer) => [customer.id, customer.name]));
    return top.map((row) => ({
      customerId: row.customerId,
      name: names.get(row.customerId) ?? '',
      orders: row._count._all,
      salesMinor: String(row._sum.totalMinor ?? 0n),
    }));
  }

  /** O indicador A receber repartido pela idade do pedido. */
  private async aging(now: Date): Promise<InsightsDto['aging']> {
    const { organizationId } = this.tenant.require();
    const week = new Date(now.getTime() - 7 * DAY_MS);
    const month = new Date(now.getTime() - 30 * DAY_MS);
    const rows = await this.prisma.$queryRaw<{ range: string; orders: number; balance: bigint }[]>`
      SELECT CASE WHEN confirmed_at >= ${week} THEN 'week'
          WHEN confirmed_at >= ${month} THEN 'month' ELSE 'older' END AS range,
        count(*)::int AS orders, sum(total_minor - paid_minor)::bigint AS balance
      FROM orders
      WHERE organization_id = ${organizationId}::uuid AND lifecycle = 'confirmed'
        AND total_minor > paid_minor
      GROUP BY 1`;
    return (['week', 'month', 'older'] as const).map((range) => {
      const row = rows.find((found) => found.range === range);
      return { range, orders: row?.orders ?? 0, balanceMinor: String(row?.balance ?? 0n) };
    });
  }
}
