# Como contribuir

Quem tem acesso de escrita ao repositório envia direto para a `main`, sem pull request. A `main` é publicada em produção a cada envio.

## Uma vez, ao clonar

```sh
git clone https://github.com/th1agx/Ordely-Sales-Management.git
cd Ordely-Sales-Management
pnpm install
```

O `pnpm install` instala o gancho `pre-push` (de `scripts/git-hooks`): antes de cada envio ele roda o lint, o typecheck e os testes rápidos de `apps/web`, `packages/domain` e `packages/contracts`, as mesmas checagens da CI. Se algum falhar, o envio não sai da sua máquina.

## A cada mudança

1. Antes de começar, traga o que os outros enviaram: `git pull --rebase origin main`.
2. Faça a mudança e o commit. Mudança de comportamento atualiza o documento correspondente em `docs/` no mesmo commit (veja o [README](README.md#documentação)). Mudança visual segue o [docs/DESIGN.md](docs/DESIGN.md).
3. Envie com `git push origin main`.

Se o envio for recusado com "rejected (fetch first)", alguém enviou antes de você:

```sh
git pull --rebase origin main
# se houver conflito: resolva os arquivos, mantendo o que já estava na main,
# depois `git add <arquivo>` e `git rebase --continue`
git push origin main
```

`git push --no-verify` pula o gancho. Use só numa emergência: a CI ainda roda depois do envio, mas o que estiver errado já terá entrado na `main`.

## Sem acesso de escrita

Abra um pull request a partir de um fork, a partir de um branch atualizado com a `main`, com a opção **Allow edits by maintainers** marcada e as mesmas checagens acima passando.
