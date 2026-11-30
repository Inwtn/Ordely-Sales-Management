import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  type DashboardQuery,
  type FinanceQuery,
  dashboardQuerySchema,
  financeQuerySchema,
} from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { Requires } from '../identity/access.js';
import { DashboardService } from './dashboard.service.js';
import { FinanceService } from './finance.service.js';
import { InsightsService } from './insights.service.js';
import { RecordsService } from './records.service.js';
import { ResultsService } from './results.service.js';

@Controller()
export class ResultsController {
  constructor(
    private readonly results: ResultsService,
    private readonly dashboard: DashboardService,
    private readonly finance: FinanceService,
    private readonly insights: InsightsService,
    private readonly records: RecordsService,
  ) {}

  @Get('customers/:customerId/activity')
  @Requires('sales.read')
  customer(@Param('customerId', resourceId) id: string) {
    return this.records.customer(id);
  }

  @Get('products/:productId/activity')
  @Requires('sales.read')
  product(@Param('productId', resourceId) id: string) {
    return this.records.product(id);
  }

  @Get('dashboard')
  @Requires('sales.read')
  overview(@Query(new ZodPipe(dashboardQuerySchema)) query: DashboardQuery) {
    return this.dashboard.read(query);
  }

  @Get('dashboard/insights')
  @Requires('finance.read')
  analysis(@Query(new ZodPipe(dashboardQuerySchema)) query: DashboardQuery) {
    return this.insights.read(query);
  }

  @Get('finance')
  @Requires('finance.read')
  money(@Query(new ZodPipe(financeQuerySchema)) query: FinanceQuery) {
    return this.finance.read(query);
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
