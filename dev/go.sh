#!/bin/bash
# 打包＋兩組截圖並行
python build.py >/dev/null && npm run -s build >/dev/null 2>&1; shift 0
for j in "$@"; do timeout 60 node shot.mjs "$j" "$S" & done; wait
