import { z } from 'zod';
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
  name: z.string(),
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  email: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  archived: z.boolean(),
});
export type CustomerDto = z.infer<typeof customerSchema>;
export const customerPageSchema = pageSchema(customerSchema);

export const customerQuerySchema = z.object({
  ...pageQueryShape,
  status: z.enum(['active', 'archived']).default('active'),
  /** Clientes que já usam este telefone, para o aviso de duplicidade. */
  phone: z.string().trim().max(30).optional(),
});
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
