import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { LoggerModule } from 'nestjs-pino';
import { InfrastructureModule } from './infrastructure/infrastructure.module.js';
import { ProblemDetailsFilter } from './infrastructure/problem-details.filter.js';
import { redactRequestUrl } from './infrastructure/redact.js';
import { IdentityModule } from './modules/identity/identity.module.js';
import { PlatformModule } from './modules/platform/platform.module.js';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        level: process.env['NODE_ENV'] === 'test' ? 'silent' : 'info',
        redact: ['req.headers.authorization', 'req.headers.cookie', 'res.headers["set-cookie"]'],
        serializers: {
          req: (request: { url: string }) => ({ ...request, url: redactRequestUrl(request.url) }),
        },
      },
    }),
    InfrastructureModule,
    PlatformModule,
    IdentityModule,
  ],
  providers: [{ provide: APP_FILTER, useClass: ProblemDetailsFilter }],
})
export class AppModule {}
