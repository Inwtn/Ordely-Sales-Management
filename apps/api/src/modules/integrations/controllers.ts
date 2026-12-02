import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  type ApiKeyInput,
  type ExternalOrderData,
  apiKeyInputSchema,
  externalOrderSchema,
} from '@ordely/contracts';
import type { Response } from 'express';
import { ENV, type Env } from '../../infrastructure/env.js';
import { resourceId } from '../../infrastructure/resource-id.js';
import { ZodPipe } from '../../infrastructure/zod.pipe.js';
import { ApiKeyAuth, Public, Requires } from '../identity/access.js';
import { ApiKeyGuard, CurrentApiKey } from '../identity/api-key.guard.js';
import { ApiKeysService } from './api-keys.service.js';
import { ExternalOrdersService } from './external-orders.service.js';
import { buildOpenApi } from './openapi.js';

/** As chaves da loja, para quem cuida dela. */
@Controller('api-keys')
@Requires('store.manage')
export class ApiKeysController {
  constructor(private readonly keys: ApiKeysService) {}

  @Get()
  list() {
    return this.keys.list();
  }

  @Post()
  create(@Body(new ZodPipe(apiKeyInputSchema)) input: ApiKeyInput) {
    return this.keys.create(input);
  }

  @Delete(':keyId')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(@Param('keyId', resourceId) id: string) {
    return this.keys.revoke(id);
  }
}

/** A entrada do site do vendedor. Sem sessão: quem chama é um servidor, com a chave da loja. */
@Controller('integrations')
export class IntegrationsController {
  constructor(
    private readonly orders: ExternalOrdersService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Post('orders')
  @ApiKeyAuth()
  @UseGuards(ApiKeyGuard)
  async receive(
    @Body(new ZodPipe(externalOrderSchema)) input: ExternalOrderData,
    @CurrentApiKey() key: { id: string },
    @Res({ passthrough: true }) response: Response,
  ) {
    const { result, created } = await this.orders.receive(input, key.id);
    response.status(created ? HttpStatus.CREATED : HttpStatus.OK);
    return result;
  }

  /** A documentação não tem segredo: quem monta o conector a lê antes de ter uma chave. */
  @Get('openapi.json')
  @Public()
  openapi() {
    return buildOpenApi(this.env.APP_URL);
  }
}
