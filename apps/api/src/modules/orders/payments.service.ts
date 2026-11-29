import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { OrderDto, PaymentInput, RefundInput } from '@ordely/contracts';
import { canStillDeletePayment } from '@ordely/domain';
import { type Tenant, TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { conflict } from './errors.js';
import { refundableOf } from './mappers.js';
import { OrdersReader } from './reader.js';
import { type LockedOrder, type Transaction, lockOrder, recalculateOrder } from './transaction.js';

/** Registra um pagamento já com o pedido travado (ou recém-criado) pela transação. */
export async function insertPayment(
  tx: Transaction,
  audit: AuditLog,
  { organizationId, userId }: Tenant,
  {
    order,
    input,
    balanceMinor,
    idempotencyKey,
  }: {
    order: { id: string; currency: string };
    input: Omit<PaymentInput, 'amountMinor'> & { amountMinor: string };
    balanceMinor: bigint;
    idempotencyKey: string;
  },
): Promise<void> {
  const amountMinor = BigInt(input.amountMinor);
  if (amountMinor > balanceMinor) throw conflict('PAYMENT_ABOVE_BALANCE');
  const { paymentMethods } = await tx.organization.findFirstOrThrow({
    select: { paymentMethods: true },
  });
  if (!paymentMethods.includes(input.method)) {
    throw new ValidationFailed([
      { path: 'method', message: 'A loja não aceita esta forma de pagamento.' },
    ]);
  }
  const payment = await tx.payment.create({
    data: {
      organizationId,
      orderId: order.id,
      amountMinor,
      currency: order.currency,
      method: input.method,
      paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
      notes: input.notes ?? null,
      idempotencyKey,
      recordedById: userId,
    },
  });
  await audit.record(tx, {
    organizationId,
    actorUserId: userId,
    action: 'payment.recorded',
    entityType: 'payment',
    entityId: payment.id,
    orderId: order.id,
    data: { amountMinor: String(amountMinor), method: input.method },
  });
}

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly reader: OrdersReader,
  ) {}

  record(orderId: string, input: PaymentInput, idempotencyKey: string): Promise<OrderDto> {
    return this.onLockedOrder(orderId, async (tx, order) => {
      if (await this.isRepeated(tx, idempotencyKey, orderId, BigInt(input.amountMinor))) return;
      if (order.lifecycle !== 'confirmed') throw conflict('ORDER_NOT_PAYABLE');
      await insertPayment(tx, this.audit, this.tenant.require(), {
        order,
        input,
        balanceMinor: order.totalMinor - order.paidMinor,
        idempotencyKey,
      });
    });
  }

  refund(
    orderId: string,
    paymentId: string,
    input: RefundInput,
    idempotencyKey: string,
  ): Promise<OrderDto> {
    const { organizationId, userId } = this.tenant.require();
    const amountMinor = BigInt(input.amountMinor);
    return this.onLockedOrder(orderId, async (tx, order) => {
      const payment = this.find(order, paymentId);
      if (await this.isRepeated(tx, idempotencyKey, orderId, -amountMinor)) return;
      if (amountMinor > refundableOf(payment, order.payments)) {
        throw conflict('REFUND_ABOVE_PAYMENT');
      }
      const refund = await tx.payment.create({
        data: {
          organizationId,
          orderId,
          amountMinor: -amountMinor,
          currency: order.currency,
          method: payment.method,
          paidAt: new Date(),
          notes: input.notes ?? null,
          refundOfPaymentId: payment.id,
          idempotencyKey,
          recordedById: userId,
        },
      });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'payment.refunded',
        entityType: 'payment',
        entityId: refund.id,
        orderId,
        data: { amountMinor: String(amountMinor), refundOfPaymentId: payment.id },
      });
    });
  }

  /** Só para erro de digitação, nos primeiros minutos; depois, a correção é um estorno. */
  remove(orderId: string, paymentId: string): Promise<OrderDto> {
    const { organizationId, userId } = this.tenant.require();
    return this.onLockedOrder(orderId, async (tx, order) => {
      const payment = this.find(order, paymentId);
      if (!canStillDeletePayment(payment.createdAt, new Date())) {
        throw conflict('PAYMENT_DELETE_EXPIRED');
      }
      if (order.payments.some((other) => other.refundOfPaymentId === paymentId)) {
        throw conflict('PAYMENT_HAS_REFUNDS');
      }
      await tx.payment.delete({ where: { id: paymentId } });
      await this.audit.record(tx, {
        organizationId,
        actorUserId: userId,
        action: 'payment.deleted',
        entityType: 'payment',
        entityId: paymentId,
        orderId,
        data: {
          amountMinor: String(payment.amountMinor),
          method: payment.method,
          paidAt: payment.paidAt.toISOString(),
        },
      });
    });
  }

  private async onLockedOrder(
    orderId: string,
    operation: (tx: Transaction, order: LockedOrder) => Promise<void>,
  ): Promise<OrderDto> {
    const { organizationId } = this.tenant.require();
    await this.prisma.$transaction(async (tx) => {
      await operation(tx, await lockOrder(tx, organizationId, orderId));
      await recalculateOrder(tx, orderId);
    });
    return this.reader.get(orderId);
  }

  /** Verdadeiro quando esta mesma operação já foi registrada; a repetição não faz nada. */
  private async isRepeated(
    tx: Transaction,
    idempotencyKey: string,
    orderId: string,
    amountMinor: bigint,
  ): Promise<boolean> {
    const existing = await tx.payment.findFirst({ where: { idempotencyKey } });
    if (!existing) return false;
    if (existing.orderId !== orderId || existing.amountMinor !== amountMinor) {
      throw conflict('IDEMPOTENCY_CONFLICT');
    }
    return true;
  }

  private find(order: LockedOrder, paymentId: string) {
    const payment = order.payments.find((item) => item.id === paymentId);
    if (!payment) throw new NotFoundException();
    return payment;
  }
}
