import { Body, Controller, Headers, Param, Post } from '@nestjs/common';
import { type ReceiptInput, receiptInputSchema } from '@ordely/contracts';
import { requireKey } from '../../infrastructure/idempotency.js';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { Requires } from '../identity/access.js';
import { PaymentsService } from './payments.service.js';

@Controller('customers/:customerId/receipts')
export class ReceiptsController {
  constructor(private readonly payments: PaymentsService) {}

  /** Quem registra pagamentos (PRODUCT §6.1) também recebe de um cliente em vários pedidos. */
  @Requires('sales.write')
  @Post()
  receive(
    @Param('customerId', resourceId) customerId: string,
    @Body(new ZodPipe(receiptInputSchema)) input: ReceiptInput,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.payments.receive(customerId, input, requireKey(key));
  }
}
