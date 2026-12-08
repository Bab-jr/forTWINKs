#!/usr/bin/env bash
PGDATA="${PGDATA:-$PWD/.pgdata}"
PGHOST="${PGHOST:-$PWD/.pgsocket}"
PGDATABASE="${PGDATABASE:-app}"
export PGDATA PGHOST PGDATABASE

if [ ! -f "$PGDATA/PG_VERSION" ]; then
  initdb -D "$PGDATA" -E UTF8 --no-locale -A trust
fi

mkdir -p "$PGHOST"
opts="-k $PGHOST -c listen_addresses="
pg_ctl -D "$PGDATA" -l "$PGDATA/postgres.log" -o "$opts" start
createdb "$PGDATABASE" 2>/dev/null || true
