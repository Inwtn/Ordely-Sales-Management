import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { ProblemDetails } from '@ordely/contracts';
import type { Request, Response } from 'express';
import { reportError } from './error-reporting.js';
import { ValidationFailed } from './zod.pipe.js';

const STATUS_CODES: Record<number, string> = {
  400: 'BAD_REQUEST',
  401: 'UNAUTHENTICATED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  412: 'PRECONDITION_FAILED',
  429: 'TOO_MANY_REQUESTS',
};

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const problem = this.toProblem(exception, String(request.id ?? ''));

    if (problem.status >= 500) {
      this.logger.error(exception);
      // O padrão da rota, não o endereço: sem ids nem tokens no evento.
      const route = (request.route as { path?: string } | undefined)?.path ?? 'unmatched';
      reportError(exception, {
        requestId: problem.requestId ?? '',
        route: `${request.method} ${route}`,
      });
    }
    response.status(problem.status).type('application/problem+json').json(problem);
  }

  private toProblem(exception: unknown, requestId: string): ProblemDetails {
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const explicitCode =
        typeof body === 'object' && body !== null && 'code' in body ? String(body.code) : undefined;
      return {
        type: 'about:blank',
        title: exception.message,
        status,
        code: explicitCode ?? STATUS_CODES[status] ?? 'HTTP_ERROR',
        requestId,
        ...(exception instanceof ValidationFailed ? { errors: exception.issues } : {}),
      };
    }

    return {
      type: 'about:blank',
      title: 'Erro interno',
      status: 500,
      code: 'INTERNAL_ERROR',
      requestId,
    };
  }
}
