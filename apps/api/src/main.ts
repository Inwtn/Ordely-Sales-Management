import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';
import { loadEnv } from './infrastructure/env.js';
import { initErrorReporting } from './infrastructure/error-reporting.js';

async function bootstrap(): Promise<void> {
  const env = loadEnv();
  initErrorReporting(env);
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    bodyParser: false,
  });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await app.listen(env.PORT ?? env.API_PORT);
}

void bootstrap();
