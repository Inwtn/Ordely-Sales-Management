import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { CategoryDto, CategoryInput } from '@ordely/contracts';
import { isUniqueViolation } from '../../infrastructure/database-errors.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';

const select = { id: true, name: true } as const;

const alreadyExists = (error: unknown) =>
  isUniqueViolation(error)
    ? new ConflictException({ code: 'CATEGORY_EXISTS', message: 'Essa categoria já existe.' })
    : error;

@Injectable()
export class CategoriesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
  ) {}

  list(): Promise<CategoryDto[]> {
    return this.prisma.productCategory.findMany({ select, orderBy: { name: 'asc' } });
  }

  async create({ name }: CategoryInput): Promise<CategoryDto> {
    const { organizationId } = this.tenant.require();
    try {
      return await this.prisma.productCategory.create({
        data: { organizationId, name },
        select,
      });
    } catch (error) {
      throw alreadyExists(error);
    }
  }

  async rename(id: string, { name }: CategoryInput): Promise<CategoryDto> {
    await this.assertExists(id);
    try {
      return await this.prisma.productCategory.update({ where: { id }, data: { name }, select });
    } catch (error) {
      throw alreadyExists(error);
    }
  }

  /** Os produtos continuam no catálogo, sem categoria. */
  async remove(id: string): Promise<void> {
    await this.assertExists(id);
    await this.prisma.$transaction(async (tx) => {
      await tx.product.updateMany({ where: { categoryId: id }, data: { categoryId: null } });
      await tx.productCategory.delete({ where: { id } });
    });
  }

  private async assertExists(id: string): Promise<void> {
    const category = await this.prisma.productCategory.findUnique({ where: { id }, select });
    if (!category) throw new NotFoundException();
  }
}
