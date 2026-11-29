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
    }),
  ),
  ordersWithBalance: z.number().int(),
  /** Unidades de pedidos confirmados ainda sem unidade alocada. */
  unitsToBuy: z.number().int(),
  ordersWithoutCycle: z.number().int(),
  ordersReady: z.number().int(),
});
export type DashboardDto = z.infer<typeof dashboardSchema>;
