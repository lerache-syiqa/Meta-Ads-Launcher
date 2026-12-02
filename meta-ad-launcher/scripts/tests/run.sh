#!/bin/sh
# Meta ad launcher: every test suite, on fake Sheets, Drive and Meta. Nothing here talks to Meta, Google or a real sheet.
# Needs macOS (osascript -l JavaScript, i.e. JavaScriptCore); no Node.
# Usage: sh scripts/tests/run.sh [folder for the temporary file]
T=$(cd "$(dirname "$0")" && pwd)
A=$(cd "$T/../../assets/apps-script" && pwd)
R="$T/run_pure.js"
OUT=${1:-$(mktemp -d)}
mkdir -p "$OUT"
fail=0
suite() {
  out=$(osascript -l JavaScript "$R" "$@" 2>&1)
  last=$(printf '%s\n' "$out" | tail -1)
  case "$last" in
    all*passed) echo "  $last" ;;
    *) printf '%s\n' "$out" | grep -v '^ok ' ; fail=1 ;;
  esac
}
# Apps Script may load the files in any order, so both orders have to pass.
for ORDER in "Builders.gs Code.gs" "Code.gs Builders.gs"; do
  set -- $ORDER
  cat "$A/$1" "$A/$2" > "$OUT/launcher.js"
  echo "$ORDER"
  suite "$OUT/launcher.js" "$T/pure_builders_test.js"
  suite "$OUT/launcher.js" "$T/gas_mock.js" "$T/load_code_test.js" "$T/flow_test.js"
  suite "$OUT/launcher.js" "$T/gas_mock.js" "$T/flow_linked_test.js"
done
exit $fail
