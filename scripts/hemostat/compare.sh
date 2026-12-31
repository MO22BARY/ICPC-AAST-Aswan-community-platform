#!/usr/bin/env bash
# compare.sh BASE_DIR HEAD_DIR OUT_DIR
#
# Records traffic on the build in BASE_DIR, sends it again to the build in HEAD_DIR, and writes
# what changed to OUT_DIR. Both folders are already built. PG is a throwaway local PostgreSQL,
# such as 127.0.0.1:5432; PGPASSWORD is the password of its postgres user.
#
# The two builds start from one database: the second is a copy of the first, brought up to date
# by the head's own migrations, just as the live one is when a pull request is merged.
set -euo pipefail
base=$(realpath "$1") head=$(realpath "$2") here=$(dirname "$(realpath "$0")")
mkdir -p "$3" && out=$(realpath "$3")
: "${PG:=127.0.0.1:5432}" "${PGPASSWORD:=postgres}" "${HEMOSTAT_VERSION:=v0.1.1}"
case "$PG" in 127.0.0.1:*|localhost:*) ;; *) echo "PG has to be a local database, not $PG"; exit 2 ;; esac

stub=4710 site=4711 recorder=4712 queries=4713
db() { echo "postgresql://postgres:$PGPASSWORD@$1/$2"; }

# Other than the database, everything a build needs is a stand-in. No value here is a real one.
export PRISMA_HIDE_UPDATE_MESSAGE=1 NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NEXTAUTH_URL="http://127.0.0.1:$site"
export NEXTAUTH_SECRET=replay-only-secret CRON_SECRET=replay-only-secret
export CODEFORCES_API_BASE="http://127.0.0.1:$stub/api" CODEFORCES_API_KEY="" CODEFORCES_API_SECRET="" BLOB_READ_WRITE_TOKEN=""

running=()
stop() { for pid in "${running[@]}"; do kill "$pid" 2>/dev/null || true; done; }
trap stop EXIT

if [ -z "${HEMOSTAT:-}" ]; then
  name=hemostat-linux-x86_64 from="https://github.com/MO22BARY/hemostat/releases/download/$HEMOSTAT_VERSION"
  mkdir -p "$out/bin" && cd "$out/bin"
  curl -fsSL --retry 3 -O "$from/$name.tar.gz" -O "$from/SHA256SUMS.txt"
  grep " $name.tar.gz\$" SHA256SUMS.txt | sha256sum -c -
  tar -xzf "$name.tar.gz"
  HEMOSTAT="$out/bin/$name/hemostat"
fi

sql() { (cd "$head" && npx prisma db execute --url "$(db "$PG" postgres)" --stdin <<< "$1" > /dev/null); }
migrate() { (cd "$1" && DATABASE_URL=$(db "$PG" "$2") DIRECT_URL=$(db "$PG" "$2") npx prisma migrate deploy > "$out/migrate-$2.log") || { cat "$out/migrate-$2.log"; exit 1; }; }
for name in hemostat_base hemostat_head; do sql "DROP DATABASE IF EXISTS $name WITH (FORCE)"; done
sql "CREATE DATABASE hemostat_base"
migrate "$base" hemostat_base
DATABASE_URL=$(db "$PG" hemostat_base) node "$here/seed.mjs" "$base"
sql "CREATE DATABASE hemostat_head TEMPLATE hemostat_base"
migrate "$head" hemostat_head

node "$here/codeforces-stub.mjs" $stub & running+=($!)

# start NAME DIR: the server, whose queries pass through Hemostat
start() {
  rm -rf "$2/.next/cache/fetch-cache"
  (cd "$2" && DATABASE_URL=$(db "127.0.0.1:$queries" "hemostat_$1") exec node node_modules/next/dist/bin/next start -H 127.0.0.1 -p $site) > "$out/$1.log" 2>&1 &
  server=$!
  running+=($server)
  for _ in $(seq 60); do curl -s -o /dev/null "http://127.0.0.1:$site/login" && return; sleep 0.5; done
  echo "The $1 build does not answer"; cat "$out/$1.log"; exit 2
}

rm -f "$out/session.trace" "$out/report.jsonl"
# Nothing is masked: everybody here is made up, and only a readable cookie says whose it is.
"$HEMOSTAT" record --listen ":$recorder" --target "http://127.0.0.1:$site" --pg-listen ":$queries" --pg-target "$PG" \
  --no-redact --out "$out/session.trace" > "$out/record.log" 2>&1 & recording=$!
running+=($recording)
start base "$base"
node "$here/traffic.mjs" "http://127.0.0.1:$recorder" || echo "The traffic needs an update; what it could still record is compared."
kill $server && wait $server || true
kill -INT $recording && wait $recording || true

start head "$head"
code=0
"$HEMOSTAT" replay "$out/session.trace" --target "http://127.0.0.1:$site" --pg-listen ":$queries" --pg-target "$PG" \
  --no-latency --out "$out/report.jsonl" > "$out/replay.log" 2>&1 || code=$?
if [ $code -gt 1 ]; then cat "$out/replay.log"; exit 2; fi
node "$here/summary.mjs" "$out/report.jsonl"
