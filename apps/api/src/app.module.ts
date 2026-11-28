import { Module } from '@nestjs/common';
import { APP_FILTER, APP_PIPE } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { ZodValidationPipe } from 'nestjs-zod';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { ProblemDetailsFilter } from './infrastructure/problem-details.filter.js';
import { PlatformModule } from './modules/platform/platform.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env['NODE_ENV'] === 'test' ? 'silent' : 'info',
        redact: ['req.headers.authorization', 'req.headers.cookie'],
      },
    }),
    InfrastructureModule,
    PlatformModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: ZodValidationPipe },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule {}
