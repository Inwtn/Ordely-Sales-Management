import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { LeftoverListDto, WriteOffInput } from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import type { Transaction } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { suggestedRates } from './currency.js';
import { conflict } from './errors.js';

/** Sobras: unidades compradas e sem dono, com o custo da compra de origem (PRODUCT §6.6). */
@Injectable()
export class LeftoversService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
  ) {}

  async list(): Promise<LeftoverListDto> {
    const surplus = await this.ledger.surplus(this.prisma);
    const productIds = [...new Set(surplus.map((line) => line.productId))];
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: { id: true, name: true, sku: true },
    });
    const lines = await this.prisma.purchaseLine.findMany({
      where: { id: { in: surplus.map((line) => line.id) } },
      include: { cycle: { select: { name: true } } },
    });
    const demands = await this.ledger.demand(this.prisma, { productIds });
    const detail = new Map(lines.map((line) => [line.id, line]));

    const items = products.map((product) => {
      const own = surplus.filter((line) => line.productId === product.id);
      return {
        productId: product.id,
        name: product.name,
        sku: product.sku,
        available: own.reduce((sum, line) => sum + line.available, 0),
        pending: demands
          .filter((demand) => demand.productId === product.id)
          .reduce((sum, demand) => sum + demand.pendingQuantity, 0),
        lines: own.map((piece) => {
          const line = detail.get(piece.id)!;
          return {
            purchaseId: line.id,
            available: piece.available,
            unitCost: { amountMinor: String(line.unitCostMinor), currency: line.currency },
            purchasedAt: line.purchasedAt.toISOString(),
            cycleName: line.cycle?.name ?? null,
            standalone: line.purchaseCycleId === null,
          };
        }),
      };
    });
    // Primeiro o que resolve um pedido que está esperando.
    items.sort(
      (a, b) =>
        Number(b.pending > 0) - Number(a.pending > 0) || a.name.localeCompare(b.name, 'pt-BR'),
    );
    return { items, suggestedRates: await suggestedRates(this.prisma) };
  }

  /** Distribui a sobra do produto pelos pedidos que o esperam, na ordem de prioridade. */
  async allocate(productId: string): Promise<void> {
    await this.onProduct(productId, async (tx) => {
      const lines = await this.ledger.surplus(tx, { productIds: [productId] });
      const demands = await this.ledger.demand(tx, { productIds: [productId] });
      if ((await this.ledger.distribute(tx, lines, demands)) === 0) {
        throw conflict('NOTHING_TO_ALLOCATE');
      }
    });
  }

  async writeOff(productId: string, { quantity, reason }: WriteOffInput): Promise<void> {
    const { organizationId, userId } = this.tenant.require();
    await this.onProduct(productId, async (tx) => {
      const lines = await this.ledger.surplus(tx, { productIds: [productId] });
      if (quantity > lines.reduce((sum, line) => sum + line.available, 0)) {
        throw conflict('WRITE_OFF_ABOVE_SURPLUS');
      }
      let remaining = quantity;
      for (const line of lines) {
        if (remaining === 0) break;
        const amount = Math.min(remaining, line.available);
        await tx.writeOff.create({
          data: {
            organizationId,
            purchaseLineId: line.id,
            quantity: amount,
            reason,
            recordedById: userId,
          },
        });
        await tx.purchaseLine.update({
          where: { id: line.id },
          data: { writtenOffQuantity: { increment: amount } },
        });
        remaining -= amount;
      }
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'stock.written_off',
        entityType: 'product',
        entityId: productId,
        data: { quantity, reason },
      });
    });
  }

  private async onProduct(productId: string, operation: (tx: Transaction) => Promise<void>) {
    await this.prisma.$transaction(
      async (tx) => {
        await this.ledger.lock(tx);
        const product = await tx.product.findUnique({ where: { id: productId } });
        if (!product) throw new NotFoundException();
        await operation(tx);
      },
      { timeout: 20_000 },
    );
  }
}
