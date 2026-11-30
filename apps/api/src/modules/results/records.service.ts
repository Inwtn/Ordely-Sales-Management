import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CustomerActivityDto, ProductActivityDto } from '@ordely/contracts';
import { apportion, can, costInBase } from '@ordely/domain';
import { businessDay } from '../../infrastructure/business-time.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { baseCurrencyOf } from '../purchasing/currency.js';
import { asCurrency } from '../purchasing/expense-view.js';

const PAYMENTS = 30;
const PRODUCTS = 5;
const ORDERS = 30;
const PURCHASES = 20;

const itemSelect = {
  id: true,
  productId: true,
  productName: true,
  quantity: true,
  unitPriceMinor: true,
} as const;

interface Sold {
  totalMinor: bigint;
  items: { id: string; quantity: number; unitPriceMinor: bigint }[];
}

/** A parte de cada item no total do pedido, já com o desconto (PRODUCT §8). */
const sharesOf = (order: Sold) =>
  apportion(
    order.totalMinor,
    new Map(order.items.map((item) => [item.id, item.unitPriceMinor * BigInt(item.quantity)])),
  );

/** O movimento de um cliente e de um produto, para as fichas deles: somente leitura. */
@Injectable()
export class RecordsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
  ) {}

  async customer(customerId: string): Promise<CustomerActivityDto> {
    const found = await this.prisma.customer.findUnique({
      where: { id: customerId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException();
    const orders = await this.prisma.order.findMany({
      where: { customerId, lifecycle: 'confirmed' },
      orderBy: [{ confirmedAt: 'asc' }, { number: 'asc' }],
      select: {
        id: true,
        confirmedAt: true,
        totalMinor: true,
        paidMinor: true,
        items: { select: itemSelect },
      },
    });
    const payments = await this.prisma.payment.findMany({
      where: { order: { customerId } },
      orderBy: [{ paidAt: 'desc' }, { createdAt: 'desc' }],
      take: PAYMENTS,
      select: {
        id: true,
        orderId: true,
        amountMinor: true,
        method: true,
        paidAt: true,
        order: { select: { number: true } },
      },
    });

    const products = new Map<string, { name: string; units: number; sales: bigint }>();
    for (const order of orders) {
      const shares = sharesOf(order);
      for (const item of order.items) {
        const product = products.get(item.productId) ?? {
          name: item.productName,
          units: 0,
          sales: 0n,
        };
        product.units += item.quantity;
        product.sales += shares.get(item.id) ?? 0n;
        products.set(item.productId, product);
      }
    }
    const owing = orders.find((order) => order.totalMinor > order.paidMinor);
    const day = (instant: Date | null | undefined) => (instant ? businessDay(instant) : null);

    return {
      orders: orders.length,
      lastOrderOn: day(orders.at(-1)?.confirmedAt),
      owingSince: day(owing?.confirmedAt),
      oldestOwingOrderId: owing?.id ?? null,
      payments: payments.map((payment) => ({
        id: payment.id,
        orderId: payment.orderId,
        orderNumber: payment.order.number,
        amountMinor: String(payment.amountMinor),
        method: payment.method,
        paidAt: payment.paidAt.toISOString(),
      })),
      products: [...products]
        .sort(([, a], [, b]) => (a.sales === b.sales ? 0 : a.sales > b.sales ? -1 : 1))
        .slice(0, PRODUCTS)
        .map(([productId, { name, units, sales }]) => ({
          productId,
          name,
          units,
          salesMinor: String(sales),
        })),
    };
  }

  async product(productId: string): Promise<ProductActivityDto> {
    const found = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!found) throw new NotFoundException();
    const { role } = this.tenant.require();
    const orders = await this.prisma.order.findMany({
      where: { lifecycle: 'confirmed', items: { some: { productId } } },
      orderBy: [{ confirmedAt: 'desc' }, { number: 'desc' }],
      select: {
        id: true,
        number: true,
        confirmedAt: true,
        fulfillmentStatus: true,
        totalMinor: true,
        customer: { select: { name: true } },
        items: { select: { ...itemSelect, allocatedQuantity: true, deliveredQuantity: true } },
      },
    });

    let units = 0;
    let sales = 0n;
    let toDeliver = 0;
    let pending = 0;
    const rows = orders.map((order) => {
      const shares = sharesOf(order);
      const own = order.items.filter((item) => item.productId === productId);
      for (const item of own) {
        units += item.quantity;
        sales += shares.get(item.id) ?? 0n;
        toDeliver += item.allocatedQuantity - item.deliveredQuantity;
        pending += item.quantity - item.allocatedQuantity;
      }
      return {
        orderId: order.id,
        number: order.number,
        customerName: order.customer.name,
        quantity: own.reduce((sum, item) => sum + item.quantity, 0),
        unitPriceMinor: String(own[0]!.unitPriceMinor),
        status: order.fulfillmentStatus,
        confirmedOn: businessDay(order.confirmedAt!),
      };
    });

    return {
      sold: { units, salesMinor: can(role, 'finance.read') ? String(sales) : null },
      stock: can(role, 'purchasing')
        ? { surplus: await this.surplus(productId), toDeliver, pending }
        : null,
      orders: rows.slice(0, ORDERS),
      purchases: can(role, 'cost.read') ? await this.purchases(productId) : null,
    };
  }

  private async surplus(productId: string): Promise<number> {
    const { _sum } = await this.prisma.purchaseLine.aggregate({
      where: { productId },
      _sum: { quantity: true, allocatedQuantity: true, writtenOffQuantity: true },
    });
    return (_sum.quantity ?? 0) - (_sum.allocatedQuantity ?? 0) - (_sum.writtenOffQuantity ?? 0);
  }

  private async purchases(
    productId: string,
  ): Promise<NonNullable<ProductActivityDto['purchases']>> {
    const base = asCurrency(await baseCurrencyOf(this.prisma));
    const lines = await this.prisma.purchaseLine.findMany({
      where: { productId },
      orderBy: [{ purchasedAt: 'desc' }, { createdAt: 'desc' }],
      take: PURCHASES,
      include: { cycle: { select: { name: true } } },
    });
    return lines.map((line) => {
      const exchangeRate = line.exchangeRate.toFixed();
      return {
        id: line.id,
        quantity: line.quantity,
        unitCost: { amountMinor: String(line.unitCostMinor), currency: line.currency },
        exchangeRate,
        unitCostBaseMinor: String(
          costInBase({
            quantity: 1,
            unitCostMinor: line.unitCostMinor,
            currency: asCurrency(line.currency),
            baseCurrency: base,
            exchangeRate,
          }),
        ),
        purchasedOn: businessDay(line.purchasedAt),
        cycleId: line.purchaseCycleId,
        cycleName: line.cycle?.name ?? null,
      };
    });
  }
}
