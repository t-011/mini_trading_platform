#!/usr/bin/env bash
# Model-checks formal/SellReservation.tla with TLC. Exit 0: every invariant holds
# in every reachable state of the model; exit 1: a violation or a TLC error.
#   formal/check.sh                 check the model in formal/
#   formal/check.sh DIR             check a copy of the model in DIR (scratch variants)
set -euo pipefail

TLA_VERSION=1.7.4
TLA_SHA256=936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88
JAR="${TLA2TOOLS:-$HOME/.cache/tla2tools/$TLA_VERSION/tla2tools.jar}"

if [ ! -f "$JAR" ]; then
  mkdir -p "$(dirname "$JAR")"
  curl -fsSL -o "$JAR.tmp" "https://github.com/tlaplus/tlaplus/releases/download/v$TLA_VERSION/tla2tools.jar"
  echo "$TLA_SHA256  $JAR.tmp" | shasum -a 256 -c - >/dev/null
  mv "$JAR.tmp" "$JAR"
fi
command -v java >/dev/null || { echo "check.sh needs Java 11 or later on PATH" >&2; exit 1; }

dir="${1:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)}"
meta="$(mktemp -d)"
trap 'rm -rf "$meta"' EXIT
cd "$dir"
out="$meta/tlc.out"
java -XX:+UseParallelGC -cp "$JAR" tlc2.TLC -workers auto -metadir "$meta/states" \
  -config MCSellReservation.cfg MCSellReservation.tla > "$out" 2>&1 || true
grep -E 'Error:|violated|states generated,|depth of the complete' "$out" || true
if grep -q 'Model checking completed. No error has been found.' "$out"; then
  echo "PASS: NoOversell, RowsWithinQty, PositionNonNegative and deadlock freedom hold"
  exit 0
fi
cp "$out" "$dir/tlc.out"
echo "FAIL: full TLC output in $dir/tlc.out (read the trace with /statechart)" >&2
exit 1
