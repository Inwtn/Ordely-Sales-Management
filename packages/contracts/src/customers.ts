import { z } from 'zod';
import { productPreviewSchema } from './catalog.js';
import { optionalText, pageQueryShape, pageSchema, requiredName } from './fields.js';

const email = z
  .union([z.literal(''), z.email('Informe um e-mail válido.').max(254)])
  .nullable()
  .transform((value) => value || null)
  .optional();

export const customerInputSchema = z.object({
  name: requiredName(120),
  phone: optionalText(30),
  whatsapp: optionalText(30),
  email,
  address: optionalText(300),
  notes: optionalText(1000),
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const customerUpdateSchema = customerInputSchema
  .partial()
  .extend({ archived: z.boolean().optional() });
export type CustomerUpdate = z.infer<typeof customerUpdateSchema>;

export const customerSchema = z.object({
  id: z.uuid(),
  /** Número na loja, para o endereço da ficha. */
  number: z.number().int(),
  name: z.string(),
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  archived: z.boolean(),
  /** Dados pessoais apagados a pedido do titular (LGPD): fica só o número, sem contato. */
  anonymized: z.boolean(),
});
export type CustomerDto = z.infer<typeof customerSchema>;

/** Na lista: o que a pessoa deve, o que já comprou e os produtos que mais leva. */
export const customerRowSchema = customerSchema.extend({
  orders: z.number().int(),
  lastOrderOn: z.iso.date().nullable(),
  purchasedMinor: z.string(),
  balanceMinor: z.string(),
  products: z.array(productPreviewSchema),
});
export type CustomerRowDto = z.infer<typeof customerRowSchema>;
export const customerPageSchema = pageSchema(customerRowSchema);

export const customerQuerySchema = z.object({
  ...pageQueryShape,
  /** `owing`: clientes ativos com saldo. */
  status: z.enum(['active', 'owing', 'archived']).default('active'),
  /** `recent`: quem comprou há menos tempo primeiro, para escolher o cliente de um pedido. */
  sort: z.enum(['name', 'recent']).default('name'),
  /** Clientes que já usam este telefone, para o aviso de duplicidade. */
  phone: z.string().trim().max(30).optional(),
});
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
