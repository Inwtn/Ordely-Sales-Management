import { Global, Module } from '@nestjs/common';
import { ENV, type Env, loadEnv } from './env.js';
import { GmailTransport } from './gmail.js';
import { Mailer, createMailer } from './mailer.js';
import { MarketQuotes, QuoteFeed } from './market-quotes.js';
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
    GmailTransport,
    QuoteFeed,
    MarketQuotes,
    {
      provide: Mailer,
      inject: [ENV, GmailTransport],
      useFactory: (env: Env, gmail: GmailTransport) => createMailer(env, gmail),
    },
  ],
  exports: [
    ENV,
    PrismaService,
    TenantContext,
    TENANT_PRISMA,
    Mailer,
    GmailTransport,
    QuoteFeed,
    MarketQuotes,
  ],
})
export class InfrastructureModule {}
