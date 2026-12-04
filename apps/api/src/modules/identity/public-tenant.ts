import { Injectable } from '@nestjs/common';
import { type PaymentProvider, can } from '@ordely/domain';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { TenantContext } from '../../infrastructure/tenant-context.js';
import { loadAccess } from './subscription-access.js';

/**
 * Resolve a loja das rotas sem sessão do link de pagamento, como o guarda da chave de API faz
 * para o site: a organização vem do que o servidor guardou (o hash do token, o checkout, o
 * `state` assinado), nunca do que o chamador diz. Depois disso, tudo roda com o escopo dela.
 */
@Injectable()
export class PublicTenant {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenant: TenantContext,
  ) {}

  /** A loja do link, ativada como a pessoa que o criou. `null` se o token não existe. */
  async forLink(tokenHash: string): Promise<{ linkId: string } | null> {
    const link = await this.prisma.paymentLink.findUnique({
      where: { tokenHash },
      select: { id: true, organizationId: true, createdById: true },
    });
    if (!link) return null;
    await this.enter(link.organizationId, link.createdById);
    return { linkId: link.id };
  }

  /** A loja de um checkout, se ele existe e é desse provedor. */
  async forCheckout(checkoutId: string, provider: PaymentProvider): Promise<boolean> {
    if (!/^[0-9a-f-]{36}$/i.test(checkoutId)) return false;
    const checkout = await this.prisma.paymentCheckout.findUnique({
      where: { id: checkoutId },
      select: { organizationId: true, provider: true, link: { select: { createdById: true } } },
    });
    if (!checkout || checkout.provider !== provider) return false;
    await this.enter(checkout.organizationId, checkout.link.createdById);
    return true;
  }

  /** A pessoa segue Proprietária da loja: só então a conta de recebimento é gravada. */
  async forOwner(organizationId: string, userId: string): Promise<boolean> {
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId } },
    });
    if (!membership || membership.deactivatedAt || !can(membership.role, 'organization.own')) {
      return false;
    }
    await this.enter(organizationId, userId);
    return true;
  }

  private async enter(organizationId: string, userId: string): Promise<void> {
    this.tenant.set({
      organizationId,
      userId,
      role: 'owner',
      access: await loadAccess(this.prisma, organizationId),
    });
  }
}
