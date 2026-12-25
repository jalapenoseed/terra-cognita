#!/bin/bash
# what gets published: the game without its test pages, binaries gzipped and wrapped as scripts
cd "$(dirname "$0")/.." && rm -rf dist && cp -r game dist && rm -f dist/view.html dist/js/people_test.js
sed -i 's/const PACKED = false;/const PACKED = true;/' dist/js/clay.js
for f in dist/people/*.bin dist/ao/*.bin; do { printf 'export default "'; gzip -9nc "$f" | base64 -w0; printf '";\n'; } > "${f%.bin}.js"; rm "$f"; done
du -sh dist; find dist -type f | wc -l; ls dist/ao dist/people | grep -c js
