import { z } from 'zod';
import { optionalText, requiredName } from './fields.js';
import { MAX_ITEM_QUANTITY, paymentMethodSchema } from './orders.js';

/** Toda chave começa assim: quem a vê num arquivo ou num log sabe o que é. */
export const API_KEY_PREFIX = 'ordely_';
export const MAX_API_KEYS = 10;
export const MAX_EXTERNAL_ITEMS = 100;
/** Requisições por minuto de cada chave. */
export const EXTERNAL_REQUESTS_PER_MINUTE = 60;

export const apiKeyInputSchema = z.object({ name: requiredName(60) });
export type ApiKeyInput = z.infer<typeof apiKeyInputSchema>;

export const apiKeySchema = z.object({
  id: z.uuid(),
  name: z.string(),
  /** O começo da chave, para reconhecê-la na lista; a chave inteira nunca é guardada. */
  prefix: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
  createdByName: z.string().nullable(),
});
export type ApiKeyDto = z.infer<typeof apiKeySchema>;
export const apiKeyListSchema = z.array(apiKeySchema);

/** A chave inteira só aparece aqui, na criação. */
export const createdApiKeySchema = apiKeySchema.extend({ key: z.string() });
export type CreatedApiKeyDto = z.infer<typeof createdApiKeySchema>;

const amount = z.string().regex(/^\d{1,12}$/, 'Informe um valor inteiro, em centavos.');
const email = z
  .union([z.literal(''), z.email('Informe um e-mail válido.').max(254)])
  .nullable()
  .transform((value) => value || null)
  .optional();

/** O pedido como o site do vendedor o envia. Valores em centavos, na moeda da loja. */
export const externalOrderSchema = z.object({
  /** O identificador do pedido no site. Reenviar o mesmo não cria outro pedido. */
  reference: z.string().trim().min(1, 'Informe o identificador do pedido no site.').max(100),
  /** De onde vem: "shopify", "woocommerce", "site"... Entra na identidade do pedido. */
  source: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]{1,40}$/, 'Use de 1 a 40 letras minúsculas, números ou hífens.')
    .optional(),
  customer: z.object({
    name: requiredName(120),
    phone: optionalText(30),
    email,
    address: optionalText(300),
  }),
  items: z
    .array(
      z.object({
        /** O SKU que a Ordely mostra em cada produto, como "P13". */
        sku: z.string().trim().min(1, 'Informe o SKU.').max(60),
        /** Só para o vendedor reconhecer o item quando o SKU não for achado. */
        name: z.string().trim().max(160).optional(),
        quantity: z
          .number()
          .int('Use uma quantidade inteira.')
          .min(1, 'Informe uma quantidade maior que zero.')
          .max(MAX_ITEM_QUANTITY),
        unitPriceMinor: amount,
      }),
    )
    .min(1, 'Envie pelo menos um item.')
    .max(MAX_EXTERNAL_ITEMS),
  discountMinor: amount.optional(),
  expectedDate: z.iso.date('Informe uma data válida.').optional(),
  notes: optionalText(1000),
  /** O pagamento que o site já recebeu. A Ordely o mostra ao vendedor; não o registra sozinha. */
  paid: z
    .object({
      amountMinor: amount.refine(
        (value) => /[1-9]/.test(value),
        'Informe um valor maior que zero.',
      ),
      method: paymentMethodSchema.default('other'),
      paidAt: z.iso.datetime().optional(),
    })
    .optional(),
});
export type ExternalOrderInput = z.input<typeof externalOrderSchema>;
export type ExternalOrderData = z.output<typeof externalOrderSchema>;

export const externalOrderResultSchema = z.object({
  id: z.uuid(),
  number: z.number().int(),
  status: z.literal('draft'),
  /** Verdadeiro quando o pedido já tinha sido recebido: nada foi criado de novo. */
  repeated: z.boolean(),
  matchedItems: z.number().int(),
  unmatchedItems: z.array(
    z.object({
      sku: z.string(),
      quantity: z.number().int(),
      reason: z.enum(['unknown', 'inactive']),
    }),
  ),
});
export type ExternalOrderResultDto = z.infer<typeof externalOrderResultSchema>;
