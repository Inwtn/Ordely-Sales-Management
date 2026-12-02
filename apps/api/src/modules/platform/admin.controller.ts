import { Body, Controller, Get, Param, Patch } from '@nestjs/common';
import { type AdminSubscriptionUpdate, adminSubscriptionUpdateSchema } from '@ordely/contracts';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { type AuthenticatedSession, CurrentSession } from '../identity/access.js';
import { PlatformAdmin } from '../identity/platform-admin.js';
import { AdminService } from './admin.service.js';

/** A administração das assinaturas, só para quem cuida da plataforma. */
@Controller('admin/subscriptions')
@PlatformAdmin()
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  list() {
    return this.admin.list();
  }

  @Patch(':organizationId')
  update(
    @Param('organizationId', resourceId) organizationId: string,
    @Body(new ZodPipe(adminSubscriptionUpdateSchema)) input: AdminSubscriptionUpdate,
    @CurrentSession() session: AuthenticatedSession,
  ) {
    return this.admin.update(organizationId, input, session.user.id);
  }
}
