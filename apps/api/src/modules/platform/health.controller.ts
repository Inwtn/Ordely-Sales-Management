import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { HealthResponse } from '@ordely/contracts';
import type { Response } from 'express';
import { Public } from '../identity/access.js';
import { PrismaService } from '../../infrastructure/prisma.service.js';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Responde 503 sem banco, para que a hospedagem não envie tráfego a uma instância inútil. */
  @Get()
  @Public()
  async check(@Res({ passthrough: true }) response: Response): Promise<HealthResponse> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: 'ok', database: 'up' };
    } catch {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      return { status: 'degraded', database: 'down' };
    }
  }
}
