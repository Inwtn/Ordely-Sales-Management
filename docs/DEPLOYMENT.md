# Ordely — Deploy

Arquitetura e operação em [ARCHITECTURE.md §10](ARCHITECTURE.md#10-infraestrutura-operação-e-segurança).

## Etapas

| Etapa | Web | API | Banco | Custo |
|---|---|---|---|---|
| **Agora: protótipo** | Vercel Hobby | não publicada | não publicado | zero |
| Com a E2 | Vercel | Vercel | Neon (plano gratuito) | zero enquanto o uso não for comercial |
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

## Antes de publicar a API (E2)

- Criar o banco no Neon **na mesma região das funções**. A Vercel tem São Paulo (`gru1`); confirmar se o Neon oferece `sa-east-1` no plano usado.
- Usar a conexão com agrupador (pooler) na aplicação e a direta nas migrations.
- O limite de tentativas não pode ficar em memória: há várias instâncias (ARCHITECTURE §6).
- Executar `prisma migrate deploy` no build de produção.

## Antes do piloto (E7)

Plano pago, backup com restauração testada e domínio próprio.

## Banco local

```bash
pnpm db:start     # Postgres embutido do Prisma, sem Docker
pnpm db:migrate
pnpm db:stop
```

O banco embutido serve ao desenvolvimento. Testes que dependem de concorrência (locks de alocação, E5) precisam de um Postgres real: o do `docker-compose.yml` ou o da CI.
