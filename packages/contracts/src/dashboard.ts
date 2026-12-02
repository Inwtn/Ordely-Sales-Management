import { z } from 'zod';

const amount = z.string().regex(/^\d{1,19}$/);
const signed = z.string().regex(/^-?\d{1,19}$/);

export const dashboardQuerySchema = z.object({
  /** Mês no formato 2026-12; sem ele, o mês atual. */
  month: z
    .string()
    .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
    .optional(),
});
export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

const attentionOrder = z.object({
  orderId: z.uuid(),
  number: z.number().int(),
  customerName: z.string(),
  expectedDate: z.iso.date().nullable(),
  balanceMinor: amount,
});
export type AttentionOrderDto = z.infer<typeof attentionOrder>;
const attentionGroup = z.object({ total: z.number().int(), orders: z.array(attentionOrder) });

/** Cada número vem nulo para quem não tem a permissão de vê-lo. */
const periodFigures = z.object({
  salesMinor: amount.nullable(),
  /** Pagamentos menos estornos; negativo quando se devolveu mais do que se recebeu. */
  receivedMinor: signed.nullable(),
  realizedProfitMinor: signed.nullable(),
});

/** Um quarto do mês, para o gráfico de vendido e recebido. */
const weekFigures = z.object({
  fromDay: z.number().int(),
  toDay: z.number().int(),
  salesMinor: amount,
  receivedMinor: signed,
});
export type WeekFiguresDto = z.infer<typeof weekFigures>;

export const dashboardSchema = z.object({
  month: z.string(),
  /** Zero antes do primeiro pedido, para a tela explicar por onde começar. */
  orders: z.number().int(),
  attention: z.object({
    late: attentionGroup,
    ready: attentionGroup,
    unpaid: attentionGroup,
    /** Rascunhos à espera de confirmação, entre eles os que chegaram do site. */
    drafts: attentionGroup,
    unavailable: z.array(
      z.object({
        cycleId: z.uuid(),
        cycleName: z.string(),
        productId: z.uuid(),
        productName: z.string(),
        waiting: z.number().int(),
      }),
    ),
  }),
  period: periodFigures,
  previous: periodFigures,
  /** Nulo sem ver o financeiro; as semanas e quem deve vêm vazios. */
  receivableMinor: amount.nullable(),
  /** Pedidos confirmados no mês consultado. */
  periodOrders: z.number().int(),
  weeks: z.array(weekFigures),
  /** Quem mais deve, do maior saldo para o menor. */
  debtors: z.array(
    z.object({
      customerId: z.uuid(),
      customerName: z.string(),
      balanceMinor: amount,
      orders: z.number().int(),
      /** Confirmação do pedido mais antigo em aberto. */
      since: z.iso.date(),
    }),
  ),
  ordersWithBalance: z.number().int(),
  /** Unidades de pedidos confirmados ainda sem unidade alocada. */
  unitsToBuy: z.number().int(),
  ordersWithoutCycle: z.number().int(),
  ordersReady: z.number().int(),
});
export type DashboardDto = z.infer<typeof dashboardSchema>;

const ranked = { salesMinor: amount };

/** A análise do painel (PRODUCT §8): só para quem vê o financeiro. */
export const insightsSchema = z.object({
  month: z.string(),
  /** Os seis meses que terminam no consultado, do mais antigo ao mais novo. */
  trend: z.array(
    z.object({
      month: z.string(),
      salesMinor: amount,
      receivedMinor: signed,
      /** Nulo sem ver lucro. */
      realizedProfitMinor: signed.nullable(),
      orders: z.number().int(),
    }),
  ),
  topProducts: z.array(
    z.object({ productId: z.uuid(), name: z.string(), units: z.number().int(), ...ranked }),
  ),
  /** As maiores categorias; o resto vai em "Outras", com `name` nulo para "Sem categoria". */
  categories: z.array(z.object({ name: z.string().nullable(), others: z.boolean(), ...ranked })),
  topCustomers: z.array(
    z.object({ customerId: z.uuid(), name: z.string(), orders: z.number().int(), ...ranked }),
  ),
  /** Saldo a receber por idade do pedido. */
  aging: z.array(
    z.object({
      range: z.enum(['week', 'month', 'older']),
      orders: z.number().int(),
      balanceMinor: amount,
    }),
  ),
});
export type InsightsDto = z.infer<typeof insightsSchema>;
