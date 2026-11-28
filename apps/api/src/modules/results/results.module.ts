import { Module } from '@nestjs/common';
import { DashboardService } from './dashboard.service.js';
import { ResultsController } from './results.controller.js';
import { ResultsService } from './results.service.js';

@Module({ controllers: [ResultsController], providers: [ResultsService, DashboardService] })
export class ResultsModule {}
