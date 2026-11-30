#!/bin/bash
set -e
cd "$(dirname "$0")/.."
echo "=== guard: npm test ==="
npm test
echo "=== guard: single gate send ==="
c=$(grep -c "sendMessage" extensions/focus-loop/gate.ts)
if [ "$c" != "1" ]; then echo "FAIL: gate.ts sendMessage count=$c, want 1"; exit 1; fi
echo "gate send count ok: $c"
echo "=== guard: single package ==="
p=$(python3 -c "import json; j=json.load(open('/Users/sergii4/.pi/agent/settings.json')); print(len(j.get('packages',[])))")
echo "settings packages count: $p"
echo "=== guard: all ok ==="
