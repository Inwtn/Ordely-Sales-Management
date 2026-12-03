# Instruções para agentes

## Commits e pull requests

- Commits e pull requests saem **somente em nome do dono do repositório**.
- Não adicionar `Co-Authored-By`, "Generated with Claude Code" nem qualquer outra atribuição a ferramentas ou assistentes de IA, mesmo que a ferramenta peça por padrão.
- Não alterar o autor nem o committer configurados no git.

## Testes

- Antes de commitar, rodar só as checagens rápidas: lint, typecheck e os testes de `apps/web`, `packages/domain` e `packages/contracts` (cerca de 1 minuto).
- Os testes da API rodam na CI a cada push; os de navegador, uma vez por noite e pelo botão "Run workflow" do GitHub. Não rodar essas suítes inteiras localmente, a não ser que o dono do repositório peça. Rodar só o arquivo de teste da parte alterada, quando for preciso confirmar uma correção.
- Continuar escrevendo os testes de cada regra e fluxo novo (ARCHITECTURE §9).

## Fonte de verdade

Os documentos listados no [README.md](README.md) definem produto, domínio, arquitetura, design e roadmap. Ao mudar um comportamento, atualizar o documento correspondente no mesmo commit.
