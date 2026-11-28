import { Module } from '@nestjs/common';
import { FulfillmentModule } from '../fulfillment/fulfillment.module.js';
import { CyclesService } from './cycles.service.js';
import { LeftoversService } from './leftovers.service.js';
import {
  CyclesController,
  LeftoversController,
  PurchasesController,
} from './purchasing.controllers.js';
import { PurchasesService } from './purchases.service.js';

@Module({
  imports: [FulfillmentModule],
  controllers: [CyclesController, PurchasesController, LeftoversController],
  providers: [CyclesService, PurchasesService, LeftoversService],
})
export class PurchasingModule {}
