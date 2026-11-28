import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { PurchaseInput, PurchaseUpdate } from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';
import { AllocationLedger, deliveredConflict } from '../fulfillment/ledger.js';
import type { Transaction } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { baseCurrencyOf, resolveRate } from './currency.js';
import { conflict } from './errors.js';

@Injectable()
export class PurchasesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
  ) {}

  /**
   * Registra uma compra. Dentro de um ciclo, as unidades já saem distribuídas pela demanda da
   * lista; avulsa (`cycleId` nulo), fica toda como sobra.
   */
  async record(
    cycleId: string | null,
    input: PurchaseInput,
    idempotencyKey: string,
  ): Promise<{ id: string }> {
    const { organizationId, userId } = this.tenant.require();
    return this.prisma.$transaction(
      async (tx) => {
        await this.ledger.lock(tx);
        if (cycleId) await this.assertOpen(tx, cycleId);
        const repeated = await tx.purchaseLine.findFirst({ where: { idempotencyKey } });
        if (repeated) {
          const same =
            repeated.purchaseCycleId === cycleId &&
            repeated.productId === input.productId &&
            repeated.quantity === input.quantity;
          if (!same) throw conflict('IDEMPOTENCY_CONFLICT');
          return { id: repeated.id };
        }
        const product = await tx.product.findUnique({ where: { id: input.productId } });
        if (!product) {
          throw new ValidationFailed([{ path: 'productId', message: 'Produto não encontrado.' }]);
        }
        const { currency, amountMinor } = input.unitCost;
        const exchangeRate = resolveRate(currency, await baseCurrencyOf(tx), input.exchangeRate);

        const line = await tx.purchaseLine.create({
          data: {
            organizationId,
            productId: product.id,
            purchaseCycleId: cycleId,
            quantity: input.quantity,
            unitCostMinor: BigInt(amountMinor),
            currency,
            exchangeRate,
            purchasedAt: input.purchasedAt ? new Date(input.purchasedAt) : new Date(),
            recordedById: userId,
            idempotencyKey,
          },
        });
        if (cycleId) {
          // O produto entra na lista, e uma compra desfaz a marca de indisponível.
          const filter = { purchaseCycleId: cycleId, productId: product.id };
          await tx.cycleProduct.createMany({
            data: [{ organizationId, ...filter }],
            skipDuplicates: true,
          });
          await tx.cycleProduct.updateMany({ where: filter, data: { unavailable: false } });
          await this.ledger.distribute(
            tx,
            [{ id: line.id, productId: product.id, available: input.quantity }],
            await this.ledger.demand(tx, { cycleId, productIds: [product.id] }),
          );
        }
        await this.log(tx, 'purchase.recorded', line.id, {
          productId: product.id,
          quantity: input.quantity,
          unitCostMinor: amountMinor,
          currency,
          exchangeRate,
        });
        return { id: line.id };
      },
      { timeout: 20_000 },
    );
  }

  /** Corrige uma compra; as alocações afetadas são refeitas (PRODUCT §6.5). */
  async update(id: string, input: PurchaseUpdate): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        await this.ledger.lock(tx);
        const line = await this.editable(tx, id);
        const currency = input.unitCost?.currency ?? line.currency;
        const exchangeRate = resolveRate(
          currency,
          await baseCurrencyOf(tx),
          input.exchangeRate ??
            (currency === line.currency ? line.exchangeRate.toFixed() : undefined),
        );
        const unitCostMinor = input.unitCost
          ? BigInt(input.unitCost.amountMinor)
          : line.unitCostMinor;
        const repriced =
          unitCostMinor !== line.unitCostMinor ||
          currency !== line.currency ||
          Number(exchangeRate) !== line.exchangeRate.toNumber();
        // O custo de uma unidade já entregue não muda.
        if (repriced) await this.assertNothingDelivered(tx, line);

        const quantity = input.quantity ?? line.quantity;
        if (quantity < line.writtenOffQuantity) throw conflict('QUANTITY_BELOW_WRITTEN_OFF');
        const excess = line.allocatedQuantity + line.writtenOffQuantity - quantity;
        if (excess > 0) await this.ledger.releaseFromLine(tx, id, excess);

        await tx.purchaseLine.update({
          where: { id },
          data: { quantity, unitCostMinor, currency, exchangeRate },
        });
        if (line.purchaseCycleId) await this.redistribute(tx, line.purchaseCycleId, line.productId);
        await this.log(tx, 'purchase.updated', id, {
          quantity: { from: line.quantity, to: quantity },
          unitCostMinor: { from: String(line.unitCostMinor), to: String(unitCostMinor) },
          currency: { from: line.currency, to: currency },
        });
      },
      { timeout: 20_000 },
    );
  }

  async remove(id: string): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        await this.ledger.lock(tx);
        const line = await this.editable(tx, id);
        if (line.writtenOffQuantity > 0) throw conflict('PURCHASE_WRITTEN_OFF');
        await this.ledger.releaseFromLine(tx, id, line.allocatedQuantity);
        await tx.purchaseLine.delete({ where: { id } });
        if (line.purchaseCycleId) await this.redistribute(tx, line.purchaseCycleId, line.productId);
        await this.log(tx, 'purchase.deleted', id, {
          productId: line.productId,
          quantity: line.quantity,
          unitCostMinor: String(line.unitCostMinor),
          currency: line.currency,
        });
      },
      { timeout: 20_000 },
    );
  }

  async move(fromItemId: string, toItemId: string, quantity: number): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      const select = {
        productId: true,
        quantity: true,
        allocatedQuantity: true,
        deliveredQuantity: true,
        order: { select: { lifecycle: true } },
      } as const;
      const from = await tx.orderItem.findUnique({ where: { id: fromItemId }, select });
      const to = await tx.orderItem.findUnique({ where: { id: toItemId }, select });
      if (!from || !to) throw new NotFoundException();
      if (from.productId !== to.productId) throw conflict('MOVE_OTHER_PRODUCT');
      if (quantity > from.allocatedQuantity - from.deliveredQuantity) {
        throw conflict('MOVE_ABOVE_ALLOCATED');
      }
      const pending = to.order.lifecycle === 'confirmed' ? to.quantity - to.allocatedQuantity : 0;
      if (fromItemId === toItemId || quantity > pending) throw conflict('MOVE_ABOVE_PENDING');
      await this.ledger.move(tx, fromItemId, toItemId, quantity);
    });
  }

  private async redistribute(tx: Transaction, cycleId: string, productId: string) {
    await this.ledger.distribute(
      tx,
      await this.ledger.surplus(tx, { cycleId, productIds: [productId] }),
      await this.ledger.demand(tx, { cycleId, productIds: [productId] }),
    );
  }

  private async assertNothingDelivered(
    tx: Transaction,
    line: { id: string; allocatedQuantity: number },
  ) {
    const free = (await this.ledger.releasable(tx, line.id)).reduce(
      (sum, allocation) => sum + allocation.quantity,
      0,
    );
    if (free < line.allocatedQuantity) throw deliveredConflict();
  }

  private async editable(tx: Transaction, id: string) {
    const line = await tx.purchaseLine.findUnique({ where: { id } });
    if (!line) throw new NotFoundException();
    if (line.purchaseCycleId) await this.assertOpen(tx, line.purchaseCycleId);
    return line;
  }

  private async assertOpen(tx: Transaction, cycleId: string) {
    const cycle = await tx.purchaseCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new NotFoundException();
    if (cycle.status !== 'open') throw conflict('CYCLE_CLOSED');
  }

  private log(tx: Transaction, action: string, entityId: string, data: object) {
    const { organizationId, userId } = this.tenant.require();
    return this.audit.record(tx, {
      organizationId,
      actorUserId: userId,
      action,
      entityType: 'purchase_line',
      entityId,
      data: data as Record<string, string>,
    });
  }
}
