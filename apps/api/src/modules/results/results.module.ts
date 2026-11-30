import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { FinanceService } from './finance.service.js';
import { InsightsService } from './insights.service.js';
import { ReceivablesService } from './receivables.service.js';
import { RecordsService } from './records.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsService } from './results.service.js';

@Module({
  controllers: [ResultsController],
  providers: [
    ResultsService,
    DashboardService,
    FinanceService,
    InsightsService,
    ReceivablesService,
    RecordsService,
  ],
})
export class ResultsModule {}
