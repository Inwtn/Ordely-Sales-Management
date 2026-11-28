# Ordely

Plataforma de gestão comercial orientada à demanda: registre os pedidos primeiro e organize as compras depois.

> Fase atual: **E1 — Fundação** (em andamento). Veja o estado em [docs/ROADMAP.md](docs/ROADMAP.md).

## Documentação

| Documento                                    | Conteúdo                                                                                   |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ |
| [docs/PRODUCT.md](docs/PRODUCT.md)           | Visão, público, escopo, regras de negócio, indicadores e decisões em aberto                |
| [docs/DOMAIN_MODEL.md](docs/DOMAIN_MODEL.md) | Entidades, diagrama ER, invariantes, concorrência e dinheiro                               |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, estrutura, módulos, multi-tenancy, autenticação, API, testes, infraestrutura e ADRs |
| [docs/DESIGN.md](docs/DESIGN.md)             | Direção visual e design system (proposta)                                                  |
| [docs/ROADMAP.md](docs/ROADMAP.md)           | Entregas, critérios de aceite e piloto                                                     |

Esses documentos são a fonte de verdade para pessoas e agentes de IA que trabalham no projeto.

## Desenvolvimento

Requisitos: Node 24, pnpm (`corepack enable`) e Docker (para o Postgres local).

```bash
pnpm install
cp .env.example .env
docker compose up -d        # Postgres
pnpm --filter @ordely/api exec prisma generate
pnpm dev                    # web em :3000, api em :3001
```

O protótipo visual fica em `/prototipo` (não precisa de banco nem da API). Para abrir também no celular, na mesma rede:

```bash
pnpm build && pnpm --filter @ordely/web start
```

Verificações: `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
