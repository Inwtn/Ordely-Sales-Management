import type { INestApplication } from '@nestjs/common';
import { healthResponseSchema, problemDetailsSchema } from '@ordely/contracts';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp } from './support/app.js';

describe('GET /api/v1/health', () => {
  let app: INestApplication;

  beforeAll(async () => {
    ({ app } = await createTestApp({
      DATABASE_URL: 'postgresql://ordely:ordely@127.0.0.1:1/ordely',
    }));
  });

  afterAll(async () => {
    await app.close();
  });

  it('reports degraded when the database is unreachable', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/health').expect(503);
    const body = healthResponseSchema.parse(response.body);
    expect(body).toEqual({ status: 'degraded', database: 'down' });
  });

  it('sends the security headers on every answer', async () => {
    for (const path of ['/api/v1/health', '/api/v1/auth/ok']) {
      const { headers } = await request(app.getHttpServer()).get(path);
      expect(headers).toMatchObject({
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'referrer-policy': 'no-referrer',
      });
      expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    }
  });

  it('answers unknown routes as problem+json with a stable code', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/nope').expect(404);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(problemDetailsSchema.parse(response.body).code).toBe('NOT_FOUND');
  });
});
