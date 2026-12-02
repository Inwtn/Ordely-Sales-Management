import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module.js';
import { PlatformModule } from '../platform/platform.module.js';
import { ApiKeyGuard } from '../identity/api-key.guard.js';
import { ApiKeysService } from './api-keys.service.js';
import { ApiKeysController, IntegrationsController } from './controllers.js';
import { ExternalOrdersService } from './external-orders.service.js';

@Module({
  imports: [OrdersModule, PlatformModule],
  controllers: [ApiKeysController, IntegrationsController],
  providers: [ApiKeysService, ExternalOrdersService, ApiKeyGuard],
})
export class IntegrationsModule {}
