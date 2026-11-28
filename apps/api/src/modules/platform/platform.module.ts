import { Global, Module } from '@nestjs/common';
import { AuditLog } from './audit-log.service.js';
import { HealthController } from './health.controller.js';

@Global()
@Module({ controllers: [HealthController], providers: [AuditLog], exports: [AuditLog] })
export class PlatformModule {}
