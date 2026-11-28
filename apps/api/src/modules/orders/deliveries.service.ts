import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { DeliveryInput, OrderDto, ReleaseInput } from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { conflict } from './errors.js';
import { OrdersReader } from './reader.js';
import { type LockedOrder, type Transaction, lockOrder, recalculateOrder } from './transaction.js';

/** Entrega, sobras e alocação vistas a partir do pedido (PRODUCT §6.6 e §6.7). */
@Injectable()
export class DeliveriesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
    private readonly reader: OrdersReader,
  ) {}

  confirm(orderId: string, { items }: DeliveryInput, idempotencyKey: string): Promise<OrderDto> {
    const { organizationId, userId } = this.tenant.require();
    return this.onOrder(orderId, async (tx, order) => {
      const repeated = await tx.delivery.findFirst({ where: { idempotencyKey } });
      if (repeated) {
        if (repeated.orderId !== orderId) throw conflict('IDEMPOTENCY_CONFLICT');
        return;
      }
      if (order.lifecycle !== 'confirmed') throw conflict('ORDER_NOT_DELIVERABLE');

      const waiting = new Map(
        order.items.map((item) => [item.id, item.allocatedQuantity - item.deliveredQuantity]),
      );
      const chosen =
        items ??
        [...waiting].flatMap(([itemId, quantity]) => (quantity > 0 ? [{ itemId, quantity }] : []));
      if (chosen.length === 0) throw conflict('NOTHING_TO_DELIVER');
      for (const { itemId, quantity } of chosen) {
        if (quantity > (waiting.get(itemId) ?? 0)) throw conflict('DELIVERY_ABOVE_ALLOCATED');
        // Um item repetido na mesma entrega consome o que já foi contado.
        waiting.set(itemId, waiting.get(itemId)! - quantity);
      }

      const delivery = await tx.delivery.create({
        data: { organizationId, orderId, deliveredById: userId, idempotencyKey },
      });
      await tx.deliveryItem.createMany({
        data: chosen.map(({ itemId, quantity }) => ({
          organizationId,
          deliveryId: delivery.id,
          orderItemId: itemId,
          quantity,
        })),
      });
      for (const { itemId, quantity } of chosen) {
        await tx.orderItem.update({
          where: { id: itemId },
          data: { deliveredQuantity: { increment: quantity } },
        });
      }
      await recalculateOrder(tx, orderId);
      await this.record(tx, orderId, 'delivery.confirmed', this.describe(order, chosen));
    });
  }

  revert(orderId: string, deliveryId: string): Promise<OrderDto> {
    const { userId } = this.tenant.require();
    return this.onOrder(orderId, async (tx, order) => {
      const delivery = await tx.delivery.findFirst({
        where: { id: deliveryId, orderId },
        include: { items: true },
      });
      if (!delivery) throw new NotFoundException();
      if (delivery.revertedAt) throw conflict('DELIVERY_ALREADY_REVERTED');
      for (const item of delivery.items) {
        await tx.orderItem.update({
          where: { id: item.orderItemId },
          data: { deliveredQuantity: { decrement: item.quantity } },
        });
      }
      await tx.delivery.update({
        where: { id: deliveryId },
        data: { revertedAt: new Date(), revertedById: userId },
      });
      await recalculateOrder(tx, orderId);
      const chosen = delivery.items.map((item) => ({
        itemId: item.orderItemId,
        quantity: item.quantity,
      }));
      await this.record(tx, orderId, 'delivery.reverted', this.describe(order, chosen));
    });
  }

  /** Solta unidades de um item: elas viram sobra. */
  release(orderId: string, itemId: string, { quantity }: ReleaseInput): Promise<OrderDto> {
    return this.onOrder(orderId, async (tx, order) => {
      const item = order.items.find((line) => line.id === itemId);
      if (!item) throw new NotFoundException();
      if (quantity > item.allocatedQuantity - item.deliveredQuantity) {
        throw conflict('RELEASE_ABOVE_ALLOCATED');
      }
      await this.ledger.releaseFromItem(tx, itemId, quantity);
    });
  }

  /** A oferta de usar a sobra, quando a pessoa aceita: da compra mais antiga primeiro. */
  useLeftovers(orderId: string): Promise<OrderDto> {
    return this.onOrder(orderId, async (tx, order) => {
      if (order.lifecycle !== 'confirmed') throw conflict('ORDER_NOT_DELIVERABLE');
      const demands = await this.ledger.demand(tx, { orderId });
      const lines = await this.ledger.surplus(tx, {
        productIds: demands.map((demand) => demand.productId),
      });
      if ((await this.ledger.distribute(tx, lines, demands)) === 0) {
        throw new ConflictException({
          code: 'NOTHING_TO_ALLOCATE',
          message: 'Não há sobra para este pedido.',
        });
      }
    });
  }

  private async onOrder(
    orderId: string,
    operation: (tx: Transaction, order: LockedOrder) => Promise<void>,
  ): Promise<OrderDto> {
    const { organizationId } = this.tenant.require();
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      await operation(tx, await lockOrder(tx, organizationId, orderId));
    });
    return this.reader.get(orderId);
  }

  private describe(order: LockedOrder, chosen: { itemId: string; quantity: number }[]) {
    const names = new Map(order.items.map((item) => [item.id, item.productName]));
    return {
      items: chosen.map(({ itemId, quantity }) => ({ name: names.get(itemId)!, quantity })),
    };
  }

  private record(
    tx: Transaction,
    orderId: string,
    action: string,
    data: { items: { name: string; quantity: number }[] },
  ) {
    const { organizationId, userId } = this.tenant.require();
    return this.audit.record(tx, {
      organizationId,
      actorUserId: userId,
      action,
      entityType: 'order',
      entityId: orderId,
      orderId,
      data,
    });
  }
}
