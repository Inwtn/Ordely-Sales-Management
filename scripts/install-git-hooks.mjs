// Copia os ganchos de scripts/git-hooks para .git/hooks. Roda no `pnpm install` (script "prepare").
// Copia em vez de mudar core.hooksPath para não desligar os ganchos que outras ferramentas instalam ali.
import { chmodSync, copyFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const target = join('.git', 'hooks');
if (!existsSync(target)) process.exit(0); // CI sem .git completo ou cópia sem git.

for (const hook of readdirSync(join('scripts', 'git-hooks'))) {
  copyFileSync(join('scripts', 'git-hooks', hook), join(target, hook));
  chmodSync(join(target, hook), 0o755);
}
