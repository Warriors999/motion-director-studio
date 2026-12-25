#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.local/node/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
node build.cjs
url="http://127.0.0.1:${PORT:-4178}/"
if curl -fsS --max-time 2 "$url" 2>/dev/null | grep -F 'id="orchestrator"' >/dev/null; then
  open "$url"
else
  node link.cjs --open
fi
