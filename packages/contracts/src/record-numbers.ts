import { z } from 'zod';

/** As fichas que têm número na loja e endereço próprio (/pedidos/41, /clientes/7). */
export const RECORD_KINDS = ['order', 'customer', 'product', 'cycle'] as const;
export const recordKindSchema = z.enum(RECORD_KINDS);
export type RecordKind = z.infer<typeof recordKindSchema>;

/** O número da ficha no endereço, convertido no id que a API usa. */
export const recordLookupSchema = z.object({ id: z.uuid() });
export type RecordLookupDto = z.infer<typeof recordLookupSchema>;
