# Como contribuir

Para quem abre pull requests a partir de um fork. Seguir estes passos evita que o PR fique parado.

## Antes de começar

1. Atualize a `main` do seu fork com a do projeto (no GitHub, **Sync fork**).
2. Crie um branch para a mudança, com um nome curto (`feat/tela-de-login`). Não abra o PR a partir da `main` do fork.
3. Um PR por mudança. Se um PR novo substitui um antigo, feche o antigo.

## Antes de abrir o PR

Rode as mesmas checagens rápidas da CI, na raiz do repositório:

```sh
pnpm install
pnpm lint
pnpm typecheck
pnpm test --filter @ordely/web --filter @ordely/domain --filter @ordely/contracts
```

Se algum falhar, corrija antes de abrir o PR: a CI roda os mesmos comandos e recusa o PR.

## Ao abrir o PR

- Deixe marcada a opção **Allow edits by maintainers**. Assim o dono do projeto consegue resolver um conflito pequeno no seu branch, sem esperar por você.
- Mudança de comportamento atualiza o documento correspondente em `docs/` no mesmo PR (veja o [README](README.md#documentação)).
- Mudança visual segue o [docs/DESIGN.md](docs/DESIGN.md). Se a proposta muda a direção visual, diga isso na descrição, com um print.

## Enquanto o PR está aberto

- **"Workflow awaiting approval"**: no primeiro PR, o GitHub espera o dono do projeto liberar a CI. Não é preciso fazer nada.
- **"This branch has conflicts"**: a `main` mudou nos mesmos arquivos. Atualize o branch (botão **Update branch**, ou `git pull upstream main`), resolva o conflito mantendo o que entrou na `main` e envie de novo.
