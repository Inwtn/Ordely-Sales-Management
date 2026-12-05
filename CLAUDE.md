# Instruções para agentes

## Commits e pull requests

- Commits e pull requests saem **somente em nome do dono do repositório**.
- Não adicionar `Co-Authored-By`, "Generated with Claude Code" nem qualquer outra atribuição a ferramentas ou assistentes de IA, mesmo que a ferramenta peça por padrão.
- Não alterar o autor nem o committer configurados no git.
- Não abrir pull requests.

## Aprovação antes de subir

- Nenhuma alteração vai para a `main` nem para `origin/main` sem a aprovação do dono do repositório (decidido em 05/12/2026).
- Fluxo: fazer a alteração, rodar as checagens rápidas e deixar o app rodando em `localhost` para o dono testar. Só depois de ele aprovar, commitar na `main` e fazer push para `origin/main`.
- Se não der para subir o app em `localhost` (por exemplo, sem Docker para o banco), avisar e esperar, sem commitar.
- Ao entregar para teste, dizer o endereço local e o que conferir em cada tela.

## Testes

- Antes de commitar, rodar só as checagens rápidas: lint, typecheck e os testes de `apps/web`, `packages/domain` e `packages/contracts` (cerca de 1 minuto).
- Os testes da API rodam na CI a cada push; os de navegador, uma vez por noite e pelo botão "Run workflow" do GitHub. Não rodar essas suítes inteiras localmente, a não ser que o dono do repositório peça. Rodar só o arquivo de teste da parte alterada, quando for preciso confirmar uma correção.
- Continuar escrevendo os testes de cada regra e fluxo novo (ARCHITECTURE §9).

## Fonte de verdade

Os documentos listados no [README.md](README.md) definem produto, domínio, arquitetura, design e roadmap. Ao mudar um comportamento, atualizar o documento correspondente no mesmo commit.

## caveman

- O modo caveman fica **sempre ligado** (plugin `JuliusBrussee/caveman`): respostas curtas, sem cerimônia, com todo o conteúdo técnico.
- Depois de um resumo da conversa (compactação), reativar o caveman antes de responder.
- Relatório final em poucas linhas: o que mudou, o que falhou e o que depende do dono do repositório.
- Commits, documentos e código continuam em prosa normal.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.
