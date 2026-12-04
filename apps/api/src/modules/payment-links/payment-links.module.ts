import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import {
  OrderPaymentLinkController,
  PaymentProvidersController,
  PaymentWebhooksController,
  PublicPaymentLinkController,
} from './controllers.js';
import { PaymentLinksService } from './links.service.js';
import { PaymentProvidersService } from './providers.service.js';
import { PublicPaymentsService } from './public.service.js';

/** Link de pagamento com Mercado Pago e InfinitePay (ROADMAP E11). */
@Module({
  imports: [IdentityModule],
  controllers: [
    PaymentProvidersController,
    OrderPaymentLinkController,
    PublicPaymentLinkController,
    PaymentWebhooksController,
  ],
  providers: [PaymentProvidersService, PaymentLinksService, PublicPaymentsService],
})
export class PaymentLinksModule {}
