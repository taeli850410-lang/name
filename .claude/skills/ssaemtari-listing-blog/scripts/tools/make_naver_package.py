# 네이버 임시저장 패키지 만들기: 붙여넣기 HTML 2종 + 사진 + 안내 + Claude 지시문 → 폴더와 zip
# 사용: python3 -I make_naver_package.py --docx <원고.docx> --images <JPG폴더> --out <출력폴더> --name <패키지이름> [--checks <확인할것.txt>]
import argparse, base64, os, re, shutil, subprocess, sys, zipfile
HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(os.path.dirname(HERE))
ap = argparse.ArgumentParser()
ap.add_argument("--docx", required=True); ap.add_argument("--images", required=True)
ap.add_argument("--out", required=True); ap.add_argument("--name", required=True); ap.add_argument("--checks")
a = ap.parse_args()
pkg = os.path.join(a.out, a.name)
shutil.rmtree(pkg, ignore_errors=True); os.makedirs(os.path.join(pkg, "사진"))
for f in sorted(os.listdir(a.images)):
    if f.lower().endswith(".jpg"): shutil.copy(os.path.join(a.images, f), os.path.join(pkg, "사진", f))
html = os.path.join(pkg, "naver_붙여넣기.html")
r = subprocess.run([sys.executable, "-I", os.path.join(HERE, "docx2naver.py"), a.docx, html], capture_output=True, text=True)
print(r.stdout.strip()); r.returncode and sys.exit(r.stderr)
title = re.search(r"^title: (.*)$", r.stdout, re.M).group(1)
s = open(html, encoding="utf-8").read()
missing = []
def inline(m):
    f = m.group(1); p = os.path.join(pkg, "사진", f)
    if not os.path.exists(p): missing.append(f); return m.group(0)
    return f'<p style="text-align:center"><img src="data:image/jpeg;base64,{base64.b64encode(open(p, "rb").read()).decode()}" alt="{f}" style="width:100%;max-width:720px"></p>'
s2 = re.sub(r'<div class="photo" data-file="([^"]+)">.*?</div>', inline, s)
s2 = s2.replace("③ 분홍 [사진] 줄 자리에 같은 번호 사진 넣기", "③ 사진이 같이 붙지 않으면 '사진 자리 표시' 파일을 쓰세요")
open(os.path.join(pkg, "naver_붙여넣기_사진포함(시험).html"), "w", encoding="utf-8").write(s2)
checks = ""
if a.checks and os.path.exists(a.checks):
    checks = "\n■ 올리기 전 확인\n" + "".join(f"- {l.strip()}\n" for l in open(a.checks, encoding="utf-8") if l.strip())
for fn in ("1_안내.txt", "2_Claude_지시문.txt"):
    t = open(os.path.join(SKILL, "assets", "naver", fn), encoding="utf-8").read()
    open(os.path.join(pkg, fn), "w", encoding="utf-8").write(t.replace("{{제목}}", title).replace("{{확인할것}}", checks))
z = os.path.join(a.out, a.name + ".zip")
with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
    for root, _, files in os.walk(pkg):
        for f in files:
            full = os.path.join(root, f); zf.write(full, os.path.relpath(full, a.out))
print("package:", pkg, "| zip MB:", round(os.path.getsize(z) / 1048576, 2), "| 빠진 사진:", missing or "없음")
