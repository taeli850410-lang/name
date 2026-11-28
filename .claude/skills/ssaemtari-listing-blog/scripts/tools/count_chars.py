# 원고 분량·표현 점검: 본문(제목·날짜 줄·해시태그 제외)과 표 글자 수(공백 제외), 지정 낱말 개수
# 사용: python3 -I count_chars.py <문서.docx> [세어 볼 낱말 ...]
import sys, zipfile, re
import xml.etree.ElementTree as ET
W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
root = ET.fromstring(zipfile.ZipFile(sys.argv[1]).read("word/document.xml"))
body = root.find(W + "body"); paras, tables = [], []
for el in body:
    if el.tag == W + "p":
        t = "".join(n.text or "" for n in el.iter(W + "t"))
        if t.strip(): paras.append(t)
    elif el.tag == W + "tbl":
        for p in el.iter(W + "p"):
            t = "".join(n.text or "" for n in p.iter(W + "t"))
            if t.strip(): tables.append(t)
ns = lambda s: len(re.sub(r"\s", "", s))
bp = [p for p in paras[2:] if not p.startswith("#")]
b, t = sum(ns(p) for p in bp), sum(ns(x) for x in tables)
print(f"본문 {b}자 | 표 {t}자 | 합계 {b + t}자 (공백 제외, 목표 2,000~3,000)")
alltext = "\n".join(paras + tables)
for w in sys.argv[2:]:
    print(f"  '{w}': {alltext.count(w)}회")
