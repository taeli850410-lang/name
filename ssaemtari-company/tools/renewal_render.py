#!/usr/bin/env python3
"""리뉴얼 1회용 변환 스크립트 (2026-12-06).

docs/reference/index_before_renewal.html 의 BUILD 구간을 그대로 떼어
tools/templates/index.template.html 에 끼워 public/index.html 을 만든다.

※ 리뉴얼 뒤에는 public/index.html 이 정본이다. build_landing.py 는 그 파일의
  BUILD 구간만 다시 쓰면 된다. 이 스크립트를 다시 돌리면 index.html 의
  BUILD 밖 수정이 템플릿 내용으로 덮어써지니 주의한다.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE_URL = (sys.argv[1] if len(sys.argv) > 1 else "https://name-ssaemtari-company.vercel.app").rstrip("/")

src = (ROOT / "docs/reference/index_before_renewal.html").read_text(encoding="utf-8")
tpl = (ROOT / "tools/templates/index.template.html").read_text(encoding="utf-8")
footer = (ROOT / "tools/templates/footer.html").read_text(encoding="utf-8")

names = ["SERVICE-CARDS", "EDU-STRIP", "PRICING", "FAQ-FILTERS", "FAQ-LIST", "FORM-OPTIONS"]
for n in names:
    m = re.search(rf"<!-- BUILD:{n}:START -->.*?<!-- BUILD:{n}:END -->", src, re.S)
    if not m:
        sys.exit(f"BUILD:{n} 구간을 찾지 못했습니다")
    block = m.group(0)
    # 내부 메모성 [확인 필요] 표기는 칩 모양으로만 바꾼다(글자는 유지)
    tpl = tpl.replace("{{BUILD:%s}}" % n, block)

tpl = tpl.replace("{{FOOTER}}", footer).replace("{{SITE_URL}}", SITE_URL)
left = re.findall(r"\{\{[A-Z:_-]+\}\}", tpl)
if left:
    sys.exit(f"남은 자리표시: {left}")
(ROOT / "public/index.html").write_text(tpl, encoding="utf-8")
print("public/index.html", len(tpl.encode()), "bytes")
