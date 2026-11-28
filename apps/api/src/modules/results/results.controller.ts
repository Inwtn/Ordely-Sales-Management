import { Controller, Get, Param } from '@nestjs/common';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ResultsService } from './results.service.js';

@Controller()
export class ResultsController {
  constructor(private readonly results: ResultsService) {}

  @Get('orders/:orderId/result')
  order(@Param('orderId', resourceId) id: string) {
    return this.results.order(id);
  }

  @Get('purchase-cycles/:cycleId/result')
  cycle(@Param('cycleId', resourceId) id: string) {
    return this.results.cycle(id);
  }
}
