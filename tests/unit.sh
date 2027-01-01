#!/bin/bash
# Unit tests for the pure modules. Usage: tests/unit.sh   (from the repo root)
set -eo pipefail
cd "$(dirname "$0")/.."
mkdir -p tests/tmp
cp src/utils.js tests/utils-copy.mjs
cp src/merge.js tests/merge-copy.mjs
cp src/utils.js tests/tmp/utils.mjs
sed "s#from './utils'#from './utils.mjs'#" src/reminderPlan.js > tests/tmp/reminderPlan.mjs
cp src/healthMath.js tests/tmp/healthMath.mjs
sed -e "s#from './utils'#from './utils.mjs'#" -e "s#from './config'#from './config.mjs'#" src/coach.js > tests/tmp/coach.mjs
echo "export const SERVER_URL = '';" > tests/tmp/config.mjs
trap 'rm -rf tests/tmp tests/utils-copy.mjs tests/merge-copy.mjs' EXIT
TZ=Europe/Athens node tests/utils.test.mjs | tail -1
node tests/merge.test.mjs | tail -1
TZ=Europe/Athens node tests/connected.test.mjs
