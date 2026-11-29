import type { OrganizationDto } from '@ordely/contracts';
import type { ReactNode } from 'react';

export const logoUrl = (version: string) => `/api/v1/organizations/current/logo?v=${version}`;

/**
 * Logo enviada pela loja ativa. A imagem vem de uma rota com sessão, por isso não passa pelo
 * otimizador de imagens.
 */
export function StoreLogo({
  organization,
  fallback = null,
  className = 'h-9 w-9',
}: {
  organization: Pick<OrganizationDto, 'logoVersion'>;
  fallback?: ReactNode;
  className?: string;
}) {
  if (!organization.logoVersion) return fallback;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={logoUrl(organization.logoVersion)}
      alt=""
      className={`rounded-sm bg-white object-contain ${className}`}
    />
  );
}
