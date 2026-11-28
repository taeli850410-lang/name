# DOCX(쌤태리 블로그 원고) → 네이버 스마트에디터 붙여넣기용 HTML
# 사용: python3 -I docx2naver.py <원고.docx> <출력.html>
import sys, zipfile, html, re
import xml.etree.ElementTree as ET
SRC, OUT = sys.argv[1], sys.argv[2]
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
A = "{http://schemas.openxmlformats.org/drawingml/2006/main}"
WP = "{http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
z = zipfile.ZipFile(SRC)
doc = ET.fromstring(z.read("word/document.xml"))
rels = {}
try:
    for r in ET.fromstring(z.read("word/_rels/document.xml.rels")):
        rels[r.get("Id")] = r.get("Target")
except KeyError:
    pass
FONTMAP = {"Nanum DaSiSiJagHae": "'나눔손글씨 다시시작해','Nanum DaSiSiJagHae',cursive", "NanumSquare": "'나눔스퀘어','NanumSquare',sans-serif"}
img_no = [0]
def run_html(r):
    out = []
    rpr = r.find(W + "rPr")
    st, b = [], False
    if rpr is not None:
        if rpr.find(W + "b") is not None: b = True
        c = rpr.find(W + "color")
        if c is not None and c.get(W + "val") not in (None, "auto"): st.append(f"color:#{c.get(W + 'val')}")
        sh = rpr.find(W + "shd")
        if sh is not None and sh.get(W + "fill") not in (None, "auto"): st.append(f"background-color:#{sh.get(W + 'fill')}")
        sz = rpr.find(W + "sz")
        if sz is not None: st.append(f"font-size:{int(sz.get(W + 'val')) / 2:g}pt")
        f = rpr.find(W + "rFonts")
        if f is not None and f.get(W + "ascii") in FONTMAP: st.append("font-family:" + FONTMAP[f.get(W + "ascii")])
    for ch in r:
        if ch.tag == W + "t":
            t = html.escape(ch.text or "")
            if t:
                t = f"<b>{t}</b>" if b else t
                out.append(f'<span style="{";".join(st)}">{t}</span>' if st else t)
        elif ch.tag == W + "br":
            out.append("<br>")
        elif ch.tag == W + "drawing":
            dp = ch.find(".//" + WP + "docPr")
            name = dp.get("name") if dp is not None else ""
            img_no[0] += 1
            out.append(f'</p><div class="photo" data-file="{html.escape(name)}">📷 [사진 {img_no[0]:02d}] {html.escape(name)} — 이 줄을 지우고 이 사진을 넣으세요</div><p style="text-align:center">')
    return "".join(out)
def para_html(p):
    ppr = p.find(W + "pPr")
    align = "left"
    if ppr is not None:
        jc = ppr.find(W + "jc")
        if jc is not None: align = {"center": "center", "right": "right", "both": "justify"}.get(jc.get(W + "val"), "left")
    parts = []
    for ch in p:
        if ch.tag == W + "r":
            parts.append(run_html(ch))
        elif ch.tag == W + "hyperlink":
            href = rels.get(ch.get(R + "id"), "#")
            inner = "".join(run_html(r) for r in ch.findall(W + "r"))
            parts.append(f'<a href="{html.escape(href)}">{inner}</a>')
    body = "".join(parts)
    border = ""
    if ppr is not None and ppr.find(W + "pBdr") is not None:
        return '<hr>'
    if not re.sub(r"<[^>]+>", "", body).strip() and "photo" not in body:
        return '<p style="text-align:center"><br></p>'
    return f'<p style="text-align:{align}">{body}</p>'
def table_html(t):
    rows = []
    for tr in t.findall(W + "tr"):
        cells = []
        for tc in tr.findall(W + "tc"):
            tcpr = tc.find(W + "tcPr"); st = ["border:1px solid #cfcfcf", "padding:6px 8px"]
            if tcpr is not None:
                sh = tcpr.find(W + "shd")
                if sh is not None and sh.get(W + "fill") not in (None, "auto"): st.append(f"background-color:#{sh.get(W + 'fill')}")
            inner = "".join(para_html(p).replace('<p style="text-align:', '<p style="margin:0;text-align:') for p in tc.findall(W + "p"))
            cells.append(f'<td style="{";".join(st)}">{inner}</td>')
        rows.append("<tr>" + "".join(cells) + "</tr>")
    return '<table style="border-collapse:collapse;margin:0 auto">' + "".join(rows) + "</table><p><br></p>"
body = doc.find(W + "body")
blocks = []
for el in body:
    if el.tag == W + "p": blocks.append(para_html(el))
    elif el.tag == W + "tbl": blocks.append(table_html(el))
# 첫 문단 = 제목, 나머지 = 본문
title = re.sub(r"<[^>]+>", "", blocks[0]).strip()
content = "\n".join(blocks[1:]).replace('<p style="text-align:center"></p>', "")
page = f"""<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>네이버 붙여넣기용 원고</title>
<style>
:root {{ --ink:#23264A; --line:#DADEFB; --accent:#5468E8; }}
body {{ margin:0; background:#F3F4FB; color:#333; font-family:'나눔스퀘어','NanumSquare','Malgun Gothic',sans-serif; }}
.bar {{ position:sticky; top:0; z-index:9; background:#fff; border-bottom:2px solid var(--line); padding:14px 16px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }}
.bar b {{ color:var(--ink); font-size:17px; }} .bar span {{ color:#6A6F95; font-size:14px; }}
button {{ font:inherit; font-weight:800; border:0; border-radius:999px; padding:10px 18px; background:var(--accent); color:#fff; cursor:pointer; }}
button.alt {{ background:#E8608C; }}
.wrap {{ max-width:760px; margin:18px auto 60px; padding:0 16px; }}
.title {{ background:#fff; border:2px solid var(--line); border-radius:16px; padding:14px 16px; font-size:20px; font-weight:800; color:#111; margin-bottom:14px; }}
#post {{ background:#fff; border:2px solid var(--line); border-radius:16px; padding:24px 18px; line-height:1.9; font-size:15px; }}
#post p {{ margin:0 0 14px; }}
#post .photo {{ margin:10px auto 18px; padding:14px; border:2px dashed #E8608C; border-radius:12px; background:#FFF1F7; color:#B83266; font-weight:800; text-align:center; }}
#post table {{ font-size:13px; }}
.ok {{ color:#1F7A5C; font-weight:800; }}
</style></head><body>
<div class="bar"><b>네이버 블로그 붙여넣기용 원고</b><span>① 제목 복사 → 제목 칸 ② 본문 복사 → 본문 칸 ③ 분홍 [사진] 줄 자리에 같은 번호 사진 넣기 ④ 오른쪽 위 '저장'(임시저장)</span>
<button onclick="copyIt('t')">제목 복사</button><button class="alt" onclick="copyIt('post')">본문 복사</button><span id="msg"></span></div>
<div class="wrap"><div class="title" id="t">{html.escape(title)}</div><div id="post">
{content}
</div></div>
<script>
function copyIt(id) {{
  const el = document.getElementById(id); const sel = window.getSelection(); const r = document.createRange();
  r.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(r);
  let ok = false; try {{ ok = document.execCommand('copy'); }} catch (e) {{}}
  sel.removeAllRanges();
  document.getElementById('msg').innerHTML = ok ? '<span class="ok">복사됐습니다. 네이버 글쓰기 화면에 붙여넣으세요(Ctrl+V).</span>' : '자동 복사가 막혔습니다. 내용을 드래그해서 복사해 주세요.';
}}
</script></body></html>"""
open(OUT, "w", encoding="utf-8").write(page)
print("title:", title)
print("photos:", img_no[0], "| html KB:", len(page.encode()) // 1024)
