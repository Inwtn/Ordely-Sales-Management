import { Inject, Injectable } from '@nestjs/common';
import type { ExternalInfoDto, ExternalOrderData, ExternalOrderResultDto } from '@ordely/contracts';
import { normalizePhone, searchKey } from '@ordely/domain';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { OrdersService } from '../orders/orders.service.js';

/** O pedido do site, como a Ordely o identifica: o mesmo pedido enviado de novo cai na mesma chave. */
const identityOf = (source: string, reference: string) => `ext:${source}:${reference}`;

@Injectable()
export class ExternalOrdersService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly orders: OrdersService,
  ) {}

  /**
   * Recebe um pedido do site como **rascunho**, para o vendedor conferir. Os itens se casam pelo
   * SKU; o que não for reconhecido fica de fora do pedido e guardado nele, à vista.
   */
  async receive(
    input: ExternalOrderData,
    apiKeyId: string,
  ): Promise<{ result: ExternalOrderResultDto; created: boolean }> {
    const source = input.source ?? 'api';
    const identity = identityOf(source, input.reference);

    const existing = await this.prisma.order.findFirst({
      where: { idempotencyKey: identity },
      select: { id: true, number: true, external: true, _count: { select: { items: true } } },
    });
    if (existing) {
      const unmatched = (existing.external as ExternalInfoDto | null)?.unmatched ?? [];
      return {
        created: false,
        result: {
          id: existing.id,
          number: existing.number,
          status: 'draft',
          repeated: true,
          matchedItems: existing._count.items,
          unmatchedItems: unmatched.map(({ sku, quantity, reason }) => ({ sku, quantity, reason })),
        },
      };
    }

    const wanted = [...new Set(input.items.map((item) => item.sku.toUpperCase()))];
    const products = await this.prisma.product.findMany({
      where: { sku: { in: wanted } },
      select: { id: true, sku: true, active: true },
    });
    const bySku = new Map(products.map((product) => [product.sku.toUpperCase(), product]));
    const matched: { productId: string; quantity: number; unitPriceMinor: string }[] = [];
    const unmatched: ExternalInfoDto['unmatched'] = [];
    for (const item of input.items) {
      const product = bySku.get(item.sku.toUpperCase());
      if (product?.active) {
        matched.push({
          productId: product.id,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
        });
      } else {
        unmatched.push({
          sku: item.sku,
          name: item.name ?? null,
          quantity: item.quantity,
          unitPriceMinor: item.unitPriceMinor,
          reason: product ? 'inactive' : 'unknown',
        });
      }
    }

    // O desconto do site vale para o pedido inteiro; sem alguns itens, ele pode passar do total.
    const subtotal = matched.reduce(
      (sum, item) => sum + BigInt(item.unitPriceMinor) * BigInt(item.quantity),
      0n,
    );
    const discount = input.discountMinor ? BigInt(input.discountMinor) : 0n;
    const discountIgnored = discount > subtotal;

    const customerId = await this.customerFor(input.customer);
    const external: ExternalInfoDto = {
      source,
      reference: input.reference,
      receivedAt: new Date().toISOString(),
      unmatched,
      paid: input.paid
        ? {
            amountMinor: input.paid.amountMinor,
            method: input.paid.method,
            paidAt: input.paid.paidAt ?? null,
          }
        : null,
      discountIgnored,
    };
    const order = await this.orders.create(
      {
        customerId,
        items: matched,
        discount:
          discount > 0n && !discountIgnored
            ? { type: 'amount', amountMinor: String(discount) }
            : null,
        expectedDate: input.expectedDate ?? null,
        notes: input.notes ?? null,
        draft: true,
      },
      identity,
      { external, apiKeyId },
    );
    return {
      created: true,
      result: {
        id: order.id,
        number: order.number,
        status: 'draft',
        repeated: false,
        matchedItems: matched.length,
        unmatchedItems: unmatched.map(({ sku, quantity, reason }) => ({ sku, quantity, reason })),
      },
    };
  }

  /** Quem já é cliente (mesmo telefone ou e-mail) volta a ser ele; senão, nasce um cliente novo. */
  private async customerFor(customer: ExternalOrderData['customer']): Promise<string> {
    const { organizationId } = this.tenant.require();
    const phone = customer.phone ? normalizePhone(customer.phone) : null;
    const known = await this.prisma.customer.findFirst({
      where: {
        archivedAt: null,
        OR: [
          ...(phone ? [{ phone }, { whatsapp: phone }] : []),
          ...(customer.email
            ? [{ email: { equals: customer.email, mode: 'insensitive' as const } }]
            : []),
        ],
      },
      select: { id: true },
    });
    if (known) return known.id;
    const created = await this.prisma.customer.create({
      data: {
        organizationId,
        name: customer.name,
        searchName: searchKey(customer.name),
        phone,
        email: customer.email ?? null,
        address: customer.address ?? null,
      },
      select: { id: true },
    });
    return created.id;
  }
}
