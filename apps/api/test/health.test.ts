import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { healthResponseSchema, problemDetailsSchema } from '@ordely/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

describe('GET /api/v1/health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    process.env['DATABASE_URL'] = 'postgresql://ordely:ordely@127.0.0.1:1/ordely';
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports degraded when the database is unreachable', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(503);
    const body = healthResponseSchema.parse(response.body);
    expect(body).toEqual({ status: 'degraded', database: 'down' });
  });

  it('answers unknown routes as problem+json with a stable code', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(problemDetailsSchema.parse(response.body).code).toBe('NOT_FOUND');
  });
});
