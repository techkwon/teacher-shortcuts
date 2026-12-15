#!/bin/zsh
cd "${0:A:h}" || exit 1
url=http://127.0.0.1:8765/
if /usr/bin/curl -fsS --max-time 2 --noproxy '*' "$url" 2>/dev/null | /usr/bin/grep -q 'name="install-key"'; then
  /usr/bin/open "$url"
elif command -v python3 >/dev/null && /usr/bin/xcode-select -p >/dev/null 2>&1; then
  python3 serve.py --open || /usr/bin/open "$PWD/site/index.html"
else
  /usr/bin/open "$PWD/site/index.html"
fi
