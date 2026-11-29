import type { OrganizationDto } from '@ordely/contracts';
import type { Prisma } from '../../generated/prisma/client.js';

/** O que a organização mostra de si. Da logo, só quando mudou: os bytes têm rota própria. */
export const organizationSelect = {
  id: true,
  name: true,
  baseCurrency: true,
  skuPrefix: true,
  contactPhone: true,
  contactEmail: true,
  address: true,
  paymentMethods: true,
  defaultLeadDays: true,
  messageGreeting: true,
  messageFooter: true,
  logo: { select: { updatedAt: true } },
} satisfies Prisma.OrganizationSelect;

type Row = Prisma.OrganizationGetPayload<{ select: typeof organizationSelect }>;

export const toOrganizationDto = ({ logo, ...organization }: Row): OrganizationDto => ({
  ...organization,
  // As moedas gravadas passaram pela validação de entrada.
  baseCurrency: organization.baseCurrency as OrganizationDto['baseCurrency'],
  logoVersion: logo ? String(logo.updatedAt.getTime()) : null,
});
