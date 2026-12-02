import {
  EXTERNAL_REQUESTS_PER_MINUTE,
  externalOrderResultSchema,
  externalOrderSchema,
  problemDetailsSchema,
} from '@ordely/contracts';
import { z } from 'zod';

/** O JSON Schema do zod, sem o `$schema` solto, que o OpenAPI 3.1 não quer dentro do documento. */
const schemaOf = (schema: z.ZodType, io: 'input' | 'output') => {
  const json = z.toJSONSchema(schema, { io }) as Record<string, unknown>;
  delete json['$schema'];
  return json;
};

/** A documentação da entrada de pedidos, gerada dos mesmos schemas que validam a requisição. */
export function buildOpenApi(appUrl: string) {
  const problem = {
    description: 'Erro no formato RFC 9457; `code` é estável.',
    content: { 'application/problem+json': { schema: { $ref: '#/components/schemas/Problem' } } },
  };
  return {
    openapi: '3.1.0',
    info: {
      title: 'Ordely: pedidos do site',
      version: '1.0.0',
      description: [
        'Envie para a Ordely os pedidos feitos no site da sua loja. Eles chegam como **rascunho**, para você conferir e confirmar.',
        '',
        '- A chave é criada em Configurações → Loja → Integrações, e só aparece uma vez.',
        '- Os itens se casam pelo **SKU** que a Ordely mostra em cada produto (por exemplo `P13`): use-o como SKU no site.',
        '- Um item de SKU desconhecido ou de produto inativo fica fora do pedido e é mostrado a você no rascunho.',
        '- Reenviar o mesmo `reference` (da mesma `source`) não cria outro pedido: a resposta é `200`, com `repeated: true`.',
        `- Cada chave aceita ${EXTERNAL_REQUESTS_PER_MINUTE} requisições por minuto.`,
        '- Os valores são inteiros, em centavos, na moeda da loja.',
      ].join('\n'),
    },
    servers: [{ url: new URL('/api/v1', appUrl).toString() }],
    security: [{ bearer: [] }],
    paths: {
      '/integrations/orders': {
        post: {
          operationId: 'receiveOrder',
          summary: 'Receber um pedido do site',
          requestBody: {
            required: true,
            content: {
              'application/json': { schema: { $ref: '#/components/schemas/ExternalOrder' } },
            },
          },
          responses: {
            '201': {
              description: 'Pedido recebido como rascunho.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ExternalOrderResult' },
                },
              },
            },
            '200': {
              description: 'Este pedido já tinha sido recebido; nada foi criado de novo.',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ExternalOrderResult' },
                },
              },
            },
            '400': { ...problem, description: 'Dados inválidos; `errors` aponta os campos.' },
            '401': { ...problem, description: 'Chave ausente, inválida ou revogada.' },
            '429': {
              ...problem,
              description: 'Limite de requisições. Espere o tempo de `Retry-After`.',
              headers: { 'Retry-After': { schema: { type: 'integer' }, description: 'Segundos.' } },
            },
          },
        },
      },
    },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      schemas: {
        ExternalOrder: schemaOf(externalOrderSchema, 'input'),
        ExternalOrderResult: schemaOf(externalOrderResultSchema, 'output'),
        Problem: schemaOf(problemDetailsSchema, 'output'),
      },
    },
  };
}
