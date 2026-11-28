import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  type CancelOrderInput,
  type OrderData,
  type OrderQuery,
  type OrderTotalsQuery,
  type OrderUpdate,
  type PaymentInput,
  type RefundInput,
  cancelOrderSchema,
  orderInputSchema,
  orderQuerySchema,
  orderTotalsQuerySchema,
  orderUpdateSchema,
  paymentInputSchema,
  refundInputSchema,
} from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { OrdersService } from './orders.service.js';
import { PaymentsService } from './payments.service.js';

const KEY_PATTERN = /^[A-Za-z0-9-]{8,80}$/;

/** `Idempotency-Key`: repetir a requisição com a mesma chave não duplica o registro. */
function readKey(value: string | undefined): string | undefined {
  if (value === undefined || KEY_PATTERN.test(value)) return value;
  throw new BadRequestException({
    code: 'IDEMPOTENCY_KEY_INVALID',
    message: 'Chave de repetição inválida.',
  });
}

function requireKey(value: string | undefined): string {
  const key = readKey(value);
  if (key) return key;
  throw new BadRequestException({
    code: 'IDEMPOTENCY_KEY_REQUIRED',
    message: 'Envie o cabeçalho Idempotency-Key.',
  });
}

@Controller('orders')
export class OrdersController {
  constructor(
    private readonly orders: OrdersService,
    private readonly payments: PaymentsService,
  ) {}

  @Get()
  list(@Query(new ZodPipe(orderQuerySchema)) query: OrderQuery) {
    return this.orders.list(query);
  }

  // Antes de ':orderId', para o caminho fixo não ser lido como identificador.
  @Get('overview')
  overview(@Query(new ZodPipe(orderTotalsQuerySchema)) query: OrderTotalsQuery) {
    return this.orders.overview(query);
  }

  @Get(':orderId')
  get(@Param('orderId', resourceId) id: string) {
    return this.orders.get(id);
  }

  @Get(':orderId/history')
  history(@Param('orderId', resourceId) id: string) {
    return this.orders.history(id);
  }

  @Post()
  create(
    @Body(new ZodPipe(orderInputSchema)) input: OrderData,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.orders.create(input, readKey(key));
  }

  @Patch(':orderId')
  update(
    @Param('orderId', resourceId) id: string,
    @Body(new ZodPipe(orderUpdateSchema)) input: OrderUpdate,
    @Headers('if-match') version?: string,
  ) {
    return this.orders.update(id, input, version);
  }

  @Post(':orderId/confirm')
  @HttpCode(HttpStatus.OK)
  confirm(@Param('orderId', resourceId) id: string) {
    return this.orders.confirm(id);
  }

  @Post(':orderId/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('orderId', resourceId) id: string,
    @Body(new ZodPipe(cancelOrderSchema)) input: CancelOrderInput,
  ) {
    return this.orders.cancel(id, input);
  }

  @Post(':orderId/payments')
  pay(
    @Param('orderId', resourceId) id: string,
    @Body(new ZodPipe(paymentInputSchema)) input: PaymentInput,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.payments.record(id, input, requireKey(key));
  }

  @Post(':orderId/payments/:paymentId/refund')
  refund(
    @Param('orderId', resourceId) id: string,
    @Param('paymentId', resourceId) paymentId: string,
    @Body(new ZodPipe(refundInputSchema)) input: RefundInput,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.payments.refund(id, paymentId, input, requireKey(key));
  }

  @Delete(':orderId/payments/:paymentId')
  removePayment(
    @Param('orderId', resourceId) id: string,
    @Param('paymentId', resourceId) paymentId: string,
  ) {
    return this.payments.remove(id, paymentId);
  }
}
