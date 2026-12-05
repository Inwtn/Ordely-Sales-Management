import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CustomerDto,
  CustomerInput,
  CustomerQuery,
  CustomerRowDto,
  CustomerUpdate,
} from '@ordely/contracts';
import { normalizePhone, searchKey } from '@ordely/domain';
import { inOrderOf, searchByName, sql } from '../../infrastructure/search.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { businessDay } from '../../infrastructure/business-time.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { photoVersionOf } from '../catalog/photo.js';
import { AuditLog } from '../platform/audit-log.service.js';

/** Quantos produtos a lista mostra de cada cliente. */
const TOP_PRODUCTS = 3;

const owing = {
  orders: {
    some: {
      lifecycle: 'confirmed' as const,
      financialStatus: { in: ['pending' as const, 'partially_paid' as const] },
    },
  },
};

interface CustomerRow {
  id: string;
  number: number;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  archivedAt: Date | null;
  anonymizedAt: Date | null;
}

const toDto = (row: CustomerRow): CustomerDto => ({
  id: row.id,
  number: row.number,
  name: row.name,
  phone: row.phone,
  whatsapp: row.whatsapp,
  email: row.email,
  address: row.address,
  notes: row.notes,
  archived: row.archivedAt !== null,
  anonymized: row.anonymizedAt !== null,
});

/** O nome que fica no lugar do apagado: os pedidos e o financeiro continuam somando. */
export const anonymousName = (number: number) => `Cliente removido nº ${number}`;

const anonymizedConflict = () =>
  new ConflictException({
    code: 'CUSTOMER_ANONYMIZED',
    message: 'Os dados deste cliente foram apagados e não podem ser editados.',
  });

const phoneOf = (value: string | null | undefined) =>
  value === undefined ? undefined : value && normalizePhone(value);

/** Campos informados, já na forma em que são gravados; os ausentes não mudam. */
function toData({ name, phone, whatsapp, email, address, notes }: CustomerUpdate) {
  return {
    ...(name === undefined ? {} : { name, searchName: searchKey(name) }),
    ...(phone === undefined ? {} : { phone: phoneOf(phone) ?? null }),
    ...(whatsapp === undefined ? {} : { whatsapp: phoneOf(whatsapp) ?? null }),
    ...(email === undefined ? {} : { email }),
    ...(address === undefined ? {} : { address }),
    ...(notes === undefined ? {} : { notes }),
  };
}

@Injectable()
export class CustomersService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
  ) {}

  async list(query: CustomerQuery): Promise<{ items: CustomerRowDto[]; total: number }> {
    const page = await this.page(query);
    return { items: await this.withActivity(page.items), total: page.total };
  }

  private async page(query: CustomerQuery): Promise<{ items: CustomerDto[]; total: number }> {
    const { search, status, phone, limit, offset } = query;
    const archivedAt = status === 'archived' ? { not: null } : null;
    const where = status === 'owing' ? { archivedAt, ...owing } : { archivedAt };

    if (phone !== undefined) {
      const normalized = normalizePhone(phone);
      if (!normalized) return { items: [], total: 0 };
      // O aviso de duplicidade considera também os arquivados.
      const rows = await this.prisma.customer.findMany({
        where: { OR: [{ phone: normalized }, { whatsapp: normalized }] },
        orderBy: { searchName: 'asc' },
        take: limit,
      });
      return { items: rows.map(toDto), total: rows.length };
    }

    // Quem comprou há pouco tempo primeiro; sem pedido, por nome. Só entre os ativos, que é o
    // que o seletor do pedido mostra.
    if (!search && query.sort === 'recent' && status === 'active') {
      const ids = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT c.id FROM customers c
        LEFT JOIN orders o
          ON o.customer_id = c.id AND o.organization_id = c.organization_id
        WHERE c.organization_id = ${this.tenant.require().organizationId}::uuid
          AND c.archived_at IS NULL
        GROUP BY c.id
        ORDER BY MAX(o.created_at) DESC NULLS LAST, c.search_name, c.id
        LIMIT ${limit} OFFSET ${offset}`;
      const [rows, total] = await Promise.all([
        this.prisma.customer.findMany({ where: { id: { in: ids.map((row) => row.id) } } }),
        this.prisma.customer.count({ where }),
      ]);
      return {
        items: inOrderOf(
          ids.map((row) => row.id),
          rows,
        ).map(toDto),
        total,
      };
    }

    if (!search) {
      const [rows, total] = await Promise.all([
        this.prisma.customer.findMany({
          where,
          orderBy: [{ searchName: 'asc' }, { id: 'asc' }],
          take: limit,
          skip: offset,
        }),
        this.prisma.customer.count({ where }),
      ]);
      return { items: rows.map(toDto), total };
    }

    const digits = search.replace(/\D/g, '');
    const { ids, total } = await searchByName(this.prisma, {
      table: 'customers',
      organizationId: this.tenant.require().organizationId,
      term: search,
      filters: [
        status === 'archived' ? sql`archived_at IS NOT NULL` : sql`archived_at IS NULL`,
        ...(status === 'owing'
          ? [
              sql`EXISTS (SELECT 1 FROM orders o WHERE o.customer_id = customers.id
                AND o.organization_id = customers.organization_id AND o.lifecycle = 'confirmed'
                AND o.financial_status IN ('pending', 'partially_paid'))`,
            ]
          : []),
      ],
      alsoMatch:
        digits.length >= 4
          ? sql`(phone LIKE ${`%${digits}%`} OR whatsapp LIKE ${`%${digits}%`})`
          : undefined,
      limit,
      offset,
    });
    const rows = await this.prisma.customer.findMany({ where: { id: { in: ids } } });
    return { items: inOrderOf(ids, rows).map(toDto), total };
  }

  /** O resumo de cada cliente da página, em duas consultas para a página toda. */
  private async withActivity(customers: CustomerDto[]): Promise<CustomerRowDto[]> {
    const ids = customers.map((customer) => customer.id);
    if (ids.length === 0) return [];
    const { organizationId } = this.tenant.require();
    const totals = await this.prisma.order.groupBy({
      by: ['customerId'],
      where: { customerId: { in: ids }, lifecycle: 'confirmed' },
      _count: { _all: true },
      _sum: { totalMinor: true, paidMinor: true },
      _max: { confirmedAt: true },
    });
    const bought = await this.prisma.$queryRaw<
      { customerId: string; productId: string; name: string; units: bigint }[]
    >`
      SELECT o.customer_id AS "customerId", i.product_id AS "productId",
        max(i.product_name) AS name, sum(i.quantity) AS units
      FROM order_items i
      JOIN orders o ON o.id = i.order_id AND o.organization_id = i.organization_id
      WHERE i.organization_id = ${organizationId}::uuid AND o.lifecycle = 'confirmed'
        AND o.customer_id = ANY(${ids}::uuid[])
      GROUP BY o.customer_id, i.product_id
      ORDER BY units DESC, name`;
    const photos = await this.prisma.productPhoto.findMany({
      where: { productId: { in: [...new Set(bought.map((row) => row.productId))] } },
      select: { productId: true, updatedAt: true },
    });
    const photoOf = new Map(photos.map((photo) => [photo.productId, photoVersionOf(photo)]));
    const byCustomer = new Map(totals.map((row) => [row.customerId, row]));
    return customers.map((customer) => {
      const total = byCustomer.get(customer.id);
      const purchased = total?._sum.totalMinor ?? 0n;
      const last = total?._max.confirmedAt;
      return {
        ...customer,
        orders: total?._count._all ?? 0,
        lastOrderOn: last ? businessDay(last) : null,
        purchasedMinor: String(purchased),
        balanceMinor: String(purchased - (total?._sum.paidMinor ?? 0n)),
        products: bought
          .filter((row) => row.customerId === customer.id)
          .slice(0, TOP_PRODUCTS)
          .map((row) => ({
            productId: row.productId,
            name: row.name,
            photoVersion: photoOf.get(row.productId) ?? null,
          })),
      };
    });
  }

  async get(id: string): Promise<CustomerDto> {
    const customer = await this.prisma.customer.findUnique({ where: { id } });
    if (!customer) throw new NotFoundException();
    return toDto(customer);
  }

  async create(input: CustomerInput): Promise<CustomerDto> {
    const { organizationId } = this.tenant.require();
    const customer = await this.prisma.customer.create({
      data: {
        ...toData(input),
        organizationId,
        name: input.name,
        searchName: searchKey(input.name),
      },
    });
    return toDto(customer);
  }

  async update(id: string, { archived, ...input }: CustomerUpdate): Promise<CustomerDto> {
    const current = await this.prisma.customer.findUnique({ where: { id } });
    if (!current) throw new NotFoundException();
    if (current.anonymizedAt) throw anonymizedConflict();
    const customer = await this.prisma.customer.update({
      where: { id },
      data: {
        ...toData(input),
        ...(archived === undefined
          ? {}
          : { archivedAt: archived ? (current.archivedAt ?? new Date()) : null }),
      },
    });
    return toDto(customer);
  }

  /**
   * Atende ao titular que pede a exclusão dos dados (LGPD): nome, contatos, endereço e
   * observações saem, o cadastro fica arquivado com um nome genérico, e os pedidos e pagamentos
   * continuam, porque a loja precisa deles para as contas. Não tem volta. As anotações livres dos
   * pedidos não são lidas: se citarem o cliente, a loja apaga à mão (OPERATIONS, LGPD).
   */
  async anonymize(id: string): Promise<CustomerDto> {
    const { organizationId, userId } = this.tenant.require();
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.customer.findUnique({ where: { id } });
      if (!current) throw new NotFoundException();
      if (current.anonymizedAt) throw anonymizedConflict();
      const name = anonymousName(current.number);
      const now = new Date();
      const customer = await tx.customer.update({
        where: { id },
        data: {
          name,
          searchName: searchKey(name),
          phone: null,
          whatsapp: null,
          email: null,
          address: null,
          notes: null,
          archivedAt: current.archivedAt ?? now,
          anonymizedAt: now,
        },
      });
      // Sem nada do que foi apagado: o histórico guarda só que aconteceu, quando e por quem.
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'customer.anonymized',
        entityType: 'customer',
        entityId: id,
      });
      return toDto(customer);
    });
  }
}
