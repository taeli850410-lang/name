#!/usr/bin/env bash
# 스킬이 쓰는 외부 파일을 .cache 에 받습니다 (저장소에는 올리지 않음). npm 레지스트리만 있으면 됩니다.
#  - three.js 0.149 (3D 지도) · 나눔손글씨 다시시작해(OFL, 소제목) · 귀염발랄체(급매 스티커, 부분 글꼴)
set -euo pipefail
SKILL="$(cd "$(dirname "$0")/.." && pwd)"; C="$SKILL/.cache"; mkdir -p "$C"; cd "$C"
if [ ! -f three/package/build/three.min.js ]; then
  mkdir -p three && (cd three && npm pack three@0.149.0 --silent >/dev/null && tar xzf three-0.149.0.tgz && rm three-0.149.0.tgz)
fi
if [ ! -f dasi-sijaghae.ttf ]; then
  npm pack @kfonts/nanum-handwritting-dasi-sijaghae@0.2.0 --silent >/dev/null
  mkdir -p x && tar xzf kfonts-nanum-handwritting-dasi-sijaghae-0.2.0.tgz -C x && cp x/package/src/dasi-sijaghae.ttf . && rm -rf x kfonts-*.tgz
fi
if [ ! -f sell.ttf ]; then
  npm pack @noonnu/insungit-cutelivelyjisu@0.1.0 --silent >/dev/null || true
  if ls noonnu-insungit-cutelivelyjisu-*.tgz >/dev/null 2>&1; then
    mkdir -p y && tar xzf noonnu-insungit-cutelivelyjisu-*.tgz -C y
    src=$(find y \( -iname "*.ttf" -o -iname "*.otf" -o -iname "*.woff2" -o -iname "*.woff" \) | head -1)
    python3 -I - "$src" sell.ttf <<'PY' || echo "급매 스티커 글꼴 만들기 실패 → 프리텐다드로 대신합니다"
import sys
from fontTools.ttLib import TTFont
from fontTools import subset
f = TTFont(sys.argv[1]); o = subset.Options(); o.flavor = None; o.notdef_outline = True; o.layout_features = ["*"]
s = subset.Subsetter(o); s.populate(text="매도 문의도 환영!급매·0123456789억만원지금"); s.subset(f); f.flavor = None; f.save(sys.argv[2])
PY
    rm -rf y noonnu-insungit-cutelivelyjisu-*.tgz
  fi
fi
ls -la "$C" | sed -n '1,20p'
