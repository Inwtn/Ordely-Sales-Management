import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { ProblemDetailsFilter } from './infrastructure/problem-details.filter.js';
import { serializeRequest, serializeResponse } from './infrastructure/redact.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { IntegrationsModule } from './modules/integrations/integrations.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PlansModule } from './modules/plans/plans.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';
import { PurchasingModule } from './modules/purchasing/purchasing.module.js';
import { ResultsModule } from './modules/results/results.module.js';
import { PaymentLinksModule } from './modules/payment-links/payment-links.module.js';
import { RecordsModule } from './modules/records/records.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env['NODE_ENV'] === 'test' ? 'silent' : 'info',
        serializers: { req: serializeRequest, res: serializeResponse },
      },
    }),
    InfrastructureModule,
    PlatformModule,
    PlansModule,
    IdentityModule,
    IntegrationsModule,
    CustomersModule,
    CatalogModule,
    OrdersModule,
    PurchasingModule,
    ResultsModule,
    PaymentLinksModule,
    RecordsModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
})
export class AppModule {}
