import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type CycleData,
  type CycleDto,
  type CycleProductUpdate,
  type CycleSummaryDto,
  type ProposalDto,
  cycleSummarySchema,
} from '@ordely/contracts';
import { MarketQuotes } from '../../infrastructure/market-quotes.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import type { Transaction } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { freeDemand } from './currency.js';
import { readCycle } from './cycle-view.js';
import { conflict } from './errors.js';

const LISTED_CYCLES = 50;

@Injectable()
export class CyclesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
    private readonly quotes: MarketQuotes,
  ) {}

  /** Abertos primeiro, depois os mais recentes. */
  async list(): Promise<CycleSummaryDto[]> {
    await this.quotes.ensureFresh(this.prisma);
    const cycles = await this.prisma.purchaseCycle.findMany({
      orderBy: [{ status: 'asc' }, { startsOn: 'desc' }, { createdAt: 'desc' }],
      take: LISTED_CYCLES,
      select: { id: true },
    });
    const summaries: CycleSummaryDto[] = [];
    for (const { id } of cycles) {
      // O schema do resumo descarta as linhas, que a lista de ciclos não usa.
      summaries.push(cycleSummarySchema.parse(await readCycle(this.prisma, id)));
    }
    return summaries;
  }

  async get(id: string): Promise<CycleDto> {
    await this.quotes.ensureFresh(this.prisma);
    return readCycle(this.prisma, id);
  }

  /** O que uma lista nova levaria: toda a demanda que não está em outra lista aberta. */
  async proposal(): Promise<ProposalDto> {
    const items = await this.freeItems(this.prisma);
    const orders = new Map<string, ProposalDto['orders'][number]>();
    for (const item of items) {
      const order = orders.get(item.orderId) ?? {
        orderId: item.orderId,
        orderNumber: item.order.number,
        customerName: item.order.customer.name,
        items: [],
      };
      order.items.push({
        itemId: item.id,
        productId: item.productId,
        productName: item.productName,
        pending: item.quantity - item.allocatedQuantity,
      });
      orders.set(item.orderId, order);
    }
    return { orders: [...orders.values()] };
  }

  async create(input: CycleData): Promise<CycleDto> {
    const { organizationId, userId } = this.tenant.require();
    const id = await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      const skippedOrders = new Set(input.excludeOrderIds);
      const skippedProducts = new Set(input.excludeProductIds);
      const items = (await this.freeItems(tx)).filter(
        (item) => !skippedOrders.has(item.orderId) && !skippedProducts.has(item.productId),
      );
      const cycle = await tx.purchaseCycle.create({
        data: {
          organizationId,
          name: input.name,
          startsOn: new Date(`${input.startsOn}T00:00:00Z`),
        },
      });
      await this.attach(tx, cycle.id, items);
      await this.record(tx, userId, 'cycle.created', cycle.id, { name: input.name });
      return cycle.id;
    });
    return this.get(id);
  }

  async addOrders(cycleId: string, orderIds: string[]): Promise<CycleDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      await this.openCycle(tx, cycleId);
      const found = await tx.order.count({ where: { id: { in: orderIds } } });
      if (found !== new Set(orderIds).size) throw new NotFoundException();
      const items = await tx.orderItem.findMany({
        where: {
          orderId: { in: orderIds },
          order: { lifecycle: 'confirmed' },
          allocatedQuantity: { lt: tx.orderItem.fields.quantity },
        },
        select: { id: true, productId: true, cycle: { select: { id: true, status: true } } },
      });
      if (items.some((item) => item.cycle?.status === 'open' && item.cycle.id !== cycleId)) {
        throw conflict('ITEM_IN_OTHER_CYCLE');
      }
      await this.attach(tx, cycleId, items);
    });
    return this.get(cycleId);
  }

  async removeOrder(cycleId: string, orderId: string): Promise<CycleDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      await this.openCycle(tx, cycleId);
      const where = { orderId, purchaseCycleId: cycleId };
      const items = await tx.orderItem.findMany({ where, select: { productId: true } });
      if (items.length === 0) throw new NotFoundException();
      await tx.orderItem.updateMany({ where, data: { purchaseCycleId: null } });
      // Um produto sem demanda e sem compra sai da lista.
      for (const productId of new Set(items.map((item) => item.productId))) {
        const filter = { purchaseCycleId: cycleId, productId };
        const used =
          (await tx.orderItem.count({ where: filter })) +
          (await tx.purchaseLine.count({ where: filter }));
        if (used === 0) await tx.cycleProduct.deleteMany({ where: filter });
      }
    });
    return this.get(cycleId);
  }

  async updateProduct(
    cycleId: string,
    productId: string,
    { estimatedCost, unavailable, notes }: CycleProductUpdate,
  ): Promise<CycleDto> {
    await this.prisma.$transaction(async (tx) => {
      await this.openCycle(tx, cycleId);
      const row = await tx.cycleProduct.findFirst({
        where: { purchaseCycleId: cycleId, productId },
      });
      if (!row) throw new NotFoundException();
      await tx.cycleProduct.update({
        where: { id: row.id },
        data: {
          ...(estimatedCost === undefined
            ? {}
            : {
                estimatedUnitCostMinor: estimatedCost ? BigInt(estimatedCost.amountMinor) : null,
                estimatedCurrency: estimatedCost?.currency ?? null,
              }),
          ...(unavailable === undefined ? {} : { unavailable }),
          ...(notes === undefined ? {} : { notes }),
        },
      });
    });
    return this.get(cycleId);
  }

  /** Fotografa a necessidade e libera a demanda que não foi atendida. */
  async close(cycleId: string): Promise<CycleDto> {
    const { userId } = this.tenant.require();
    await this.prisma.$transaction(
      async (tx) => {
        await this.ledger.lock(tx);
        await this.openCycle(tx, cycleId);
        const { rows, name } = await readCycle(tx, cycleId);
        for (const row of rows) {
          await tx.cycleProduct.updateMany({
            where: { purchaseCycleId: cycleId, productId: row.productId },
            data: { neededQuantityAtClose: row.needed },
          });
        }
        await tx.purchaseCycle.update({
          where: { id: cycleId },
          data: { status: 'closed', closedAt: new Date(), closedById: userId },
        });
        await this.record(tx, userId, 'cycle.closed', cycleId, { name });
      },
      { timeout: 20_000 },
    );
    return this.get(cycleId);
  }

  private freeItems(db: Pick<Transaction, 'orderItem'>) {
    return db.orderItem.findMany({
      where: { ...freeDemand(), allocatedQuantity: { lt: db.orderItem.fields.quantity } },
      select: {
        id: true,
        orderId: true,
        productId: true,
        productName: true,
        quantity: true,
        allocatedQuantity: true,
        order: { select: { number: true, customer: { select: { name: true } } } },
      },
      orderBy: [{ order: { number: 'asc' } }, { position: 'asc' }],
    });
  }

  private async attach(
    tx: Transaction,
    cycleId: string,
    items: readonly { id: string; productId: string }[],
  ) {
    if (items.length === 0) return;
    const { organizationId } = this.tenant.require();
    await tx.orderItem.updateMany({
      where: { id: { in: items.map((item) => item.id) } },
      data: { purchaseCycleId: cycleId },
    });
    await tx.cycleProduct.createMany({
      data: [...new Set(items.map((item) => item.productId))].map((productId) => ({
        organizationId,
        purchaseCycleId: cycleId,
        productId,
      })),
      skipDuplicates: true,
    });
  }

  private async openCycle(tx: Transaction, id: string) {
    const cycle = await tx.purchaseCycle.findUnique({ where: { id } });
    if (!cycle) throw new NotFoundException();
    if (cycle.status !== 'open') throw conflict('CYCLE_CLOSED');
    return cycle;
  }

  private record(
    tx: Transaction,
    userId: string,
    action: string,
    entityId: string,
    data: Record<string, string>,
  ) {
    const { organizationId } = this.tenant.require();
    return this.audit.record(tx, {
      organizationId,
      actorUserId: userId,
      action,
      entityType: 'purchase_cycle',
      entityId,
      data,
    });
  }
}
