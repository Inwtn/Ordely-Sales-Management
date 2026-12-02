import { Global, Module } from '@nestjs/common';
import { SubscriptionController } from './plans.controller.js';
import { PlansService } from './plans.service.js';

@Global()
@Module({
  controllers: [SubscriptionController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
