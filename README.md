# Ordely

Plataforma de gestão comercial orientada à demanda: registre os pedidos primeiro e organize as compras depois.

> Fase atual: **E7 — Painel e preparo do piloto** (parte técnica publicada). E8 (visual e navegação) publicada. E9 (equipe, permissões e configurações) publicada. E10 (financeiro, estoque e painel) construída, ainda não publicada. Pendências no [ROADMAP](docs/ROADMAP.md).
>
> Publicado: <https://ordely-app.vercel.app> · protótipo em <https://ordely-app.vercel.app/prototipo>

## Documentação

| Documento                                    | Conteúdo                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [docs/PRODUCT.md](docs/PRODUCT.md)           | Visão, público, escopo, regras de negócio, indicadores e decisões em aberto                |
| [docs/DOMAIN_MODEL.md](docs/DOMAIN_MODEL.md) | Entidades, diagrama ER, invariantes, concorrência e dinheiro                               |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, estrutura, módulos, multi-tenancy, autenticação, API, testes, infraestrutura e ADRs |
| [docs/DESIGN.md](docs/DESIGN.md)             | Direção visual, marca e design system                                                      |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)     | Publicação e banco local                                                                   |
| [docs/OPERATIONS.md](docs/OPERATIONS.md)     | Acompanhamento, backup, LGPD e checklist de segurança                                      |
| [docs/ROADMAP.md](docs/ROADMAP.md)           | Entregas, critérios de aceite e piloto                                                     |

Esses documentos são a fonte de verdade para pessoas e agentes de IA que trabalham no projeto.

A auditoria de produto e UX de dezembro de 2026, com o roadmap de evolução da interface, está em [PRODUCT_UX_AUDIT.md](PRODUCT_UX_AUDIT.md). Ela é uma proposta: o que for aprovado passa para os documentos acima.

## Desenvolvimento

Requisitos: Node 24 e pnpm (`corepack enable`). Docker é opcional.

```bash
pnpm install
cp .env.example .env   # preencha AUTH_SECRET: openssl rand -base64 32
pnpm db:start      # Postgres embutido do Prisma, sem Docker
pnpm db:migrate
pnpm dev           # web em :3000, api em :3001
```

O protótipo visual fica em `/prototipo` e não precisa de banco nem da API. Para abrir também no celular, na mesma rede:

```bash
pnpm build && pnpm --filter @ordely/web start
```

Verificações: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`. Para incluir os testes com banco, defina `TEST_DATABASE_URL` (e `TEST_DATABASE_POOL_MAX=1` com o banco embutido).

Testes de navegador (Playwright, desktop e celular, com acessibilidade): depois de `pnpm build` e das migrations, `pnpm --filter @ordely/e2e e2e`, com `E2E_DATABASE_URL` apontando para um banco de testes (e `DATABASE_POOL_MAX=1` com o embutido). Na primeira vez, `pnpm --filter @ordely/e2e exec playwright install chromium`. As portas 3001 e 3300 precisam estar livres.

Para criar a primeira conta localmente, abra `http://localhost:3000/criar-conta` e use o link de confirmação que a API escreve no log.

Publicação e banco local em [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
