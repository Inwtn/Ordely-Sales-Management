import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type CustomerInput,
  type CustomerQuery,
  type CustomerUpdate,
  customerInputSchema,
  customerQuerySchema,
  customerUpdateSchema,
} from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { Requires } from '../identity/access.js';
import { CustomersService } from './customers.service.js';

@Controller('customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Requires('sales.read')
  @Get()
  list(@Query(new ZodPipe(customerQuerySchema)) query: CustomerQuery) {
    return this.customers.list(query);
  }

  @Requires('sales.read')
  @Get(':customerId')
  get(@Param('customerId', resourceId) id: string) {
    return this.customers.get(id);
  }

  @Requires('sales.write')
  @Post()
  create(@Body(new ZodPipe(customerInputSchema)) input: CustomerInput) {
    return this.customers.create(input);
  }

  @Requires('sales.write')
  @Patch(':customerId')
  update(
    @Param('customerId', resourceId) id: string,
    @Body(new ZodPipe(customerUpdateSchema)) input: CustomerUpdate,
  ) {
    return this.customers.update(id, input);
  }

  /** Exclusão dos dados pessoais a pedido do cliente (LGPD). Sem volta: só quem gerencia a loja. */
  @Requires('store.manage')
  @Post(':customerId/anonymize')
  @HttpCode(HttpStatus.OK)
  anonymize(@Param('customerId', resourceId) id: string) {
    return this.customers.anonymize(id);
  }
}
