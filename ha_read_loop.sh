#!/usr/bin/env bash
# Continuous reads against demo.products using default read preference (primary).
# Does not call setReadPref — shows mongosh/driver behavior: retries during primary election.
# Load MONGODB_URI from .env (do not hardcode credentials here).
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
  echo "error: MONGODB_URI is not set. Copy env.example to .env and set MONGODB_URI." >&2
  exit 1
fi

echo "Starting read loop (default read preference = primary). Ctrl+C to stop."
echo "Trigger failover in another window (e.g. Atlas Test failover)."
echo "Expect brief errors/pauses, then recovery as the client retries while a primary is elected."
echo "---"

while true; do
  ts="$(date -u +"%Y-%m-%dT%H:%M:%SZ")"
  if ! out="$(mongosh "$MONGODB_URI" --quiet --eval '
    const doc = db.getSiblingDB("demo").products.findOne({}, { sku: 1, productId: 1, _id: 0 });
    print(JSON.stringify({ ok: doc !== null, sku: doc && doc.sku }));
  ' 2>&1)"; then
    echo "$ts  mongosh_error  $out"
  else
    echo "$ts  $out"
  fi
  sleep 1
done
