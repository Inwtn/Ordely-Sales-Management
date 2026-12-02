#!/usr/bin/env bash
# Ensaio da cópia e da restauração, para a CI: copia o banco, cifra com uma chave descartável,
# restaura num banco novo e confere que migrations, contagens e contadores batem.
# Se a cópia ou a restauração quebrarem, a CI avisa antes de a cópia diária falhar na vida real.
#
# Variáveis: DATABASE_URL (o banco de origem, já migrado) e ADMIN_URL (um usuário que cria bancos).
set -euo pipefail

: "${DATABASE_URL:?Defina DATABASE_URL.}"
: "${ADMIN_URL:?Defina ADMIN_URL.}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

age-keygen -o "$work/chave.txt" 2> "$work/aviso.txt"
BACKUP_AGE_RECIPIENT="$(grep -o 'age1[a-z0-9]*' "$work/aviso.txt" | head -1)"
export BACKUP_AGE_RECIPIENT

file="$("$root/scripts/backup/backup.sh" "$work/saida")"
echo "Cópia cifrada: $(basename "$file"), $(wc -c < "$file") bytes."

psql "$ADMIN_URL" --no-psqlrc --quiet --command 'DROP DATABASE IF EXISTS ordely_restauracao'
psql "$ADMIN_URL" --no-psqlrc --quiet --command 'CREATE DATABASE ordely_restauracao'
restored="${DATABASE_URL%/*}/ordely_restauracao"

"$root/scripts/backup/restore.sh" "$file" "$work/chave.txt" "$restored"

for table in organizations users orders payments audit_events; do
  before="$(psql "$DATABASE_URL" --no-psqlrc --tuples-only --no-align --command "SELECT count(*) FROM $table")"
  after="$(psql "$restored" --no-psqlrc --tuples-only --no-align --command "SELECT count(*) FROM $table")"
  [ "$before" = "$after" ] || { echo "$table: $before antes, $after depois." >&2; exit 1; }
  echo "$table: $after"
done

DATABASE_URL="$restored" node "$root/apps/api/scripts/check-database.mjs"
psql "$ADMIN_URL" --no-psqlrc --quiet --command 'DROP DATABASE ordely_restauracao'
echo "Ensaio concluído: a cópia abre e o banco restaurado confere."
