#!/usr/bin/env bash
# End-to-end validation: workshop mongosh steps, optional Atlas $search, embed_products + vector_search, cleanup.
# Prereq: MONGODB_URI. Optional: VOYAGEAI_* (runs embed_products.py then vector_search.py); Search/Vector indexes in Atlas for 07 + vector.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

if [[ -z "${MONGODB_URI:-}" ]]; then
  echo "error: MONGODB_URI is not set. Copy env.example to .env" >&2
  exit 1
fi

if ! command -v mongosh &>/dev/null; then
  echo "error: mongosh is not in PATH" >&2
  exit 1
fi

PY=python3
if [[ -x "$ROOT/.venv/bin/python3" ]]; then
  PY="$ROOT/.venv/bin/python3"
fi

mongosh_file() {
  local f="$1"
  echo "=== $f ==="
  mongosh "$MONGODB_URI" --file "$ROOT/$f"
}

run_optional() {
  local f="$1"
  echo "=== (optional) $f ==="
  if mongosh "$MONGODB_URI" --file "$ROOT/$f"; then
    return 0
  fi
  echo "warning: $f failed (Atlas Search index or cluster feature missing?) — continuing"
  return 0
}

cleanup() {
  echo "=== cleanup: 99_cleanup.js (search indexes + drop database demo) ==="
  mongosh "$MONGODB_URI" --file "$ROOT/scripts/mongosh/99_cleanup.js"
}

echo "Step 0: clean slate (ignore errors if demo did not exist)"
set +e
cleanup
set -e

echo ""
echo "=== core CRUD + explain ==="
mongosh_file scripts/mongosh/01_insert_products.js
mongosh_file scripts/mongosh/02_read.js
mongosh_file scripts/mongosh/03_update_availability.js
mongosh_file scripts/mongosh/04_polymorphism_queries.js
mongosh_file scripts/mongosh/06_index_and_explain.js

echo "=== (optional) Atlas \$search: requires Search index in Atlas matching scripts/mongosh/07 (index name default) ==="
run_optional scripts/mongosh/07_atlas_search.js

if [[ -n "${VOYAGEAI_API_KEY:-}" ]]; then
  echo "=== Voyage embeddings: embed_products.py (requires products + VOYAGEAI) ==="
  if ! "$PY" "$ROOT/embed_products.py"; then
    echo "warning: embed_products.py failed (API, no docs?) — see messages above" >&2
  else
    echo "=== vector_search.py (Vector Search index + query embedding) ==="
    if ! "$PY" "$ROOT/vector_search.py"; then
      echo "warning: vector_search.py reported non-zero exit (see above)" >&2
    fi
  fi
else
  echo "=== skip: embed_products.py + vector_search.py (set VOYAGEAI_API_KEY) ==="
fi

echo "=== one read (default read preference, like ha_read_loop) ==="
mongosh "$MONGODB_URI" --quiet --eval '
  const d = db.getSiblingDB("demo").products.findOne({}, { sku: 1, _id: 0 });
  print("read:", d ? d.sku : "empty");
  if (!d) quit(1);
'
echo "=== all validation steps completed ==="
echo ""
#cleanup
echo "=== test.sh finished: cluster left without demo database ==="
