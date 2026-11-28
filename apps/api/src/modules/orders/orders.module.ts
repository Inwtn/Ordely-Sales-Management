import { Module } from '@nestjs/common';
import { OrdersController } from './orders.controller.js';
import { OrdersService } from './orders.service.js';
import { PaymentsService } from './payments.service.js';
import { OrdersReader } from './reader.js';

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, PaymentsService, OrdersReader],
})
export class OrdersModule {}
