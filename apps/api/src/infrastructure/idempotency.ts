import { BadRequestException } from '@nestjs/common';

const KEY_PATTERN = /^[A-Za-z0-9-]{8,80}$/;

/** `Idempotency-Key`: repetir a requisição com a mesma chave não duplica o registro. */
export function readKey(value: string | undefined): string | undefined {
  if (value === undefined || KEY_PATTERN.test(value)) return value;
  throw new BadRequestException({
    code: 'IDEMPOTENCY_KEY_INVALID',
    message: 'Chave de repetição inválida.',
  });
}

export function requireKey(value: string | undefined): string {
  const key = readKey(value);
  if (key) return key;
  throw new BadRequestException({
    code: 'IDEMPOTENCY_KEY_REQUIRED',
    message: 'Envie o cabeçalho Idempotency-Key.',
  });
}
