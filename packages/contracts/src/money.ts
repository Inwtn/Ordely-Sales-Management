import { SUPPORTED_CURRENCIES } from '@ordely/domain';
import { z } from 'zod';

export const currencySchema = z.enum(SUPPORTED_CURRENCIES as [string, ...string[]]);

/** Dinheiro trafega como string para não perder precisão de bigint em JSON. */
export const moneySchema = z.object({
  amountMinor: z.string().regex(/^-?\d{1,18}$/),
  currency: currencySchema,
});

export type MoneyDto = z.infer<typeof moneySchema>;
