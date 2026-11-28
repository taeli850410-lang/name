#!/usr/bin/env bash
# 그림 PNG(1080px·2배) → 블로그용 JPG(가로 1440px · 품질 85) 내보내기 + 5MB 확인
# 사용: export_jpg.sh <PNG폴더> <JPG폴더> "cover:01_표지" "card:02_매물카드" ...
set -euo pipefail
src=$1; dst=$2; shift 2
mkdir -p "$dst"
for pair in "$@"; do
  s=${pair%%:*}; d=${pair##*:}
  convert "$src/$s.png" -resize 1440x -strip -quality 85 -sampling-factor 4:4:4 -interlace JPEG "$dst/$d.jpg"
done
total=$(du -cb "$dst"/*.jpg | tail -1 | cut -f1)
echo "그림 $(ls "$dst"/*.jpg | wc -l)장 · 합계 $((total / 1024))KB"
[ "$total" -lt 5242880 ] || echo "⚠ 5MB를 넘습니다 — 품질을 80으로 낮추거나 그림 수를 줄이세요"
