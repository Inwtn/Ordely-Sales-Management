import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { OrderDto } from '@ordely/contracts';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { detailInclude, toDetail } from './mappers.js';

@Injectable()
export class OrdersReader {
  constructor(@Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma) {}

  async get(id: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({ where: { id }, include: detailInclude });
    if (!order) throw new NotFoundException();
    return toDetail(order);
  }
}
