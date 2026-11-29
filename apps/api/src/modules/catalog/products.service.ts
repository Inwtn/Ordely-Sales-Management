import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  NextSkuDto,
  ProductDto,
  ProductInput,
  ProductQuery,
  ProductUpdate,
} from '@ordely/contracts';
import { can, formatSku, searchKey } from '@ordely/domain';
import { isUniqueViolation } from '../../infrastructure/database-errors.js';
import { inOrderOf, searchByName, sql } from '../../infrastructure/search.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';

/**
 * Quantos números podem ser pulados: depois de uma troca de prefixo, um código novo pode
 * coincidir com um antigo ("P1" + 05 e "P" + 105).
 */
const SKU_ATTEMPTS = 200;

const include = { category: { select: { id: true, name: true } } } as const;

interface ProductRow {
  id: string;
  name: string;
  sku: string;
  brand: string | null;
  description: string | null;
  category: { id: string; name: string } | null;
  estimatedCostMinor: bigint | null;
  estimatedCostCurrency: string | null;
  suggestedPriceMinor: bigint | null;
  active: boolean;
}

const toDto = (row: ProductRow): ProductDto => ({
  id: row.id,
  name: row.name,
  sku: row.sku,
  brand: row.brand,
  description: row.description,
  category: row.category,
  estimatedCost:
    row.estimatedCostMinor === null || row.estimatedCostCurrency === null
      ? null
      : { amountMinor: String(row.estimatedCostMinor), currency: row.estimatedCostCurrency },
  suggestedPriceMinor: row.suggestedPriceMinor === null ? null : String(row.suggestedPriceMinor),
  active: row.active,
});

/** Campos informados, já na forma em que são gravados; os ausentes não mudam. */
function toData(input: ProductUpdate) {
  const { name, brand, description, categoryId, estimatedCost, suggestedPriceMinor } = input;
  return {
    ...(name === undefined ? {} : { name, searchName: searchKey(name) }),
    ...(brand === undefined ? {} : { brand }),
    ...(description === undefined ? {} : { description }),
    ...(categoryId === undefined ? {} : { categoryId }),
    ...(estimatedCost === undefined
      ? {}
      : {
          estimatedCostMinor: estimatedCost ? BigInt(estimatedCost.amountMinor) : null,
          estimatedCostCurrency: estimatedCost?.currency ?? null,
        }),
    ...(suggestedPriceMinor === undefined
      ? {}
      : {
          suggestedPriceMinor: suggestedPriceMinor === null ? null : BigInt(suggestedPriceMinor),
        }),
  };
}

@Injectable()
export class ProductsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
  ) {}

  /** Sem a permissão, o custo não sai na resposta. */
  private view(row: ProductRow): ProductDto {
    const dto = toDto(row);
    return can(this.tenant.require().role, 'cost.read') ? dto : { ...dto, estimatedCost: null };
  }

  async list(query: ProductQuery): Promise<{ items: ProductDto[]; total: number }> {
    const { search, status, categoryId, limit, offset } = query;
    const active = status === 'all' ? undefined : status === 'active';

    if (!search) {
      const where = {
        ...(active === undefined ? {} : { active }),
        ...(categoryId ? { categoryId } : {}),
      };
      const [rows, total] = await Promise.all([
        this.prisma.product.findMany({
          where,
          include,
          orderBy: [{ searchName: 'asc' }, { id: 'asc' }],
          take: limit,
          skip: offset,
        }),
        this.prisma.product.count({ where }),
      ]);
      return { items: rows.map((row) => this.view(row)), total };
    }

    const { ids, total } = await searchByName(this.prisma, {
      table: 'products',
      organizationId: this.tenant.require().organizationId,
      term: search,
      filters: [
        ...(active === undefined ? [] : [sql`active = ${active}`]),
        ...(categoryId ? [sql`category_id = ${categoryId}::uuid`] : []),
      ],
      alsoMatch: sql`starts_with(lower(sku), lower(${search}))`,
      first: sql`(lower(sku) = lower(${search}))`,
      limit,
      offset,
    });
    const rows = await this.prisma.product.findMany({ where: { id: { in: ids } }, include });
    return { items: inOrderOf(ids, rows).map((row) => this.view(row)), total };
  }

  async get(id: string): Promise<ProductDto> {
    const product = await this.prisma.product.findUnique({ where: { id }, include });
    if (!product) throw new NotFoundException();
    return this.view(product);
  }

  /** Prévia para o formulário: não reserva o número. */
  async nextSku(): Promise<NextSkuDto> {
    const { skuPrefix, nextSkuNumber } = await this.prisma.organization.findFirstOrThrow({
      select: { skuPrefix: true, nextSkuNumber: true },
    });
    return { sku: formatSku(skuPrefix, nextSkuNumber) };
  }

  /** O SKU é sempre do sistema: não vem do cliente e não muda depois. */
  async create(input: ProductInput): Promise<ProductDto> {
    const { organizationId, role } = this.tenant.require();
    if (input.estimatedCost && !can(role, 'cost.read')) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Seu perfil não informa custo.',
      });
    }
    await this.assertCategory(input.categoryId);
    const data = {
      ...toData(input),
      organizationId,
      name: input.name,
      searchName: searchKey(input.name),
    };

    for (let attempt = 0; attempt < SKU_ATTEMPTS; attempt += 1) {
      const sku = await this.takeNextSku(organizationId);
      try {
        return this.view(await this.prisma.product.create({ data: { ...data, sku }, include }));
      } catch (error) {
        // O código já existe: o próximo é tentado.
        if (!isUniqueViolation(error)) throw error;
      }
    }
    throw new ConflictException({
      code: 'SKU_UNAVAILABLE',
      message: 'Não foi possível gerar o SKU. Tente novamente.',
    });
  }

  async update(id: string, { active, ...input }: ProductUpdate): Promise<ProductDto> {
    await this.get(id);
    await this.assertCategory(input.categoryId);
    const product = await this.prisma.product.update({
      where: { id },
      data: { ...toData(input), ...(active === undefined ? {} : { active }) },
      include,
    });
    return this.view(product);
  }

  /**
   * O incremento é uma atualização atômica fora de transação: criações simultâneas recebem
   * números diferentes e um número gasto nunca volta.
   */
  private async takeNextSku(organizationId: string): Promise<string> {
    const { skuPrefix, nextSkuNumber } = await this.prisma.organization.update({
      where: { id: organizationId },
      data: { nextSkuNumber: { increment: 1 } },
      select: { skuPrefix: true, nextSkuNumber: true },
    });
    return formatSku(skuPrefix, nextSkuNumber - 1);
  }

  private async assertCategory(categoryId: string | null | undefined): Promise<void> {
    if (!categoryId) return;
    const category = await this.prisma.productCategory.findUnique({ where: { id: categoryId } });
    if (category) return;
    throw new ValidationFailed([{ path: 'categoryId', message: 'Categoria não encontrada.' }]);
  }
}
