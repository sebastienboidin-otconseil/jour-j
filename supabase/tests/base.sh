#!/bin/bash
# Recrée une base locale avec un socle Supabase minimal, puis toutes les migrations.
set -e; cd "$(dirname "$0")/../.."; export PGPASSWORD=${PGPASSWORD:-jj} PGHOST=localhost PGUSER=${PGUSER:-jj}; B=${1:-jourj}
psql -qd postgres -c "drop database if exists $B with (force)" -c "create database $B" 
psql -qd $B -v ON_ERROR_STOP=1 -f supabase/tests/socle.sql; for f in supabase/migrations/*.sql; do psql -qd $B -v ON_ERROR_STOP=1 -f $f; done; echo "base $B prête"
