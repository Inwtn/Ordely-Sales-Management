# Ordely — Deploy

Arquitetura e operação em [ARCHITECTURE.md §10](ARCHITECTURE.md#10-infraestrutura-operação-e-segurança).

## Staging no Render

Configuração em [`render.yaml`](../render.yaml): API, web e Postgres, todos no plano gratuito.

**Estado:** arquivo preparado; **ainda não houve deploy**. Os comandos de build e start foram executados localmente numa cópia limpa do repositório, mas o arquivo não foi validado pelo Render.

### Primeiro deploy

1. Enviar a `main` para o GitHub.
2. No Render, criar uma conta e escolher **New → Blueprint**, apontando para o repositório.
3. Quando pedir os valores:
   - `API_URL`: `https://ordely-staging-api.onrender.com`
   - `APP_URL`: `https://ordely-staging-web.onrender.com`
4. Aguardar o deploy e conferir `https://ordely-staging-api.onrender.com/api/v1/health`: a resposta esperada é `{"status":"ok","database":"up"}`.
5. Se o Render atribuir outros endereços (nome já em uso), corrigir as duas variáveis no painel e refazer o deploy do web. `API_URL` é lida no build.

`autoDeployTrigger: checksPass` faz o deploy só depois que a CI passa.

### Limites do plano gratuito

| Limite | Efeito |
|---|---|
| Serviço web hiberna após 15 minutos sem tráfego | A primeira visita demora cerca de um minuto |
| 750 horas de instância por mês na conta | Dois serviços sempre ativos ultrapassam o limite |
| Postgres expira 30 dias depois de criado (mais 14 dias de carência) | **Não guardar dados que importem** |
| Postgres sem backup | Idem |
| Sem rede privada de entrada e sem `preDeployCommand` | A web chama a API pelo endereço público; a migration roda no start |

**Antes do piloto (E7):** passar para planos pagos, usar `preDeployCommand` para as migrations, ligar a web à API pela rede privada e testar a restauração de backup.

## Banco local

```bash
pnpm db:start     # Postgres embutido do Prisma, sem Docker
pnpm db:migrate
pnpm db:stop
```

O banco embutido serve ao desenvolvimento. Testes que dependem de concorrência (locks de alocação, E5) precisam de um Postgres real: o do `docker-compose.yml` ou o da CI.
