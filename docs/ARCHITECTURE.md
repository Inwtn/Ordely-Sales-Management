# Ordely — Arquitetura

> Decisões técnicas, estrutura e convenções. Modelo de dados em [DOMAIN_MODEL.md](DOMAIN_MODEL.md).
> Este documento também cobre os temas que o brief original previa em arquivos separados: contratos de API, segurança, testes e deploy. Eles viram arquivos próprios só quando crescerem o bastante para justificar.

---

## 1. Visão geral

```
┌────────────┐      HTTPS       ┌──────────────────────┐   /api/* (rewrite)   ┌──────────────────────┐
│ Navegador  │ ───────────────▶ │  apps/web (Next.js)  │ ───────────────────▶ │  apps/api (NestJS)   │
│ (mobile e  │  mesma origem,   │  UI, layout, gate de │                      │  REST /api/v1        │
│  desktop)  │  cookie httpOnly │  sessão              │                      │  regras de negócio   │
└────────────┘                  └──────────────────────┘                      └──────────┬───────────┘
                                                                                         │ Prisma
                                                                              ┌──────────▼───────────┐
                                                                              │     PostgreSQL       │
                                                                              └──────────────────────┘
```

- **Monólito modular**: uma API, um banco e módulos com fronteiras explícitas.
- O web faz proxy de `/api/*` para a API. O navegador fala com uma única origem, o cookie de sessão é first-party e não há CORS.
- A API é a única autoridade sobre regras e dados. O frontend calcula prévias (totais, por exemplo) com as mesmas funções puras, mas o resultado que vale é o do servidor.

---

## 2. Stack validada

| Camada | Escolha | Situação | Justificativa |
|---|---|---|---|
| Runtime | Node.js 24 LTS | mantido | Já instalado; LTS. |
| Linguagem | TypeScript 6.0 (fixado) | **ajustado** | O TypeScript 7 ainda não é suportado pelo `typescript-eslint`, que quebra o lint. Reavaliar quando houver suporte. |
| Monorepo | pnpm workspaces + Turborepo | **adicionado** | Compartilhar contratos e regras entre web e api sem publicar pacotes. Cache de build e teste. |
| Frontend | Next.js (App Router), React, TypeScript strict | mantido | |
| UI | Tailwind CSS + shadcn/ui personalizado | mantido | Os componentes ficam no repositório e são adaptados ao design system (DESIGN.md). |
| Dados no cliente | TanStack Query | mantido | Cache, invalidação e atualizações otimistas em telas muito interativas. |
| Formulários | React Hook Form + Zod | mantido | Os schemas vêm do pacote de contratos. |
| Backend | NestJS | mantido | O domínio tem regras transacionais relevantes (alocação, pagamentos). Módulos, injeção de dependência e guards dão estrutura sem inventar framework. |
| Validação na API | Zod via `nestjs-zod` | **ajustado** | Os DTOs continuam existindo, mas derivados dos schemas Zod compartilhados, em vez de `class-validator`. Uma fonte de verdade para frontend, backend e OpenAPI. |
| OpenAPI | Gerado a partir dos schemas | mantido | Documentação e testes de contrato. |
| ORM | Prisma | mantido | Migrations versionadas, tipos e produtividade. Locks de linha via `$queryRaw` (ver ADR-004). |
| Banco | PostgreSQL 17 | mantido | `pg_trgm` para busca. |
| Testes | Vitest + Supertest + Playwright | **ajustado** | Um único runner em todo o monorepo. Nest roda em Vitest com SWC. |
| Autenticação | Better Auth, montado na API | **[ABERTO · recomendação]** | Ver §6 e T1. |
| Erros | Sentry (web e api) | mantido | |
| Logs | pino, JSON estruturado | adicionado | Logs com `requestId`, `organizationId` e `userId`. |
| E-mail | Provedor transacional (Resend ou similar) | adicionado | Convites e recuperação de senha. |
| Redis + BullMQ | — | **adiado** | Nenhum job no MVP justifica. Ver ADR-008. |
| S3 / R2 | — | **adiado** | Sem upload de imagem no MVP. Entra junto com imagens de produto. |
| PWA | Manifest + ícones | **reduzido** | Instalação na tela inicial, sim. Service worker com cache offline fica para depois do piloto (ADR-011). |
| Docker | Imagem da API, Postgres local via Compose | mantido | Docker não está instalado nesta máquina hoje. É pré-requisito da E1. |
| CI | GitHub Actions | mantido | |

Versões: a estável mais recente de cada pacote no início da E1, fixada no lockfile. Dependências novas exigem justificativa no PR.

---

## 3. Estrutura do repositório

```
ordely/
├── apps/
│   ├── web/                    # Next.js
│   │   ├── src/app/            # rotas (App Router)
│   │   │   ├── (auth)/         # login, cadastro, convite
│   │   │   └── (app)/          # área autenticada
│   │   │       ├── page.tsx              # painel
│   │   │       ├── pedidos/
│   │   │       ├── compras/              # ciclos e lista de compras
│   │   │       ├── clientes/
│   │   │       ├── produtos/
│   │   │       └── configuracoes/
│   │   ├── src/features/       # UI e hooks por domínio (orders, purchasing, …)
│   │   ├── src/components/ui/  # design system (shadcn adaptado)
│   │   └── src/lib/            # api client, formatação, query client
│   └── api/                    # NestJS
│       ├── src/modules/
│       │   ├── identity/       # sessão, usuários, organizações, membros, convites
│       │   ├── customers/
│       │   ├── catalog/
│       │   ├── orders/         # pedidos, itens, entregas, pagamentos
│       │   ├── purchasing/     # ciclos, compras, alocações, sobras, despesas
│       │   ├── reporting/      # painel, lucro, resultado (somente leitura)
│       │   └── platform/       # auditoria, configurações
│       ├── src/infrastructure/ # prisma, tenant context, logger, e-mail
│       ├── prisma/             # schema.prisma e migrations
│       └── test/               # integração e multi-tenancy
├── packages/
│   ├── domain/                 # funções puras: Money, status, alocação, rateio
│   ├── contracts/              # schemas Zod de requests e responses, enums, rotas
│   └── config/                 # tsconfig, eslint, prettier
├── e2e/                        # Playwright
├── docs/
└── docker-compose.yml          # Postgres local
```

Regras de dependência:
- `domain` não depende de nada (nem Zod, nem Prisma, nem Nest).
- `contracts` depende só de `zod` e de `domain` (para enums).
- `web` e `api` dependem de `contracts` e `domain`. `web` nunca importa de `api` e vice-versa.

---

## 4. Módulos do backend

Cada módulo expõe **controllers** (HTTP), **services** (casos de uso e regras) e, quando outro módulo precisa dele, uma **porta pública**: um service exportado com interface pequena. Um módulo nunca lê nem escreve tabelas de outro diretamente.

| Módulo | Expõe para outros | Consome |
|---|---|---|
| identity | `TenantContext` (organização e usuário atuais), guards | — |
| customers | `CustomerLookup` (existência e resumo) | — |
| catalog | `ProductLookup` | — |
| orders | `OrderFulfillmentPort` (aplicar e reverter alocação nos itens, consultar demanda pendente) | customers, catalog |
| purchasing | — | catalog, orders (`OrderFulfillmentPort`) |
| reporting | — | leitura via SQL de orders e purchasing (ver abaixo) |
| platform | `AuditLog.record()` | — |

**Transações entre módulos.** Registrar uma compra altera `purchase_lines` (purchasing) e `order_items` (orders) atomicamente. A transação é aberta pelo caso de uso em purchasing e propagada às portas de orders por um contexto transacional (`@nestjs-cls/transactional` com o adaptador Prisma). Não há eventos assíncronos nem consistência eventual no fluxo comercial: o volume do público não justifica a complexidade.

**Reporting.** É somente leitura, com consultas SQL agregadas que podem cruzar tabelas de vários módulos. Essa é a exceção deliberada à regra de fronteiras: relatórios são projeções e não alteram estado. Se o desempenho exigir, tabelas de projeção entram depois.

**Sem Repository Pattern genérico.** Os services usam o client Prisma com tenant aplicado (§5). Uma abstração de repositório só entra onde houver consulta complexa reutilizada, como a busca de demanda pendente com lock.

**Domain events:** não no MVP. A auditoria é chamada explicitamente pelos casos de uso. Eventos entram quando houver um consumidor real (notificações, por exemplo).

---

## 5. Multi-tenancy

Banco compartilhado, isolamento lógico por `organization_id`, com **quatro camadas**:

1. **Contexto resolvido no servidor.** A organização ativa fica guardada na sessão do usuário (servidor). Trocar de organização chama `POST /api/v1/session/organization`, que valida a membership. Nenhuma rota de negócio recebe `organization_id` do cliente.
2. **Client Prisma com tenant.** Uma extensão do Prisma lê o `TenantContext` (via `nestjs-cls`) e injeta `organization_id` em todo `where` e `data` dos modelos comerciais. O client sem tenant só pode ser importado em `infrastructure/` e em `identity` (regra de lint `no-restricted-imports`).
3. **Integridade no banco.** As chaves estrangeiras compostas `(organization_id, id)` impedem, no nível do banco, relações entre organizações.
4. **Testes de isolamento.** Uma suíte cria duas organizações e, para **toda rota** registrada no Nest (listada por reflexão, para que rotas novas não escapem), verifica que os recursos da organização B retornam `404` para um usuário da A.

SQL cru (locks, relatórios) passa por helpers que exigem `organizationId` como parâmetro obrigatório. Nunca há concatenação: só template tags parametrizadas do Prisma.

**Row Level Security** no Postgres foi avaliado e adiado (ADR-005): exige `SET LOCAL` por transação com Prisma, o que complica pool de conexões e testes. As camadas 2 a 4 cobrem o risco no tamanho atual. Revisar antes de abrir a API para terceiros.

**Futuro:** jobs e arquivos levam `organizationId` no payload e no caminho (`org/{id}/…`), e o worker restaura o `TenantContext` antes de executar.

---

## 6. Autenticação e autorização

**[ABERTO · recomendação T1] Biblioteca de autenticação.**
**Recomendação: Better Auth**, montado como handler dentro da API Nest, com adaptador Prisma, para cuidar só da **identidade**: usuários, credenciais, sessões, verificação de e-mail e recuperação de senha. Organizações, memberships e convites ficam em tabelas próprias (DOMAIN_MODEL §4.1), porque carregam regras de negócio (moeda base, papéis).

| Opção | Prós | Contras |
|---|---|---|
| **Better Auth** (recomendada) | Open source, sessões no próprio banco, sem custo por usuário, suporte a e-mail/senha e OAuth | Biblioteca mais jovem; integração com Nest via handler Express |
| Passport + implementação própria | Controle total | Escrever e manter fluxos sensíveis (reset de senha, verificação) |
| Clerk / WorkOS | Rápido, UI pronta | Custo por usuário ativo, dados de identidade fora, dependência de fornecedor |

**Sessão:** cookie `httpOnly`, `Secure`, `SameSite=Lax`, sessão guardada no banco (revogável). Sem JWT no navegador.

**Login social:** **[ABERTO · recomendação T2]** Google no MVP? **Recomendação:** sim. O público usa celular e não gosta de criar senha. Custa pouco com a biblioteca.

**Autorização:**
- `SessionGuard` global, com rotas públicas marcadas com `@Public()`.
- `TenantGuard` garante uma organização ativa e uma membership válida.
- `@Roles('owner')` nas rotas de membros e configurações.
- Regras de propriedade (o pedido pertence à organização) são garantidas pelo client com tenant: um recurso de outra organização simplesmente não é encontrado (`404`, nunca `403`, para não revelar existência).

**Rate limiting:** limites mais estritos em login, cadastro, recuperação de senha e convites. Na Vercel há várias instâncias, então o contador precisa ser **compartilhado**: começar pelo próprio Postgres (a biblioteca de autenticação e um store do `@nestjs/throttler`), sem Redis. Avaliar um serviço dedicado só se a carga no banco justificar.

---

## 7. Convenções de API

- Base: `/api/v1`. Recursos no plural, em inglês: `/orders`, `/orders/{id}/payments`, `/purchase-cycles/{id}/lines`.
- Os schemas de request e response ficam em `packages/contracts`. Controllers e cliente web usam os mesmos.
- **Erros** no formato RFC 9457 (`application/problem+json`), com `type`, `title`, `status`, `detail` e um `code` estável para a UI (ex.: `ORDER_ITEM_BELOW_ALLOCATED`).
- **Paginação** por cursor (`?cursor=&limit=`) em listas que crescem (pedidos, clientes, auditoria).
- **Idempotência:** o header `Idempotency-Key` é obrigatório em `POST /orders/{id}/payments` e recomendado em criação de pedidos e compras. A chave fica guardada com o recurso criado. Repetir a requisição retorna o mesmo recurso.
- **Concorrência otimista** na edição de pedidos: `If-Match` com a versão (`updated_at`). Uma versão divergente retorna `412`.
- Datas em ISO 8601 UTC. O fuso de exibição vem da organização.
- Dinheiro trafega como `{ amountMinor: string, currency: "BRL" }`. A string evita perda de precisão de `bigint` em JSON.

Recursos do MVP (esboço; o contrato detalhado nasce em `contracts` em cada entrega):

```
POST   /session/organization
GET    /me
GET    /organizations/current          PATCH
GET    /members        POST /invitations      DELETE /members/{id}

GET    /customers      POST    GET/PATCH /customers/{id}    POST /customers/{id}/archive
GET    /products       POST    GET/PATCH /products/{id}
GET    /product-categories  POST

GET    /orders         POST    GET/PATCH /orders/{id}
POST   /orders/{id}/confirm | /cancel
POST   /orders/{id}/deliveries          POST /orders/{id}/deliveries/{did}/revert
POST   /orders/{id}/payments            POST /orders/{id}/payments/{pid}/refund
GET    /orders/{id}/history
GET    /orders/{id}/share-text

GET    /purchase-cycles   POST   GET /purchase-cycles/{id}   POST /purchase-cycles/{id}/close
GET    /purchase-cycles/{id}/list       # lista de compras consolidada
PATCH  /purchase-cycles/{id}/products/{productId}   # estimativa, indisponível
POST   /purchase-cycles/{id}/demand     # adicionar ou remover pedidos do ciclo
POST   /purchase-lines   PATCH/DELETE /purchase-lines/{id}
POST   /allocations/move
GET    /leftovers        POST /leftovers/allocate    POST /write-offs
GET/POST /expenses

GET    /reports/dashboard?from=&to=
GET    /reports/orders/{id}/profit
GET    /reports/purchase-cycles/{id}/summary
```

---

## 8. Frontend

- **App Router**, com Server Components para layout, shell e verificação de sessão. As telas de dados são Client Components com TanStack Query: a aplicação é autenticada e muito interativa, e SEO é irrelevante.
- **Sem Server Actions.** Toda escrita vai para a API Nest. Uma porta de escrita só.
- `features/<domínio>/` concentra hooks de query e mutation, componentes de tela e mapeamentos. `components/ui` concentra só componentes do design system, sem regra de negócio.
- **Atualizações otimistas** só onde o erro é raro e fácil de reverter (marcar indisponível, por exemplo). Pagamentos e alocações esperam a confirmação do servidor.
- O estado de filtro e busca fica na URL (`searchParams`), o que permite compartilhar links e usar o botão voltar.
- Formatação de dinheiro, datas e números centralizada em `lib/format`, com `Intl` e locale da organização. Textos da interface em `messages/pt-BR.json` (ver PRODUCT §2).

---

## 9. Estratégia de testes

| Nível | Ferramenta | Cobre | Onde |
|---|---|---|---|
| Unitário | Vitest | `packages/domain`: Money, conversão, arredondamento, totais, descontos, status derivados, plano de alocação, rateio. Meta: 100% das ramificações. | `packages/domain` |
| Integração | Vitest + Supertest + Postgres real | Casos de uso da API com banco real: invariantes, transações, concorrência (alocações paralelas), idempotência, regras de edição e cancelamento | `apps/api/test` |
| Multi-tenancy | Vitest + Supertest | Toda rota contra acesso cruzado (§5) | `apps/api/test/tenancy` |
| Reconciliação | Vitest | Contadores e status gravados = recálculo | `apps/api/test` |
| Contrato | Vitest | Responses validadas contra os schemas de `contracts` | `apps/api/test` |
| E2E | Playwright | UC1 a UC10 do PRODUCT §7, em viewport mobile e desktop | `e2e/` |

- O banco de teste sobe com Docker (Testcontainers localmente, serviço Postgres na CI). Cada arquivo de teste usa um schema isolado.
- **Critério de pronto:** uma regra de negócio só está concluída com teste de integração. Um fluxo principal, com E2E. Interface funcionando não basta.

---

## 10. Infraestrutura, operação e segurança

**Ambientes:** local (Compose) → staging → produção. Previews por PR ficam para depois.

**Hospedagem — [DECIDIDO para o início] (T3).** Vercel para web e API, Postgres no Neon. Critérios: sem a espera de inicialização do plano gratuito do Render, região em São Paulo e custo zero no começo. **O plano gratuito da Vercel não permite uso comercial**: antes do piloto, plano pago (etapas e custos em [DEPLOYMENT.md](DEPLOYMENT.md)).
Consequências para a API, que passa a rodar como função: sem estado em memória entre requisições, conexão com o banco por agrupador e nenhum processo de longa duração. Alternativa avaliada: Railway (US$ 5 ou mais, sempre ligado, sem adaptação).

**CI (GitHub Actions):** a cada PR e na `main`, `lint → typecheck → test (unit + integração + tenancy) → build`; E2E quando existirem. A publicação é feita pela integração da Vercel com o GitHub.

**Migrations:** `prisma migrate deploy` em etapa de release, antes de a nova versão receber tráfego. Migrations só aditivas entre versões consecutivas (expand/contract) para evitar downtime.

**Observabilidade:** Sentry (erros e performance), logs JSON com contexto, health check `/api/v1/health` (responde 503 sem banco) e alertas de taxa de erro e latência.

**Segurança (checklist do MVP):**
- Validação Zod em toda entrada; tamanhos máximos em strings e arrays.
- Hash de senha pela biblioteca de autenticação (argon2 ou scrypt).
- Cookies `httpOnly`, `Secure`, `SameSite`; proteção CSRF pela mesma origem mais verificação de `Origin` nas mutações.
- Headers de segurança (CSP, HSTS, `X-Content-Type-Options`) no Next.
- Rate limiting (§6).
- Segredos só em variáveis de ambiente do provedor; `.env` fora do git.
- Auditoria das operações críticas (PRODUCT §9).
- Dependabot e `pnpm audit` na CI.
- Exportação e exclusão de dados da organização (LGPD), como processo manual assistido no MVP.

**Backups:** diários com 7 dias de retenção no mínimo, mais PITR do provedor. Restauração testada antes do lançamento e depois a cada trimestre.

---

## 11. Decisões técnicas em aberto

| # | Decisão | Recomendação | Prazo |
|---|---|---|---|
| T1 | Biblioteca de autenticação | Better Auth, só para identidade | Início da E2 |
| T2 | Login com Google | Sim, no MVP | E2 |
| T3 | Hospedagem | **Decidido para o início:** Vercel e Neon (§10). Revisar custo antes do piloto | — |
| T4 | Provedor de cobrança da assinatura | Depende de onde a empresa vai faturar (Stripe não atende empresas sediadas no Paraguai; no Brasil, Pix e boleto pesam: Asaas, Mercado Pago, Pagar.me ou Stripe BR) | E8 |
| T5 | Provedor de e-mail | Resend ou equivalente com domínio próprio | E2 |
| T6 | Domínio de produção | Depende de D1 (nome) | Antes do piloto |

---

## 12. Registro de decisões (ADRs)

Formato curto. Uma decisão nova ou uma revisão entra aqui. Quando a discussão de uma decisão passar de um parágrafo, ela ganha arquivo próprio em `docs/adr/`.

| ADR | Decisão | Contexto e consequência |
|---|---|---|
| 001 | **Monólito modular** | Equipe pequena e domínio coeso. Um deploy e um banco. Fronteiras por módulo Nest e por regra de lint. Microsserviços estão descartados. |
| 002 | **Monorepo pnpm + Turborepo** | Contratos e regras compartilhados sem publicar pacotes. Custo: configuração inicial de workspace. |
| 003 | **Contratos em Zod compartilhados; DTOs derivados via `nestjs-zod`** | Elimina a divergência entre frontend, backend e OpenAPI. Abre mão do padrão `class-validator`, mais comum em Nest. |
| 004 | **Prisma, com SQL cru para locks e relatórios** | O Prisma não expõe `FOR UPDATE`. Esses pontos ficam em helpers tipados, com tenant obrigatório e testes. |
| 005 | **Tenant por coluna + FK composta + extensão Prisma + testes; RLS adiada** | Proteção em profundidade sem o custo de RLS com pool de conexões. Revisar antes de uma API pública. |
| 006 | **Dinheiro em `bigint` na menor unidade + moeda ISO; taxa congelada por transação** | Sem erro de ponto flutuante. Sem reavaliação cambial. Moedas com expoentes diferentes tratadas por uma tabela estática. |
| 007 | **Status e contadores derivados, gravados na mesma transação e protegidos por `CHECK`** | Desempenho de filtro sem abrir mão da consistência. Exige um único caminho de escrita e um teste de reconciliação. |
| 008 | **Sem Redis nem fila no MVP** | Nenhum job justifica. Quando surgir o primeiro (e-mail em massa, exportação pesada), avaliar pg-boss (usa o Postgres existente) antes de BullMQ e Redis. |
| 009 | **Sessão em cookie httpOnly via proxy de mesma origem** | Sem tokens no navegador e sem CORS. Exige que web e API fiquem atrás do mesmo domínio. |
| 010 | **Vitest em todo o monorepo** | Um runner, mais rápido, ESM nativo. Nest exige SWC para decorators. |
| 011 | **PWA sem offline no MVP** | Sincronização offline de dados financeiros é fonte de conflito. Manifest e instalação, sim. Cache offline só para leitura, depois do piloto. |
| 012 | **Alocação por ordem de confirmação, com ajuste manual, sem motor de regras** | Previsível e explicável. Atende o caso real. A configurabilidade fica descartada até haver demanda observada. |
