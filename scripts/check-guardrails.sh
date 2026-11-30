#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
npm test
npm run lint
npm pack --dry-run
