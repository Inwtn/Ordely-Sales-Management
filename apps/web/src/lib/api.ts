import type { z } from 'zod';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: { path: string; message: string }[] = [],
  ) {
    super(message);
  }
}

const FALLBACK_MESSAGE = 'Não foi possível concluir. Tente novamente.';

type Headers = Record<string, string>;

async function send(
  method: string,
  path: string,
  body?: unknown,
  headers: Headers = {},
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers: body === undefined ? headers : { ...headers, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Sem conexão. Verifique a internet e tente novamente.');
  }
  const payload: unknown = await response.json().catch(() => null);
  if (response.ok) return payload;
  // A API responde problem+json; a biblioteca de autenticação, `{ code, message }`.
  const error = (payload ?? {}) as {
    code?: string;
    title?: string;
    errors?: { path: string; message: string }[];
  };
  throw new ApiError(
    response.status,
    error.code ?? 'UNKNOWN',
    error.title ?? FALLBACK_MESSAGE,
    error.errors,
  );
}

export const api = {
  async get<Schema extends z.ZodType>(path: string, schema: Schema): Promise<z.output<Schema>> {
    return schema.parse(await send('GET', path));
  },
  post: (path: string, body: unknown = {}, headers?: Headers) => send('POST', path, body, headers),
  patch: (path: string, body: unknown, headers?: Headers) => send('PATCH', path, body, headers),
  put: (path: string, body: unknown) => send('PUT', path, body),
  delete: (path: string) => send('DELETE', path),
};
