import { HttpStatus, HttpException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';

export class ValidationFailed extends HttpException {
  constructor(readonly issues: { path: string; message: string }[]) {
    super({ code: 'VALIDATION_FAILED', message: 'Dados inválidos' }, HttpStatus.BAD_REQUEST);
  }
}

/** Valida a entrada com os schemas de `@ordely/contracts`, os mesmos usados pelo web. */
export class ZodPipe<Schema extends z.ZodType> implements PipeTransform<unknown, z.output<Schema>> {
  constructor(private readonly schema: Schema) {}

  transform(value: unknown): z.output<Schema> {
    const parsed = this.schema.safeParse(value);
    if (parsed.success) return parsed.data;
    throw new ValidationFailed(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
}
