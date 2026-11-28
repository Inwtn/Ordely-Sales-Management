import { z } from 'zod';

export const requiredName = (max: number) =>
  z.string().trim().min(1, 'Informe um nome.').max(max, `Use no máximo ${max} caracteres.`);

/** Texto opcional: ausente não altera; vazio ou `null` apaga. */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .nullable()
    .transform((value) => value || null)
    .optional();

export const PAGE_SIZE = 50;

export const pageQueryShape = {
  search: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(PAGE_SIZE),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
};

export const pageSchema = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), total: z.number().int() });
