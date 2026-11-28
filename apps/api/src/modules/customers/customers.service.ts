import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CustomerDto, CustomerInput, CustomerQuery, CustomerUpdate } from '@ordely/contracts';
import { normalizePhone, searchKey } from '@ordely/domain';
import { inOrderOf, searchByName, sql } from '../../infrastructure/search.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';

interface CustomerRow {
  id: string;
  name: string;
  phone: string | null;
  whatsapp: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  archivedAt: Date | null;
}

const toDto = (row: CustomerRow): CustomerDto => ({
  id: row.id,
  name: row.name,
  phone: row.phone,
  whatsapp: row.whatsapp,
  email: row.email,
  address: row.address,
  notes: row.notes,
  archived: row.archivedAt !== null,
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
  ) {}

  async list(query: CustomerQuery): Promise<{ items: CustomerDto[]; total: number }> {
    const { search, status, phone, limit, offset } = query;
    const archivedAt = status === 'archived' ? { not: null } : null;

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

    if (!search) {
      const [rows, total] = await Promise.all([
        this.prisma.customer.findMany({
          where: { archivedAt },
          orderBy: [{ searchName: 'asc' }, { id: 'asc' }],
          take: limit,
          skip: offset,
        }),
        this.prisma.customer.count({ where: { archivedAt } }),
      ]);
      return { items: rows.map(toDto), total };
    }

    const digits = search.replace(/\D/g, '');
    const { ids, total } = await searchByName(this.prisma, {
      table: 'customers',
      organizationId: this.tenant.require().organizationId,
      term: search,
      filters: [status === 'archived' ? sql`archived_at IS NOT NULL` : sql`archived_at IS NULL`],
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
}
