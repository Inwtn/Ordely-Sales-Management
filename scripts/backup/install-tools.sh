#!/usr/bin/env bash
# Instala, num executor do GitHub, o que a cópia do banco precisa: o cliente do Postgres na versão
# do servidor (ou a 17, se o servidor for mais antigo) e o age, que cifra o arquivo.
# Com PG_MAJOR definido, usa essa versão; sem ele, descobre a do servidor em DATABASE_URL_UNPOOLED.
set -euo pipefail

sudo apt-get update -qq
sudo apt-get install -y -qq postgresql-common age
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y > /dev/null

major="${PG_MAJOR:-}"
if [ -z "$major" ]; then
  sudo apt-get install -y -qq postgresql-client-17
  version="$(/usr/lib/postgresql/17/bin/psql "$DATABASE_URL_UNPOOLED" --no-psqlrc --tuples-only --no-align --command 'SHOW server_version_num')"
  major=$((version / 10000))
  if [ "$major" -lt 17 ]; then major=17; fi
fi
sudo apt-get install -y -qq "postgresql-client-$major"
echo "/usr/lib/postgresql/$major/bin" >> "$GITHUB_PATH"
echo "Cliente do Postgres $major e age instalados."
