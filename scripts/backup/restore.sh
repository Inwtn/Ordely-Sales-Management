#!/usr/bin/env bash
# Restaura uma cópia cifrada num banco VAZIO. Nunca aponte para o banco em uso.
#
#   scripts/backup/restore.sh <arquivo.dump.age> <arquivo da chave privada> <endereço do banco de destino>
#
# Depois, confira o resultado:  DATABASE_URL=<destino> pnpm --filter @ordely/api db:check
set -euo pipefail

file="${1:?Uso: restore.sh <arquivo.dump.age> <chave privada> <endereço do banco de destino>}"
key="${2:?Informe o arquivo da chave privada.}"
target="${3:?Informe o endereço do banco de destino, vazio.}"

plain="$(mktemp)"
trap 'rm -f "$plain"' EXIT

age --decrypt --identity "$key" --output "$plain" "$file"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$target" "$plain"
echo "Restaurado. Rode o db:check no banco de destino."
