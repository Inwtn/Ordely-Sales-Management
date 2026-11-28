import { Global, Module } from '@nestjs/common';
import { ENV, type Env, loadEnv } from './env.js';
import { DevelopmentMailer, Mailer, UnconfiguredMailer } from './mailer.js';
import { PrismaService } from './prisma.service.js';
import { TenantContext } from './tenant-context.js';
import { TENANT_PRISMA, createTenantPrisma } from './tenant-prisma.js';

@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    PrismaService,
    TenantContext,
    {
      provide: TENANT_PRISMA,
      inject: [PrismaService, TenantContext],
      useFactory: createTenantPrisma,
    },
    {
      provide: Mailer,
      inject: [ENV],
      useFactory: (env: Env) =>
        env.NODE_ENV === 'production' ? new UnconfiguredMailer() : new DevelopmentMailer(),
    },
  ],
  exports: [ENV, PrismaService, TenantContext, TENANT_PRISMA, Mailer],
})
export class InfrastructureModule {}
