import { Controller, Get, Param, Query } from '@nestjs/common';
import { type DashboardQuery, dashboardQuerySchema } from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { Requires } from '../identity/access.js';
import { DashboardService } from './dashboard.service.js';
import { ResultsService } from './results.service.js';

@Controller()
export class ResultsController {
  constructor(
    private readonly results: ResultsService,
    private readonly dashboard: DashboardService,
  ) {}

  @Get('dashboard')
  @Requires('sales.read')
  overview(@Query(new ZodPipe(dashboardQuerySchema)) query: DashboardQuery) {
    return this.dashboard.read(query);
  }

  @Get('orders/:orderId/result')
  @Requires('cost.read')
  order(@Param('orderId', resourceId) id: string) {
    return this.results.order(id);
  }

  @Get('purchase-cycles/:cycleId/result')
  @Requires('purchasing')
  cycle(@Param('cycleId', resourceId) id: string) {
    return this.results.cycle(id);
  }
}
