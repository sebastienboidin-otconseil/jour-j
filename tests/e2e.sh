#!/bin/bash
# Recrée la base de test, compile et joue le parcours complet (ordinateur puis téléphone).
cd "$(dirname "$0")/.."; mkdir -p captures
fuser -k 54329/tcp 4180/tcp >/dev/null 2>&1
printf 'VITE_SUPABASE_URL=http://localhost:54329\nVITE_SUPABASE_PUBLISHABLE_KEY=test\n' > .env.test
npx vite build --mode test --outDir /tmp/dist-test >/dev/null 2>&1 || exit 1
npx vite preview --outDir /tmp/dist-test --port 4180 >/dev/null 2>&1 &
for w in ${@:-1280 375}; do bash supabase/tests/base.sh jourj_e2e >/dev/null 2>&1; node tests/serveur.mjs >/tmp/srv.log 2>&1 & s=$!; sleep 2; timeout 170 python3 tests/parcours.py $w; kill $s; done
fuser -k 4180/tcp >/dev/null 2>&1
