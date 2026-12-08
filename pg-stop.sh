#!/usr/bin/env bash
PGDATA="${PGDATA:-$PWD/.pgdata}"
pg_ctl -D "$PGDATA" stop
