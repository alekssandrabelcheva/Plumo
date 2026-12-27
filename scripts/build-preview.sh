#!/bin/bash
# Builds the web preview as a self-contained page (relative paths, flat fonts) in ./preview-web.
# Usage: scripts/build-preview.sh   (run from the repo root)
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
W="$ROOT/preview-web"
cd "$ROOT" && rm -rf "$W"
EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 CI=1 npx expo export --platform web --output-dir "$W" >/dev/null 2>&1
cd "$W" && mkdir -p fonts js && mv _expo/static/js/web/index-*.js js/app.js
for f in $(find assets -name '*.ttf'); do n=$(basename $f | sed -E 's/\.[0-9a-f]{32}\.ttf$/.ttf/'); mv $f fonts/$n; sed -i "s#\"/$f\"#\"./fonts/$n\"#g" js/app.js; done
rm -rf assets _expo metadata.json
W="$W" python3 - <<'PY'
import os, re
p = os.path.join(os.environ['W'], 'index.html'); s = open(p).read()
s = re.sub(r'<title>.*?</title>', '<title>Plumo</title>', s)
s = s.replace('href="/favicon.ico"', 'href="./favicon.ico"')
s = re.sub(r'src="/_expo/static/js/web/index-[0-9a-f]+\.js"', 'src="./js/app.js"', s)
s = s.replace('''      #root {
        display: flex;
        height: 100%;
        flex: 1;
      }''', '''      #root { display: flex; height: 100%; flex: 1; max-width: 440px; margin: 0 auto; }
      @media (min-width: 520px) { body { background: #f1ebe5; } #root { box-shadow: 0 0 0 0.5px #e4dbd3; } }
      @media (min-width: 520px) and (prefers-color-scheme: dark) { body { background: #120e0d; } #root { box-shadow: 0 0 0 0.5px #2f2722; } }''')
open(p, 'w').write(s)
PY
echo "Built $W"
