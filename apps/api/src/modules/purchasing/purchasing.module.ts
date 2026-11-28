import { Module } from '@nestjs/common';
import { FulfillmentModule } from '../fulfillment/fulfillment.module.js';
import { CyclesService } from './cycles.service.js';
import { ExpensesService } from './expenses.service.js';
import { LeftoversService } from './leftovers.service.js';
import {
  CurrencyRatesController,
  CyclesController,
  ExpensesController,
  LeftoversController,
  PurchasesController,
} from './purchasing.controllers.js';
import { PurchasesService } from './purchases.service.js';

@Module({
  imports: [FulfillmentModule],
  controllers: [
    CyclesController,
    PurchasesController,
    LeftoversController,
    ExpensesController,
    CurrencyRatesController,
  ],
  providers: [CyclesService, PurchasesService, LeftoversService, ExpensesService],
})
export class PurchasingModule {}
