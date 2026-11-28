import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CurrencyRateInput,
  CurrencyRatesDto,
  ExpenseData,
  ExpenseListDto,
  ExpenseQuery,
} from '@ordely/contracts';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { TENANT_PRISMA, type TenantPrisma } from '../../infrastructure/tenant-prisma.js';
import { ValidationFailed } from '../../infrastructure/zod.pipe.js';
import { AllocationLedger } from '../fulfillment/ledger.js';
import type { Transaction } from '../orders/transaction.js';
import { AuditLog } from '../platform/audit-log.service.js';
import { baseCurrencyOf, resolveRate, suggestedRates } from './currency.js';
import { conflict } from './errors.js';
import { toExpense, totalOf } from './expense-view.js';

const LISTED = 500;

/** Despesas de uma lista (rateadas entre os pedidos) ou gerais (PRODUCT §6.10). */
@Injectable()
export class ExpensesService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly prisma: TenantPrisma,
    private readonly tenant: TenantContext,
    private readonly audit: AuditLog,
    private readonly ledger: AllocationLedger,
  ) {}

  /** As despesas gerais, de um mês ou de sempre. */
  async list({ month }: ExpenseQuery): Promise<ExpenseListDto> {
    const range = month ? monthRange(month) : undefined;
    const rows = await this.prisma.expense.findMany({
      where: { purchaseCycleId: null, ...(range ? { incurredOn: range } : {}) },
      orderBy: [{ incurredOn: 'desc' }, { createdAt: 'desc' }],
      take: LISTED,
    });
    const base = await baseCurrencyOf(this.prisma);
    const items = rows.map((row) => toExpense(row, base));
    return {
      items,
      totalMinor: String(totalOf(items)),
      suggestedRates: await suggestedRates(this.prisma),
    };
  }

  async create(input: ExpenseData, idempotencyKey: string): Promise<{ id: string }> {
    const { organizationId, userId } = this.tenant.require();
    return this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      const repeated = await tx.expense.findFirst({ where: { idempotencyKey } });
      if (repeated) {
        if (repeated.amountMinor !== BigInt(input.amount.amountMinor)) {
          throw conflict('IDEMPOTENCY_CONFLICT');
        }
        return { id: repeated.id };
      }
      if (input.cycleId) await this.assertOpen(tx, input.cycleId);
      const { currency, amountMinor } = input.amount;
      const exchangeRate = resolveRate(currency, await baseCurrencyOf(tx), input.exchangeRate);
      const expense = await tx.expense.create({
        data: {
          organizationId,
          purchaseCycleId: input.cycleId,
          description: input.description,
          amountMinor: BigInt(amountMinor),
          currency,
          exchangeRate,
          incurredOn: new Date(`${input.incurredOn}T00:00:00Z`),
          recordedById: userId,
          idempotencyKey,
        },
      });
      await this.log(tx, 'expense.recorded', expense.id, {
        description: input.description,
        amountMinor,
        currency,
        exchangeRate,
      });
      return { id: expense.id };
    });
  }

  async remove(id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      const expense = await tx.expense.findUnique({ where: { id } });
      if (!expense) throw new NotFoundException();
      if (expense.purchaseCycleId) await this.assertOpen(tx, expense.purchaseCycleId);
      await tx.expense.delete({ where: { id } });
      await this.log(tx, 'expense.deleted', id, {
        description: expense.description,
        amountMinor: String(expense.amountMinor),
        currency: expense.currency,
      });
    });
  }

  async rates(): Promise<CurrencyRatesDto> {
    const configured = await this.prisma.currencyRate.findMany();
    return {
      configured: Object.fromEntries(
        configured.map((rate) => [rate.currency, rate.rateToBase.toFixed()]),
      ),
      suggested: await suggestedRates(this.prisma),
    };
  }

  async setRate({ currency, rate }: CurrencyRateInput): Promise<CurrencyRatesDto> {
    const { organizationId } = this.tenant.require();
    await this.prisma.$transaction(async (tx) => {
      await this.ledger.lock(tx);
      if (currency === (await baseCurrencyOf(tx))) {
        throw new ValidationFailed([
          { path: 'currency', message: 'A moeda em que você vende não precisa de taxa.' },
        ]);
      }
      await tx.currencyRate.deleteMany({ where: { currency } });
      if (rate) {
        await tx.currencyRate.create({ data: { organizationId, currency, rateToBase: rate } });
      }
    });
    return this.rates();
  }

  private async assertOpen(tx: Transaction, cycleId: string) {
    const cycle = await tx.purchaseCycle.findUnique({ where: { id: cycleId } });
    if (!cycle) throw new NotFoundException();
    if (cycle.status !== 'open') throw conflict('CYCLE_CLOSED');
  }

  private log(tx: Transaction, action: string, entityId: string, data: Record<string, string>) {
    const { organizationId, userId } = this.tenant.require();
    return this.audit.record(tx, {
      organizationId,
      actorUserId: userId,
      action,
      entityType: 'expense',
      entityId,
      data,
    });
  }
}

function monthRange(month: string): { gte: Date; lt: Date } {
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { gte: start, lt: end };
}
