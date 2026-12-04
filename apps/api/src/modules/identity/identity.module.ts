import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ENV } from '../../infrastructure/env.js';
import { Mailer } from '../../infrastructure/mailer.js';
import { PrismaService } from '../../infrastructure/prisma.service.js';
import { AccountService } from './account.service.js';
import { AUTH, createAuth } from './auth.js';
import {
  AccountController,
  AuthOptionsController,
  InvitationsController,
  MembersController,
  OrganizationController,
} from './controllers.js';
import {
  OriginGuard,
  PermissionsGuard,
  SessionGuard,
  SubscriptionGuard,
  TenantGuard,
} from './guards.js';
import { DataExportService } from './data-export.service.js';
import { EmailSenderService } from './email-sender.service.js';
import { InvitationsService } from './invitations.service.js';
import { MembersService } from './members.service.js';
import { OrganizationService } from './organization.service.js';
import { PublicTenant } from './public-tenant.js';

@Module({
  controllers: [
    AuthOptionsController,
    AccountController,
    OrganizationController,
    MembersController,
    InvitationsController,
  ],
  providers: [
    { provide: AUTH, inject: [ENV, PrismaService, Mailer], useFactory: createAuth },
    AccountService,
    OrganizationService,
    EmailSenderService,
    DataExportService,
    MembersService,
    InvitationsService,
    PublicTenant,
    // A ordem importa: origem, sessão, organização e, por fim, permissão.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: SubscriptionGuard },
  ],
  exports: [AUTH, PublicTenant],
})
export class IdentityModule {}
