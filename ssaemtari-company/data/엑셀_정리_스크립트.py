# 구역별 매물 엑셀 → 구글 시트 이전 전 정리 스크립트 (2026.12.09)
# 실행: python3 -I 엑셀_정리_스크립트.py 원본.xlsx 정리본.xlsx 정리내역.txt
# 행 번호가 박힌 처리(서계 54행 · 청파2 51행)는 2026.12 원본 기준이다. 원본이 바뀌면 다시 확인할 것.
import sys, re, collections, openpyxl
src, dst, log = sys.argv[1], sys.argv[2], sys.argv[3]
wb = openpyxl.load_workbook(src, data_only=False)
wv = openpyxl.load_workbook(src, data_only=True)
L = []  # 처리 내역
def note(*a): L.append(" ".join(str(x) for x in a))
NOW_RE = re.compile(r'NOW\(')
empty = lambda v: v is None or (isinstance(v, str) and v.strip() == '')

# 1) NOW() 매물번호 수식 처리
cnt = collections.Counter()
for ws in wb.worksheets:
    for r in range(1, ws.max_row + 1):
        d = ws.cell(r, 4)
        if not (isinstance(d.value, str) and d.value.startswith('=') and NOW_RE.search(d.value)): continue
        i = ws.cell(r, 9).value; n = ws.cell(r, 14).value
        if empty(i) and empty(n):
            d.value = None; cnt['빈 행 수식 삭제'] += 1
        elif isinstance(i, str) and i.strip() == 'excel' and empty(n):
            d.value = None; ws.cell(r, 9).value = None; cnt['테스트 행 정리'] += 1
            note(f"테스트 행 정리: '{ws.title}' {r}행 (구역 'excel' · 번호 수식 삭제)")
        elif empty(i):
            d.value = None; cnt['구역 없는 매물: 번호 수식 삭제'] += 1
            note(f"구역 입력 필요: '{ws.title}' {r}행 — 지번 {ws.cell(r,7).value} · 매매가 {wv[ws.title].cell(r,14).value} (매물번호 없음)")
        else:
            cached = wv[ws.title].cell(r, 4).value
            d.value = cached; cnt['수식 → 값 고정'] += 1
            note(f"번호 고정: '{ws.title}' {r}행 → {cached}")
note("NOW() 수식 처리:", dict(cnt))

# 1-2) 값으로 된 테스트 행(구역 칸 'test'/'excel', 매매가 없음): 번호와 구역 칸 비움
for ws in wb.worksheets:
    for r in range(1, ws.max_row + 1):
        i = ws.cell(r, 9).value
        if isinstance(i, str) and i.strip().lower() in ('test', 'excel') and empty(ws.cell(r, 14).value):
            d = ws.cell(r, 4)
            if not (isinstance(d.value, str) and d.value.startswith('=')):
                note(f"테스트 행 정리: '{ws.title}' {r}행 (구역 '{i}' · 번호 {d.value} 비움)")
                d.value = None; ws.cell(r, 9).value = None

# 2) 개운산마을 매물 복사 행(M260311 124156): 템플릿 시트('구역명>진행')만 남기고 비움(수식은 남김)
KEEP = {'구역명>진행'}
cleared = []
for ws in wb.worksheets:
    if ws.title in KEEP: continue
    for r in range(1, ws.max_row + 1):
        if str(ws.cell(r, 4).value or '').strip() == 'M260311 124156':
            for c in range(1, 24):
                cell = ws.cell(r, c)
                if not (isinstance(cell.value, str) and cell.value.startswith('=')):
                    cell.value = None
            cleared.append(f"{ws.title}:{r}")
note(f"복사 행 비움(M260311 124156, 개운산마을 매물): {len(cleared)}곳 —", ", ".join(cleared))

# 3) 서로 다른 매물인데 번호가 같은 경우: 두 번째에 -2
for sheet, r, old in [('서계(신통>', 54, 'M260516 173013'), ('청파2(신통>정비구역', 51, 'M260602 12253')]:
    c = wb[sheet].cell(r, 4)
    assert str(c.value).strip() == old, (sheet, r, c.value)
    c.value = old + '-2'
    note(f"번호 분리: '{sheet}' {r}행 {old} → {old}-2")

# 4) 쓰이지 않는 이름 정의 삭제
for name in list(wb.defined_names.keys()):
    if 'dpnews' in name:
        del wb.defined_names[name]; note("이름 정의 삭제:", name)

# 참고: 추정감평(T열) 식 모양 집계
pat = collections.Counter()
for ws in wb.worksheets:
    for r in range(1, ws.max_row + 1):
        t = ws.cell(r, 20).value
        if isinstance(t, str) and t.startswith('=') and not empty(ws.cell(r, 14).value):
            pat[re.sub(r'\d+', '#', re.sub(r'\$?[A-Z]{1,2}\$?\d+', lambda m: m.group(0).rstrip('0123456789').replace('$',''), t))] += 1
note("추정감평 식 모양(매물 행):", pat.most_common(8))

wb.save(dst)
open(log, 'w', encoding='utf-8').write("\n".join(L) + "\n")
print("\n".join(L))
