import { Controller, Get, Inject, NotFoundException, Param, ParseIntPipe } from '@nestjs/common';
import type { RecordLookupDto } from '@ordely/contracts';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { Requires } from '../identity/access.js';

/** Números vão de 1 ao limite de um inteiro do Postgres; fora disso, não há ficha. */
const number = new ParseIntPipe({
  exceptionFactory: () => new NotFoundException(),
});
const MAX = 2_147_483_647;

/**
 * O número da ficha no endereço (/pedidos/41, /clientes/7) convertido no id que o resto da API
 * usa. Cada loja tem a própria numeração: o mesmo número em outra loja é outra ficha.
 */
@Controller('lookup')
export class RecordsController {
  constructor(@Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma) {}

  @Get('orders/:number')
  @Requires('sales.read')
  order(@Param('number', number) value: number) {
    return this.found(value, (where) => this.prisma.order.findFirst({ where, select: { id: true } }));
  }

  @Get('customers/:number')
  @Requires('sales.read')
  customer(@Param('number', number) value: number) {
    return this.found(value, (where) =>
      this.prisma.customer.findFirst({ where, select: { id: true } }),
    );
  }

  @Get('products/:number')
  @Requires('sales.read')
  product(@Param('number', number) value: number) {
    return this.found(value, (where) =>
      this.prisma.product.findFirst({ where, select: { id: true } }),
    );
  }

  @Get('purchase-cycles/:number')
  @Requires('purchasing')
  cycle(@Param('number', number) value: number) {
    return this.found(value, (where) =>
      this.prisma.purchaseCycle.findFirst({ where, select: { id: true } }),
    );
  }

  private async found(
    value: number,
    find: (where: { number: number }) => Promise<{ id: string } | null>,
  ): Promise<RecordLookupDto> {
    if (value < 1 || value > MAX) throw new NotFoundException();
    const row = await find({ number: value });
    if (!row) throw new NotFoundException();
    return row;
  }
}
