#!/bin/bash
# Unit tests for the pure modules. Usage: tests/unit.sh   (from the repo root)
set -eo pipefail
cd "$(dirname "$0")/.."
# Expo only fills in keys written out in full, so process.env[name] would be empty in a store build.
if grep -rnE '^[^/]*process\.env\[' src App.js; then echo 'FAIL: write process.env.EXPO_PUBLIC_X in full'; exit 1; fi
mkdir -p tests/tmp
cp src/utils.js tests/utils-copy.mjs
cp src/merge.js tests/merge-copy.mjs
cp src/utils.js tests/tmp/utils.mjs
sed "s#from './utils'#from './utils.mjs'#" src/reminderPlan.js > tests/tmp/reminderPlan.mjs
cp src/healthMath.js tests/tmp/healthMath.mjs
sed -e "s#from './utils'#from './utils.mjs'#" -e "s#from './config'#from './config.mjs'#" src/coach.js > tests/tmp/coach.mjs
echo "export const SERVER_URL = '';" > tests/tmp/config.mjs
trap 'rm -rf tests/tmp tests/storePlans-copy.mjs tests/utils-copy.mjs tests/merge-copy.mjs' EXIT
TZ=Europe/Athens node tests/utils.test.mjs | tail -1
node tests/merge.test.mjs | tail -1
cp src/storePlans.js tests/tmp/storePlans.mjs
sed "s#'../src/storePlans.js'#'./tmp/storePlans.mjs'#" tests/storePlans.test.mjs > tests/storePlans-copy.mjs
node tests/storePlans-copy.mjs
node tests/deleteAccount.test.mjs
node tests/coachServer.test.mjs
TZ=Europe/Athens node tests/connected.test.mjs
cp src/lockRules.js tests/tmp/lockRules.mjs
node tests/lock.test.mjs
sed "s#from './utils'#from './utils.mjs'#" src/widgetPlan.js > tests/tmp/widgetPlan.mjs
TZ=Europe/Athens node tests/widget.test.mjs
TZ=America/New_York node tests/widget.test.mjs | tail -1
node tests/widget-near.test.mjs
node tests/reminders-local-time.test.mjs
