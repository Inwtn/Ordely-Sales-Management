# Ordely — Operação

Publicação em [DEPLOYMENT.md](DEPLOYMENT.md); decisões em [ARCHITECTURE.md §10](ARCHITECTURE.md#10-infraestrutura-operação-e-segurança).

## Acompanhar o serviço

- **Está no ar?** `GET /api/v1/health` responde `200` com `"database":"up"`; sem banco, `503`.
- **Erros:** Vercel → projeto `ordely-app` → **Logs**, filtrando por nível. O `requestId` mostrado numa resposta de erro identifica a requisição.
- **Pendente:** Sentry (erros e desempenho) e alertas de taxa de erro e latência dependem de criar a conta. No plano gratuito, os logs da Vercel ficam por pouco tempo.

## Backup e restauração

**Pendente para o piloto.** O requisito é backup diário com 7 dias de retenção e restauração testada.

**[DECIDIDO]** (01/12/2026) **Nada será pago por enquanto.** Isso desfaz a escolha do plano pago do Neon, feita no mesmo dia. Com o plano gratuito o histórico é de **apenas 6 horas**: protege de um erro recente, mas **não** de um problema percebido no dia seguinte, nem de uma falha do provedor. Por isso o requisito acima **continua sem ser atendido**, e não se deve começar o piloto com dados de clientes de verdade antes de um destes dois caminhos, ambos sem custo:

1. **Cópia diária própria.** Um job agendado faz o `pg_dump`, cifra com uma chave que só o dono do projeto tem e guarda o arquivo **fora do repositório público**, que tem dados pessoais de clientes (por exemplo, num segundo repositório privado). Exige criar o repositório e uma chave de acesso.
2. **Cópia manual**, feita pelo dono em dias fixos, do próprio computador. Mais simples, depende de lembrar.

O plano pago do Neon (janela de 7 dias, cobrada pelo histórico de mudanças: US$ 0,20 por GB ao mês na Launch, em consulta de 01/12/2026, em [neon.com/docs/introduction/plans](https://neon.com/docs/introduction/plans)) fica para quando houver receita.

Ensaio de restauração, a registrar aqui com data e duração:

1. No Neon, criar um **branch** do banco a partir de um instante anterior (restauração por tempo). No plano gratuito o instante precisa estar nas últimas 6 horas; serve para ensaiar o procedimento.
2. Apontar uma cópia local para ele (`DATABASE_URL`) e rodar `pnpm db:migrate`; não deve haver migration pendente.
3. Rodar `DATABASE_URL=<endereço do branch> pnpm --filter @ordely/api db:check`. Ele confere as migrations, mostra as contagens e até quando vão os dados (o último pedido, pagamento e evento deve ser o do instante pedido) e compara cada contador gravado com a soma dos registros. Sai com erro se algo não bater.
4. Abrir um pedido conhecido no app apontado para a cópia.
5. Apagar o branch de teste.

Registro dos ensaios (data, como, duração e resultado):

| Data | Como | Duração | Resultado |
|---|---|---|---|
| — | nenhum ensaio feito ainda | — | — |

| Data | Quem | Resultado |
|---|---|---|
| — | — | ainda não executado |

## Pedidos de titulares (LGPD)

Confirmar a identidade de quem pede (o Proprietário da organização) antes de qualquer passo. Rodar de `apps/api`, com `DATABASE_URL_UNPOOLED` de produção no ambiente, sem gravar a conexão em arquivo:

```bash
node scripts/organization-data.mjs export <id-da-organização> > dados.json
node scripts/organization-data.mjs delete <id-da-organização> "<nome exato da organização>"
```

- A exportação traz tudo o que é da organização, com nome e e-mail dos membros, sem senhas, sessões ou segredos. Entregar por canal seguro e apagar o arquivo depois.
- A exclusão **não tem volta**. Exige o nome exato, apaga também o histórico de auditoria da organização e mantém as contas das pessoas. Exportar antes.

## Checklist de segurança

| Item | Situação (28/11/2026) |
|---|---|
| Validação de toda entrada, com tamanhos máximos | ✔ schemas Zod compartilhados |
| Senhas com hash forte | ✔ Better Auth (scrypt) |
| Cookies `httpOnly`, `Secure`, `SameSite`; origem conferida nas escritas | ✔ testes de integração |
| Cabeçalhos de segurança no web e na API | ✔ CSP, HSTS, `nosniff`, sem cache na API |
| Limite de tentativas | ✔ por IP; falta conferir no ar a partir de uma segunda rede |
| Isolamento entre organizações | ✔ suíte que percorre todas as rotas |
| Segredos fora do repositório | ✔ variáveis do provedor |
| Auditoria das operações críticas | ✔ somente inserção |
| Dependências | ✔ `pnpm audit` na CI e Dependabot |
| Logs sem cabeçalhos, tokens ou IP | ✔ |
| Exportação e exclusão (LGPD) | ✔ script acima, testado |
| Backup diário e restauração testada | **✘ pendente, severidade alta** |
| Proteção da `main` contra merge com a CI vermelha | ✘ pendente (configuração no GitHub) |
| Autenticação em dois fatores nas contas de operação (Vercel, GitHub, Neon e a conta Gmail que envia os e-mails) | ✘ pendente, a cargo do dono |

`'unsafe-inline'` permanece em `script-src` porque o Next embute scripts nas páginas estáticas; trocar por nonce exigiria gerar cada página no servidor.
