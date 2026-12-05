import { FEATURES, PLAN_IDS, SUBSCRIPTION_STATUSES } from '@ordely/domain';
import { z } from 'zod';

export const planIdSchema = z.enum(PLAN_IDS);
export const subscriptionStatusSchema = z.enum(SUBSCRIPTION_STATUSES);
export const featureSchema = z.enum(FEATURES);
export const accessModeSchema = z.enum(['full', 'read_only']);

/** O mínimo que a interface precisa em toda tela: o que o plano libera e se a loja só lê. */
export const subscriptionSummarySchema = z.object({
  plan: planIdSchema,
  status: subscriptionStatusSchema,
  mode: accessModeSchema,
  features: z.array(featureSchema),
});
export type SubscriptionSummaryDto = z.infer<typeof subscriptionSummarySchema>;

const when = z.iso.datetime().nullable();

/** A assinatura da loja, com os limites e o quanto já foi usado. */
export const subscriptionSchema = subscriptionSummarySchema.extend({
  planName: z.string(),
  /** Em centavos de real, por mês. Nulo no piloto: não se paga. */
  priceMonthlyMinor: z.string().nullable(),
  trialEndsAt: when,
  periodEndsAt: when,
  pastDueSince: when,
  /** Quando a loja passa a somente leitura, se isso ainda vai acontecer. */
  readOnlyFrom: when,
  /** `null` é sem limite. */
  limits: z.object({
    people: z.number().int().nullable(),
    ordersPerMonth: z.number().int().nullable(),
  }),
  usage: z.object({
    people: z.number().int(),
    pendingInvitations: z.number().int(),
    ordersThisMonth: z.number().int(),
  }),
  ordersLimit: z.object({
    level: z.enum(['ok', 'warning', 'over', 'blocked']),
    percent: z.number().int().nullable(),
    blockedFrom: when,
  }),
  /** Falso até existir um provedor de cobrança: não há como assinar nem trocar de plano. */
  billingActive: z.boolean(),
});
export type SubscriptionDto = z.infer<typeof subscriptionSchema>;

/** Uma loja na administração da plataforma: só a assinatura, nunca os dados comerciais. */
export const adminSubscriptionSchema = z.object({
  organizationId: z.uuid(),
  name: z.string(),
  ownerName: z.string().nullable(),
  ownerEmail: z.string().nullable(),
  plan: planIdSchema,
  status: subscriptionStatusSchema,
  mode: accessModeSchema,
  trialEndsAt: when,
  periodEndsAt: when,
  pastDueSince: when,
  people: z.number().int(),
  createdAt: z.iso.datetime(),
});
export type AdminSubscriptionDto = z.infer<typeof adminSubscriptionSchema>;
export const adminSubscriptionListSchema = z.array(adminSubscriptionSchema);

export const adminSubscriptionUpdateSchema = z
  .object({
    plan: planIdSchema.optional(),
    status: subscriptionStatusSchema.optional(),
    trialEndsAt: z.iso.datetime().nullable().optional(),
    periodEndsAt: z.iso.datetime().nullable().optional(),
    pastDueSince: z.iso.datetime().nullable().optional(),
  })
  .refine((input) => Object.keys(input).length > 0, 'Informe o que mudar.');
export type AdminSubscriptionUpdate = z.infer<typeof adminSubscriptionUpdateSchema>;
