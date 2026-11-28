import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { healthResponseSchema } from '@ordely/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/infrastructure/prisma.service.js';

const databaseUrl = process.env['TEST_DATABASE_URL'];

// Exige um Postgres com as migrations aplicadas; sem TEST_DATABASE_URL a suíte é pulada.
describe.skipIf(!databaseUrl)('with a real database', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env['DATABASE_URL'] = databaseUrl;
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports healthy', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(200);
    expect(healthResponseSchema.parse(response.body)).toEqual({ status: 'ok', database: 'up' });
  });

  it('has the trigram extension from the first migration', async () => {
    const rows = await app.get(PrismaService).$queryRaw<{ extname: string }[]>`
      SELECT extname FROM pg_extension WHERE extname = 'pg_trgm'`;
    expect(rows).toHaveLength(1);
  });
});
