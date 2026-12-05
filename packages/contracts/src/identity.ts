import { ROLES, SKU_PREFIX_PATTERN } from '@ordely/domain';
import { z } from 'zod';
import { subscriptionSummarySchema } from './subscription.js';
import { optionalText } from './fields.js';
import { currencySchema } from './money.js';
import { paymentMethodSchema } from './orders.js';

export const roleSchema = z.enum(ROLES);
export type RoleDto = z.infer<typeof roleSchema>;

const nameSchema = z
  .string()
  .trim()
  .min(1, 'Informe um nome.')
  .max(80, 'Use no máximo 80 caracteres.');

export const organizationInputSchema = z.object({
  name: nameSchema,
  baseCurrency: currencySchema,
  skuPrefix: z
    .string()
    .trim()
    .regex(SKU_PREFIX_PATTERN, 'Use de 1 a 6 letras ou números.')
    .optional(),
});
export type OrganizationInput = z.infer<typeof organizationInputSchema>;

const contactEmail = z
  .union([z.literal(''), z.email('Informe um e-mail válido.').max(254)])
  .nullable()
  .transform((value) => value || null);

/** Dados da loja: o que não vem não muda; texto vazio apaga. */
export const organizationUpdateSchema = organizationInputSchema.partial().extend({
  contactPhone: optionalText(30),
  contactEmail: contactEmail.optional(),
  address: optionalText(200),
  paymentMethods: z
    .array(paymentMethodSchema)
    .min(1, 'Aceite ao menos uma forma de pagamento.')
    .transform((methods) => [...new Set(methods)])
    .optional(),
  defaultLeadDays: z
    .number()
    .int('Use um número inteiro de dias.')
    .min(0, 'Use um número de dias igual ou maior que zero.')
    .max(365, 'Use no máximo 365 dias.')
    .nullable()
    .optional(),
  messageGreeting: optionalText(200),
  messageFooter: optionalText(500),
});
export type OrganizationUpdate = z.input<typeof organizationUpdateSchema>;
export type OrganizationChanges = z.output<typeof organizationUpdateSchema>;

export const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const LOGO_MAX_BYTES = 256 * 1024;

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  baseCurrency: currencySchema,
  skuPrefix: z.string(),
  contactPhone: z.string().nullable(),
  contactEmail: z.string().nullable(),
  address: z.string().nullable(),
  paymentMethods: z.array(paymentMethodSchema),
  defaultLeadDays: z.number().int().nullable(),
  messageGreeting: z.string().nullable(),
  messageFooter: z.string().nullable(),
  /** Muda a cada troca de logo; nulo sem logo. */
  logoVersion: z.string().nullable(),
});
export type OrganizationDto = z.infer<typeof organizationSchema>;

export const switchOrganizationSchema = z.object({ organizationId: z.uuid() });
export type SwitchOrganizationInput = z.infer<typeof switchOrganizationSchema>;

export const meSchema = z.object({
  user: z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.string(),
    /** Entrar com senha pede também o código do aplicativo autenticador. */
    twoFactorEnabled: z.boolean(),
  }),
  organizations: z.array(
    organizationSchema.extend({ role: roleSchema, subscription: subscriptionSummarySchema }),
  ),
  activeOrganizationId: z.uuid().nullable(),
  /** Quem cuida da plataforma, e não de uma loja: vê a administração das assinaturas. */
  platformAdmin: z.boolean(),
});
export type MeDto = z.infer<typeof meSchema>;

export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  active: z.boolean(),
});
export const memberListSchema = z.array(memberSchema);
export type MemberDto = z.infer<typeof memberSchema>;

/** Muda o perfil ou o acesso, um de cada vez. */
export const memberUpdateSchema = z.union([
  z.strictObject({ role: roleSchema }),
  z.strictObject({ active: z.boolean() }),
]);
export type MemberUpdateInput = z.infer<typeof memberUpdateSchema>;

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Informe um e-mail válido.').max(254));

export const invitationInputSchema = z.object({ email: emailSchema, role: roleSchema });
export type InvitationInput = z.infer<typeof invitationInputSchema>;

export const invitationSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  role: roleSchema,
  expiresAt: z.iso.datetime(),
});
export const invitationListSchema = z.array(invitationSchema);
export type InvitationDto = z.infer<typeof invitationSchema>;

/** Resposta de um convite novo: o link só aparece aqui, porque dele só fica o hash. */
export const createdInvitationSchema = invitationSchema.extend({
  link: z.url(),
  /** `store`: pelo Gmail da loja; `default`: pelo da Ordely; `none`: não saiu. */
  sentBy: z.enum(['store', 'default', 'none']),
});
export type CreatedInvitationDto = z.infer<typeof createdInvitationSchema>;

export const emailSenderInputSchema = z.object({
  address: emailSchema,
  appPassword: z
    .string()
    // O Google mostra a senha em blocos de quatro.
    .transform((value) => value.replace(/\s/g, '').toLowerCase())
    .pipe(z.string().regex(/^[a-z]{16}$/, 'A senha de app tem 16 letras.')),
});
export type EmailSenderInput = z.infer<typeof emailSenderInputSchema>;

export const emailSenderSchema = z.object({ address: z.string().nullable() });
export type EmailSenderDto = z.infer<typeof emailSenderSchema>;

export const invitationTokenSchema = z.object({ token: z.string().min(20).max(200) });
export type InvitationTokenInput = z.infer<typeof invitationTokenSchema>;

export const invitationPreviewSchema = z.object({
  organizationName: z.string(),
  email: z.string(),
  role: roleSchema,
});
export type InvitationPreviewDto = z.infer<typeof invitationPreviewSchema>;

export const PASSWORD_MIN_LENGTH = 10;

/** Formas de entrada disponíveis neste ambiente. */
export const authOptionsSchema = z.object({ google: z.boolean() });
export type AuthOptionsDto = z.infer<typeof authOptionsSchema>;
