import { SKU_PREFIX_PATTERN } from '@ordely/domain';
import { z } from 'zod';
import { currencySchema } from './money.js';

export const roleSchema = z.enum(['owner', 'member']);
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

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  baseCurrency: currencySchema,
  skuPrefix: z.string(),
});
export type OrganizationDto = z.infer<typeof organizationSchema>;

export const switchOrganizationSchema = z.object({ organizationId: z.uuid() });
export type SwitchOrganizationInput = z.infer<typeof switchOrganizationSchema>;

export const meSchema = z.object({
  user: z.object({ id: z.uuid(), name: z.string(), email: z.string() }),
  organizations: z.array(organizationSchema.extend({ role: roleSchema })),
  activeOrganizationId: z.uuid().nullable(),
});
export type MeDto = z.infer<typeof meSchema>;

export const memberSchema = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
});
export const memberListSchema = z.array(memberSchema);
export type MemberDto = z.infer<typeof memberSchema>;

export const memberRoleSchema = z.object({ role: roleSchema });
export type MemberRoleInput = z.infer<typeof memberRoleSchema>;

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
