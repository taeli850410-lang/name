# 금지 표현 검사 (원고 PDF/DOCX 텍스트, 그림 스크립트 등 아무 텍스트 파일)
# 사용: python3 -I check_words.py <파일> ... [--allow 급매]
#  - '급매'는 대표님이 사실이라고 확인한 매물에만 허용(--allow 급매)
import sys, re, subprocess, zipfile
BANNED = ["무조건", "100%", "확정", "대박", "폭등", "최고", "최저가", "확실한 수익", "놓치면 후회", "지금 안 사면", "급매"]
args = sys.argv[1:]; allow = set()
if "--allow" in args:
    i = args.index("--allow"); allow = set(args[i + 1].split(",")); args = args[:i] + args[i + 2:]
def text_of(fn):
    if fn.endswith(".pdf"): return subprocess.run(["pdftotext", "-layout", fn, "-"], capture_output=True, text=True).stdout
    if fn.endswith(".docx"): return re.sub(r"<[^>]+>", "", zipfile.ZipFile(fn).read("word/document.xml").decode("utf-8"))
    return open(fn, encoding="utf-8").read()
bad = 0
for fn in args:
    tx = text_of(fn)
    for w in BANNED:
        if w in allow: continue
        for m in re.finditer(re.escape(w), tx):
            ctx = tx[max(0, m.start() - 20): m.end() + 20].replace("\n", " ")
            if w == "100%":  # 코드·CSS 값(-100%, 5%,100%, width:100% 등)은 제외하고 한글 문장 속 100%만 잡음
                prev = tx[m.start() - 1] if m.start() else " "
                near = tx[max(0, m.start() - 8): m.end() + 8]
                if prev in "-,.:(0123456789" or not re.search(r"[가-힣]", near) or re.search(r"[;{}]|gradient|transparent", near): continue
            print(f"[{fn}] '{w}' … {ctx}"); bad += 1
print("금지 표현 없음" if not bad else f"금지 표현 {bad}건 — 고쳐 주세요")
