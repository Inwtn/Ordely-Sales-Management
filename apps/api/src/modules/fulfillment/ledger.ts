import { ConflictException, Injectable } from '@nestjs/common';
import { planAllocation } from '@ordely/domain';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { type Transaction, recalculateOrder } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';

/** Unidades de uma compra que ainda não foram alocadas nem baixadas. */
export interface SurplusLine {
  id: string;
  productId: string;
  available: number;
}

/** Unidades alocadas a um item e ainda não entregues. */
export interface Reserved {
  productId: string;
  orderId: string;
  orderNumber: number;
  customerName: string;
  quantity: number;
}

export interface Demand {
  itemId: string;
  orderId: string;
  orderNumber: number;
  confirmedAt: Date;
  productId: string;
  pendingQuantity: number;
}

interface Movement {
  orderId: string;
  name: string;
  quantity: number;
}

export const deliveredConflict = () =>
  new ConflictException({
    code: 'PURCHASE_DELIVERED',
    message: 'Estas unidades já foram entregues. Desfaça a entrega antes.',
  });

/**
 * Único caminho que grava alocações: a alocação, o contador da compra, o contador do item e
 * o status do pedido mudam juntos, na mesma transação (PRODUCT §6.6).
 */
@Injectable()
export class AllocationLedger {
  constructor(
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  /**
   * Fila única por organização para tudo o que mexe em alocação ou entrega, até o fim da
   * transação: duas compras simultâneas não distribuem a mesma demanda, e não há impasse
   * entre travas. O volume do público não justifica travas mais finas.
   */
  async lock(tx: Transaction): Promise<void> {
    const key = `fulfillment:${this.tenant.require().organizationId}`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  /** Sobras, das compras mais antigas para as mais novas. É SQL cru: filtra a organização. */
  async surplus(
    tx: Pick<Transaction, '$queryRaw'>,
    filter: { productIds?: readonly string[]; cycleId?: string } = {},
  ): Promise<SurplusLine[]> {
    const { organizationId } = this.tenant.require();
    const products = filter.productIds ? [...filter.productIds] : null;
    const cycle = filter.cycleId ?? null;
    return tx.$queryRaw<SurplusLine[]>`
      SELECT id, product_id AS "productId",
        quantity - allocated_quantity - written_off_quantity AS available
      FROM purchase_lines
      WHERE organization_id = ${organizationId}::uuid
        AND allocated_quantity + written_off_quantity < quantity
        AND (${products}::uuid[] IS NULL OR product_id = ANY(${products}::uuid[]))
        AND (${cycle}::uuid IS NULL OR purchase_cycle_id = ${cycle}::uuid)
      ORDER BY purchased_at, id`;
  }

  /** Unidades alocadas que ainda não foram entregues, dos pedidos mais antigos aos mais novos. */
  async reserved(tx: Pick<Transaction, '$queryRaw'>): Promise<Reserved[]> {
    const { organizationId } = this.tenant.require();
    return tx.$queryRaw<Reserved[]>`
      SELECT i.product_id AS "productId", o.id AS "orderId", o.number AS "orderNumber",
        c.name AS "customerName", i.allocated_quantity - i.delivered_quantity AS quantity
      FROM order_items i
      JOIN orders o ON o.id = i.order_id AND o.organization_id = i.organization_id
      JOIN customers c ON c.id = o.customer_id AND c.organization_id = o.organization_id
      WHERE i.organization_id = ${organizationId}::uuid
        AND o.lifecycle = 'confirmed'
        AND i.allocated_quantity > i.delivered_quantity
      ORDER BY o.number, i.position`;
  }

  /** Unidades que pedidos confirmados ainda esperam. */
  async demand(
    tx: Transaction,
    filter: { productIds?: readonly string[]; cycleId?: string; orderId?: string } = {},
  ): Promise<Demand[]> {
    const items = await tx.orderItem.findMany({
      where: {
        order: { lifecycle: 'confirmed' },
        allocatedQuantity: { lt: tx.orderItem.fields.quantity },
        ...(filter.productIds ? { productId: { in: [...filter.productIds] } } : {}),
        ...(filter.cycleId ? { purchaseCycleId: filter.cycleId } : {}),
        ...(filter.orderId ? { orderId: filter.orderId } : {}),
      },
      select: {
        id: true,
        orderId: true,
        productId: true,
        quantity: true,
        allocatedQuantity: true,
        order: { select: { number: true, confirmedAt: true } },
      },
    });
    return items.map((item) => ({
      itemId: item.id,
      orderId: item.orderId,
      orderNumber: item.order.number,
      confirmedAt: item.order.confirmedAt!,
      productId: item.productId,
      pendingQuantity: item.quantity - item.allocatedQuantity,
    }));
  }

  /**
   * Distribui as sobras informadas pela demanda, na ordem de confirmação dos pedidos.
   * Devolve quantas unidades foram alocadas.
   */
  async distribute(
    tx: Transaction,
    lines: readonly SurplusLine[],
    demands: readonly Demand[],
  ): Promise<number> {
    const movements: Movement[] = [];
    const products = new Set(lines.map((line) => line.productId));
    for (const productId of products) {
      const supply = lines.filter((line) => line.productId === productId).map((l) => ({ ...l }));
      const wanted = demands.filter((demand) => demand.productId === productId);
      const available = supply.reduce((sum, line) => sum + line.available, 0);
      let current = 0;
      for (const planned of planAllocation(wanted, available)) {
        let remaining = planned.quantity;
        while (remaining > 0) {
          const line = supply[current]!;
          const quantity = Math.min(remaining, line.available);
          if (quantity > 0) movements.push(await this.apply(tx, line.id, planned.itemId, quantity));
          line.available -= quantity;
          remaining -= quantity;
          if (line.available === 0) current += 1;
        }
      }
    }
    await this.settle(tx, 'allocation.created', movements);
    return movements.reduce((sum, movement) => sum + movement.quantity, 0);
  }

  /** Solta unidades de um item, das compras mais novas para as mais antigas. */
  async releaseFromItem(
    tx: Transaction,
    itemId: string,
    quantity: number,
  ): Promise<{ lineId: string; quantity: number }[]> {
    const allocations = await tx.allocation.findMany({
      where: { orderItemId: itemId },
      include: { line: { select: { purchasedAt: true } } },
    });
    allocations.sort((a, b) => b.line.purchasedAt.getTime() - a.line.purchasedAt.getTime());
    const released: { lineId: string; quantity: number }[] = [];
    const movements: Movement[] = [];
    let remaining = quantity;
    for (const allocation of allocations) {
      if (remaining === 0) break;
      const amount = Math.min(remaining, allocation.quantity);
      movements.push(await this.apply(tx, allocation.purchaseLineId, itemId, -amount));
      released.push({ lineId: allocation.purchaseLineId, quantity: amount });
      remaining -= amount;
    }
    await this.settle(tx, 'allocation.released', movements);
    return released;
  }

  /** Unidades de uma compra que podem ser soltas: as que não saíram para o cliente. */
  async releasable(tx: Transaction, lineId: string) {
    const allocations = await tx.allocation.findMany({
      where: { purchaseLineId: lineId },
      include: {
        item: {
          select: {
            allocatedQuantity: true,
            deliveredQuantity: true,
            order: { select: { number: true, confirmedAt: true } },
          },
        },
      },
    });
    // Quem tem menos prioridade perde primeiro.
    allocations.sort(
      (a, b) =>
        b.item.order.confirmedAt!.getTime() - a.item.order.confirmedAt!.getTime() ||
        b.item.order.number - a.item.order.number,
    );
    return allocations.map((allocation) => ({
      itemId: allocation.orderItemId,
      quantity: Math.min(
        allocation.quantity,
        allocation.item.allocatedQuantity - allocation.item.deliveredQuantity,
      ),
    }));
  }

  async releaseFromLine(tx: Transaction, lineId: string, quantity: number): Promise<void> {
    const movements: Movement[] = [];
    let remaining = quantity;
    for (const allocation of await this.releasable(tx, lineId)) {
      if (remaining === 0) break;
      const amount = Math.min(remaining, allocation.quantity);
      if (amount === 0) continue;
      movements.push(await this.apply(tx, lineId, allocation.itemId, -amount));
      remaining -= amount;
    }
    if (remaining > 0) throw deliveredConflict();
    await this.settle(tx, 'allocation.released', movements);
  }

  /** Passa unidades de um item para outro, mantendo a compra de origem (e o custo). */
  async move(tx: Transaction, fromItemId: string, toItemId: string, quantity: number) {
    const released = await this.releaseFromItem(tx, fromItemId, quantity);
    const movements: Movement[] = [];
    for (const piece of released) {
      movements.push(await this.apply(tx, piece.lineId, toItemId, piece.quantity));
    }
    await this.settle(tx, 'allocation.moved', movements);
  }

  private async apply(
    tx: Transaction,
    lineId: string,
    itemId: string,
    delta: number,
  ): Promise<Movement> {
    const { organizationId, userId } = this.tenant.require();
    const where = { purchaseLineId: lineId, orderItemId: itemId };
    const existing = await tx.allocation.findFirst({ where });
    const quantity = (existing?.quantity ?? 0) + delta;
    if (!existing) {
      await tx.allocation.create({
        data: { organizationId, ...where, quantity, allocatedById: userId },
      });
    } else if (quantity === 0) {
      await tx.allocation.delete({ where: { id: existing.id } });
    } else {
      await tx.allocation.update({ where: { id: existing.id }, data: { quantity } });
    }
    await tx.purchaseLine.update({
      where: { id: lineId },
      data: { allocatedQuantity: { increment: delta } },
    });
    const item = await tx.orderItem.update({
      where: { id: itemId },
      data: { allocatedQuantity: { increment: delta } },
      select: { orderId: true, productName: true },
    });
    return { orderId: item.orderId, name: item.productName, quantity: Math.abs(delta) };
  }

  /** Recalcula os pedidos tocados e registra no histórico de cada um o que mudou. */
  private async settle(tx: Transaction, action: string, movements: readonly Movement[]) {
    const { organizationId, userId } = this.tenant.require();
    const orders = [...new Set(movements.map((movement) => movement.orderId))].sort();
    for (const orderId of orders) {
      const totals = new Map<string, number>();
      for (const movement of movements.filter((m) => m.orderId === orderId)) {
        totals.set(movement.name, (totals.get(movement.name) ?? 0) + movement.quantity);
      }
      await recalculateOrder(tx, orderId);
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action,
        entityType: 'order',
        entityId: orderId,
        orderId,
        data: { items: [...totals].map(([name, quantity]) => ({ name, quantity })) },
      });
    }
  }
}
