#!/usr/bin/env bash
# Copia o banco, cifra com a chave pública do dono e confere que o arquivo tem dados.
#
#   scripts/backup/backup.sh <pasta de saída>
#
# Variáveis: DATABASE_URL_UNPOOLED (ou DATABASE_URL) e BACKUP_AGE_RECIPIENT (a chave pública age).
# Imprime o caminho do arquivo cifrado. Só quem tem a chave privada consegue abri-lo.
set -euo pipefail

out="${1:?Uso: backup.sh <pasta de saída>}"
url="${DATABASE_URL_UNPOOLED:-${DATABASE_URL:-}}"
[ -n "$url" ] || { echo "Defina DATABASE_URL_UNPOOLED." >&2; exit 1; }
[ -n "${BACKUP_AGE_RECIPIENT:-}" ] || { echo "Defina BACKUP_AGE_RECIPIENT, a chave pública age." >&2; exit 1; }

mkdir -p "$out"
plain="$(mktemp)"
trap 'rm -f "$plain"' EXIT

pg_dump --format=custom --no-owner --no-privileges --dbname="$url" --file="$plain"

# Uma cópia sem as tabelas do negócio não é uma cópia: melhor falhar a guardar o vazio.
listing="$(pg_restore --list "$plain")"
for table in organizations users orders payments; do
  grep -q " TABLE DATA public $table " <<<"$listing" || {
    echo "A cópia não traz a tabela $table." >&2
    exit 1
  }
done

file="$out/ordely-$(date -u +%Y%m%d-%H%M%S).dump.age"
age --recipient "$BACKUP_AGE_RECIPIENT" --output "$file" "$plain"
echo "$file"
