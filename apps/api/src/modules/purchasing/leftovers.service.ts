import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { LeftoverListDto, WriteOffInput } from '@ordely/contracts';
import { costInBase } from '@ordely/domain';
import { MarketQuotes } from '../../infrastructure/market-quotes.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import type { Transaction } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { baseCurrencyOf, suggestedRates } from './currency.js';
import { conflict } from './errors.js';
import { asCurrency } from './expense-view.js';

/** Sobras: unidades compradas e sem dono, com o custo da compra de origem (PRODUCT §6.6). */
@Injectable()
export class LeftoversService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
    private readonly quotes: MarketQuotes,
  ) {}

  /** O estoque leve: as sobras e as unidades que esperam entrega. */
  async list(): Promise<LeftoverListDto> {
    await this.quotes.ensureFresh(this.prisma);
    const surplus = await this.ledger.surplus(this.prisma);
    const reserved = await this.ledger.reserved(this.prisma);
    const productIds = [...new Set(surplus.map((line) => line.productId))];
    const stocked = await this.prisma.product.findMany({
      where: { id: { in: [...productIds, ...reserved.map((unit) => unit.productId)] } },
      select: { id: true, name: true, sku: true },
    });
    const withSurplus = new Set(productIds);
    const products = stocked.filter((product) => withSurplus.has(product.id));
    const lines = await this.prisma.purchaseLine.findMany({
      where: { id: { in: surplus.map((line) => line.id) } },
      include: { cycle: { select: { name: true } } },
    });
    const demands = await this.ledger.demand(this.prisma, { productIds });
    const detail = new Map(lines.map((line) => [line.id, line]));
    const base = await baseCurrencyOf(this.prisma);

    const items = products.map((product) => {
      const own = surplus.filter((line) => line.productId === product.id);
      // Um arredondamento por compra, como no custo das alocações (DOMAIN_MODEL §7).
      const cost = own.reduce((sum, piece) => {
        const line = detail.get(piece.id)!;
        return (
          sum +
          costInBase({
            quantity: piece.available,
            unitCostMinor: line.unitCostMinor,
            currency: asCurrency(line.currency),
            baseCurrency: asCurrency(base),
            exchangeRate: line.exchangeRate.toFixed(),
          })
        );
      }, 0n);
      return {
        productId: product.id,
        name: product.name,
        sku: product.sku,
        available: own.reduce((sum, line) => sum + line.available, 0),
        pending: demands
          .filter((demand) => demand.productId === product.id)
          .reduce((sum, demand) => sum + demand.pendingQuantity, 0),
        costMinor: String(cost),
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
    const toDeliver = new Map<string, LeftoverListDto['toDeliver'][number]>();
    const byId = new Map(stocked.map((product) => [product.id, product]));
    for (const { productId, ...order } of reserved) {
      const { name, sku } = byId.get(productId)!;
      const row = toDeliver.get(productId) ?? { productId, name, sku, quantity: 0, orders: [] };
      row.quantity += order.quantity;
      // O mesmo produto em duas linhas de um pedido aparece uma vez.
      const same = row.orders.find((existing) => existing.orderId === order.orderId);
      if (same) same.quantity += order.quantity;
      else row.orders.push(order);
      toDeliver.set(productId, row);
    }

    return {
      items,
      toDeliver: [...toDeliver.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
      suggestedRates: await suggestedRates(this.prisma),
    };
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
