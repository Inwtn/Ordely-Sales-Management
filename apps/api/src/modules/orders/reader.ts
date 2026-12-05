import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { OrderDto } from '@ordely/contracts';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import { detailInclude, toDetail } from './mappers.js';
import { unappliedPayments } from './unapplied.js';

@Injectable()
export class OrdersReader {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly ledger: AllocationLedger,
  ) {}

  async get(id: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: detailInclude });
    if (!order) throw new NotFoundException();
    const surplus = await this.ledger.surplus(this.prisma, {
      productIds: order.items.map((item) => item.productId),
    });
    const leftovers = new Map<string, number>();
    for (const line of surplus) {
      leftovers.set(line.productId, (leftovers.get(line.productId) ?? 0) + line.available);
    }
    const users = await this.prisma.user.findMany({
      where: { id: { in: order.deliveries.map((delivery) => delivery.deliveredById) } },
      select: { id: true, name: true },
    });
    const userNames = new Map(users.map((user) => [user.id, user.name]));
    return toDetail(order, {
      leftovers,
      userNames,
      unapplied: await unappliedPayments(this.prisma, id),
    });
  }
}
