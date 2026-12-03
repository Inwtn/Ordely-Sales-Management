# Ordely — Deploy

Arquitetura e operação em [ARCHITECTURE.md §10](ARCHITECTURE.md#10-infraestrutura-operação-e-segurança).

## Etapas

| Etapa | Web | API | Banco | Custo |
|---|---|---|---|---|
| Protótipo (publicado) | Vercel Hobby | não usa | não usa | zero |
| **Agora: E2 (publicada)** | Vercel Hobby | Vercel Hobby | Neon (plano gratuito) | zero enquanto o uso não for comercial |
| A partir do piloto | Vercel Pro | Vercel Pro | Neon | a partir de US$ 20 por membro ao mês, mais o banco se exceder o gratuito |

**Atenção: o plano Hobby da Vercel é só para uso não comercial.** A Ordely é um produto comercial. Antes de qualquer cliente ou usuário real, passar para o Pro ou trocar de provedor. Não há confirmação oficial de que testar um protótipo próprio se enquadre como não comercial: conferir os [termos](https://vercel.com/legal/terms).

Preços e limites consultados em 28/11/2026; confirmar nas páginas oficiais.

## Publicar o protótipo na Vercel

**Estado: publicado em 28/11/2026** em <https://ordely-sales-management.vercel.app/prototipo>, projeto `ordely-sales-management`, com a configuração de [`apps/web/vercel.json`](../apps/web/vercel.json). Cada push na `main` publica uma nova versão.

Verificado como visitante sem login: telas em celular e desktop, criação de um pedido, ícones e imagem de compartilhamento. As páginas estáticas saem da borda em São Paulo, e as funções rodam na mesma região (`regions: ["gru1"]`; o padrão seria Washington). O banco, na E2, deve ficar junto.

1. Enviar a `main` para o GitHub.
2. Na Vercel, entrar com a conta do GitHub e escolher **Add New → Project**, importando o repositório.
3. Antes de confirmar:
   - **Root Directory:** `apps/web`;
   - manter ativa a opção de incluir arquivos fora do diretório raiz (os pacotes de `packages/` são necessários);
   - **Environment Variables:** `ENABLE_EXPERIMENTAL_COREPACK` = `1`, para usar a versão do pnpm declarada no `package.json`.
4. Fazer o deploy e abrir `https://<projeto>.vercel.app/prototipo`.

O endereço é público. O protótipo tem apenas dados fictícios e pede aos buscadores que não o indexem. Cada push na `main` publica uma nova versão.

Sem `API_URL`, o web publicado não encaminha `/api` para lugar nenhum. `APP_URL` é opcional: na Vercel, o endereço de produção é detectado.

## Login com Google

Opcional em desenvolvimento: sem as credenciais, o botão não aparece.

1. No [Google Cloud Console](https://console.cloud.google.com/), criar um projeto e configurar a **tela de consentimento OAuth** (tipo externo; escopos de e-mail e perfil).
2. Em **Credenciais → Criar credenciais → ID do cliente OAuth**, tipo **Aplicativo da Web**.
3. Em **URIs de redirecionamento autorizados**, cadastrar o endereço do web seguido de `/api/v1/auth/callback/google`:
   - local: `http://localhost:3000/api/v1/auth/callback/google`
   - publicado: `https://ordely-app.vercel.app/api/v1/auth/callback/google`
4. Colocar `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env` local (e, depois, nas variáveis da Vercel). Nunca no repositório.

Enquanto a tela de consentimento estiver em modo de teste, só os e-mails cadastrados como testadores conseguem entrar.

### Estado em produção (03/12/2026): o que falta

**[DECIDIDO]** Publicar o app no Google, sem usuários de teste. Feito até aqui:

- Conta Google do Ordely (`ordelysales@gmail.com`) com verificação em duas etapas; projeto `Ordely` (id `lithe-joy-516620-n5`) no Google Cloud.
- Google Auth Platform iniciado: público **Externo**, status **Testando**. O botão **Publicar app** fica bloqueado até a página **Branding** estar completa, e ela pede os links públicos de privacidade e termos.
- Páginas públicas `/privacidade` e `/termos` (`apps/web/src/app/`), abertas sem login, com link no rodapé das telas de entrada. O texto é o de [legal/](legal/).

Falta, nesta ordem:

1. Publicar as páginas (push na `main`) e conferir que `https://ordely-app.vercel.app/privacidade` e `/termos` abrem sem login.
2. **Branding:** nome `Ordely`; e-mail de suporte `ordelysales@gmail.com`; página inicial `https://ordely-app.vercel.app`; política `https://ordely-app.vercel.app/privacidade`; termos `https://ordely-app.vercel.app/termos`; domínio autorizado `ordely-app.vercel.app`; contato do desenvolvedor `ordelysales@gmail.com`. Sem logo, que exigiria a verificação do Google.
3. **Clientes → Criar cliente:** Aplicativo da Web, nome `Ordely produção`, URI de redirecionamento `https://ordely-app.vercel.app/api/v1/auth/callback/google`. Guardar o ID e a chave secreta fora do repositório e do chat.
4. **Público-alvo → Publicar app.** Com só e-mail, perfil e openid, não há verificação.
5. **Vercel**, projeto `ordely-app`, ambiente Production: `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` (sensível); depois **Redeploy**, porque as variáveis só valem num deploy novo.
6. Conferir: `/api/v1/auth-options` responde `{"google":true}`, o botão "Continuar com o Google" aparece em `/entrar` e uma conta Google nova consegue entrar. Marcar o Google nas conferências abaixo.

## E-mails em desenvolvimento

Não há provedor: a API escreve no log cada mensagem, com o link de confirmação, de convite ou de nova senha.

## Publicar web e API juntos

**Estado: publicado em 28/11/2026** em <https://ordely-app.vercel.app>, projeto `ordely-app`, com a configuração de [`vercel.json`](../vercel.json) e o banco Neon `ordely-db` em São Paulo. Cada push na `main` publica uma nova versão. O projeto antigo, só com o protótipo, continua no ar e nele as telas de conta apresentam erro.

E-mail pelo Resend, sem domínio verificado (entrega confirmada em 28/11/2026): **só quem tem o e-mail da conta do Resend consegue se cadastrar**. O login com Google ainda não tem credenciais: ver "Estado em produção" em "Login com Google".

Web e API vão no **mesmo projeto**, com o recurso [Services](https://vercel.com/docs/services) da Vercel (em **beta**). Motivo: a API recebe o pedido direto da borda, com o IP real do visitante, de que depende o limite de tentativas. Em dois projetos, a Vercel sobrescreveria `x-forwarded-for` com o IP do intermediário. Há um domínio só, sem `API_URL` nem CORS.

A API é compilada pelo `tsc` e depois reunida com as dependências num único arquivo, `apps/api/bundle/main.js` (`pnpm --filter @ordely/api run bundle`), que é o que a Vercel publica (`outputDirectory` do serviço). Sem isso, o construtor da Vercel move a saída do `tsc` para fora de `apps/api` e a função não encontra o `node_modules` do monorepo. A CI sobe esse arquivo isolado para conferir. O [`apps/api/server.js`](../apps/api/server.js) só existe para a Vercel reconhecer o Nest. Em produção, o build aplica as migrations (`pnpm --filter @ordely/api run release`); em prévias, não.

### Passos

1. Enviar a `main` para o GitHub.
2. Na Vercel, **Add New → Project**, importar o repositório num **projeto novo**, com Root Directory na raiz e o preset **Services**. O projeto atual do protótipo continua como está até o novo funcionar.
3. Em **Storage**, criar o banco **Neon** na região de **São Paulo** (`sa-east-1`) e conectá-lo ao projeto. Ele cria `DATABASE_URL` (com agrupador) e `DATABASE_URL_UNPOOLED`.
4. Variáveis do projeto (marcar como sensíveis):

| Variável | Valor |
|---|---|
| `AUTH_SECRET` | `openssl rand -base64 32`, exclusivo de produção |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | ver "E-mails em produção" |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | ver "Login com Google" |
| `APP_URL` | só com domínio próprio; sem ele, usa o endereço de produção da Vercel |

5. Fazer o deploy.

### Conferências depois do primeiro deploy

- `/api/v1/health` responde `{"status":"ok","database":"up"}`. ✔ 28/11/2026
- **Limite de tentativas:** seis entradas seguidas, cada uma com um `X-Forwarded-For` inventado diferente, devem ser barradas na sexta (prova que o valor do cliente é ignorado), e outro aparelho, em outra rede, continua conseguindo entrar (prova que o contador não é um só). Primeira parte ✔ 28/11/2026; falta testar de outra rede.
- O log da API não mostra o aviso "could not determine a client IP". ✔ 28/11/2026
- Cadastro, convite e Google funcionando; cookie com `Secure`. Cadastro ✔ 28/11/2026; faltam convite, Google e a inspeção do cookie.

### E-mails em produção

**[DECIDIDO]** (29/11/2026) Sem domínio próprio: os e-mails saem por uma conta **Gmail**.

1. Usar de preferência uma conta Gmail só para o sistema.
2. Na conta Google, ativar a verificação em duas etapas.
3. Em [Senhas de app](https://myaccount.google.com/apppasswords), criar uma com o nome "Ordely".
4. Na Vercel, definir `GMAIL_USER` (o endereço) e `GMAIL_APP_PASSWORD` (as 16 letras), marcadas como sensíveis, e fazer um novo deploy.

- Com as duas, o Gmail tem prioridade sobre o Resend (`RESEND_API_KEY` e `EMAIL_FROM`), que exige domínio e pode ser removido depois.
- O Google limita o envio de uma conta Gmail comum a algumas centenas de mensagens por dia. Suficiente para o piloto; um provedor com domínio passa a valer a pena depois.
- Sem nenhum provedor, nada é enviado. Atenção: o cadastro **parece** funcionar, mas a confirmação nunca chega; o erro aparece só no log da API.
- Cada loja pode ainda conectar o **próprio Gmail** (Configurações → Loja), usado nos convites dela.

## Antes do piloto (E7)

Plano pago, backup com restauração testada e domínio próprio.

## Banco local

```bash
pnpm db:start     # Postgres embutido do Prisma, sem Docker (usar DATABASE_POOL_MAX=1)
pnpm db:migrate
pnpm db:stop
```

O banco embutido serve ao desenvolvimento. Testes que dependem de concorrência (locks de alocação, E5) precisam de um Postgres real: o do `docker-compose.yml` ou o da CI.
