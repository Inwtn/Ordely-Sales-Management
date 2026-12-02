import { Controller, Get } from '@nestjs/common';
import { Requires } from '../identity/access.js';
import { PlansService } from './plans.service.js';

@Controller('subscription')
// Todo perfil vê o plano da loja: é o que explica por que algo não está liberado.
@Requires('sales.read', 'purchasing', 'store.manage')
export class SubscriptionController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  get() {
    return this.plans.subscription();
  }
}
