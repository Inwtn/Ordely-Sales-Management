import { Global, Module } from '@nestjs/common';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { AuditLog } from './audit-log.service.js';
import { HealthController } from './health.controller.js';

@Global()
@Module({
  controllers: [HealthController, AdminController],
  providers: [AuditLog, AdminService],
  exports: [AuditLog],
})
export class PlatformModule {}
