import { Inject, Injectable } from '@nestjs/common';
import { businessDay } from '../../infrastructure/business-time.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';

/** Pedidos confirmados que ainda devem alguma coisa. */
export const WITH_BALANCE = {
  lifecycle: 'confirmed' as const,
  financialStatus: { in: ['pending', 'partially_paid'] as ('pending' | 'partially_paid')[] },
};

/** Quem deve, para o painel e o financeiro mostrarem o mesmo número. */
@Injectable()
export class ReceivablesService {
  constructor(@Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma) {}

  /** Todos os clientes com saldo, do maior para o menor; `limit` devolve só os primeiros. */
  async byCustomer(limit?: number) {
    const grouped = await this.prisma.order.groupBy({
      by: ['customerId'],
      where: WITH_BALANCE,
      _sum: { totalMinor: true, paidMinor: true },
      _count: { _all: true },
      _min: { confirmedAt: true },
    });
    const top = grouped
      .map((row) => ({
        customerId: row.customerId,
        balance: (row._sum.totalMinor ?? 0n) - (row._sum.paidMinor ?? 0n),
        orders: row._count._all,
        since: row._min.confirmedAt!,
      }))
      .filter((row) => row.balance > 0n)
      .sort((a, b) => (a.balance === b.balance ? 0 : a.balance > b.balance ? -1 : 1))
      .slice(0, limit);
    const customers = await this.prisma.customer.findMany({
      where: { id: { in: top.map((row) => row.customerId) } },
      select: { id: true, name: true },
    });
    const names = new Map(customers.map((customer) => [customer.id, customer.name]));
    return top.map((row) => ({
      customerId: row.customerId,
      customerName: names.get(row.customerId) ?? '',
      balanceMinor: String(row.balance),
      orders: row.orders,
      since: businessDay(row.since),
    }));
  }
}
