# 구역별 매물 엑셀 → 구글 시트 이전 전 정리 스크립트 (2026.12.09)
# 실행: python3 -I 엑셀_정리_스크립트.py 원본.xlsx 정리본.xlsx 정리내역.txt
# 행 번호가 박힌 처리(서계 54행 · 청파2 51행)는 2026.12 원본 기준이다. 원본이 바뀌면 다시 확인할 것.
# 2026.12.09 추가: 5) 추정감평 식 1.5배 · 3.3058 통일, 6) 번호 없는 매물에 매물번호 붙이기(RUN_DATE 고정)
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

# 5) 추정감평(T열) 식 통일: 공시지가 × 3.3058 × 대지(평) × 1.5 + 주택가격
#    1.5배 식의 다른 모양, 1.0배 식, 1.25배 식만 바꾼다. 값 직접 입력 · 그 밖의 식은 그대로 둔다.
#    (매물이 아직 없는 예비 행에 미리 들어 있는 식도 같이 바꾼다)
def header_row(ws):
    hr = 0
    for r in range(1, min(ws.max_row, 80) + 1):
        if str(ws.cell(r, 4).value or '').strip() == '매물번호' and str(ws.cell(r, 7).value or '').strip() == '지번': hr = r
    return hr
CONVERT = {
    '=R*3.3025*1.5*L+S': '1.5배(3.3025)', '=L*3.3058*R*1.5+S': '1.5배(순서만 다름)', '=(R*3.3025*L*1.5)+S': '1.5배(3.3025)',
    '=R*3.3058*L+S': '1.0배', '=R*3.3025*1*L+S': '1.0배', '=R*3.3025*L+S': '1.0배',
    '=R*L*3.3058*1.25+S': '1.25배',
}
tcnt = collections.Counter(); tsheet = collections.defaultdict(list); kept = []
for ws in wb.worksheets:
    if ws.title == '구역리스트': continue
    hr = header_row(ws)
    if not hr or str(ws.cell(hr, 20).value or '').strip() != '추정감평': continue
    for r in range(hr + 1, ws.max_row + 1):
        t = ws.cell(r, 20).value
        if not (isinstance(t, str) and t.startswith('=')): continue
        f = t.replace(' ', '')
        refs = set(re.findall(r'[A-Z]+(\d+)', f))
        norm = re.sub(r'([A-Z]+)\d+', r'\1', f)
        listing = not empty(ws.cell(r, 9).value) and not empty(ws.cell(r, 14).value)
        if norm in CONVERT and refs == {str(r)}:
            k = CONVERT[norm] + (' · 매물' if listing else ' · 예비 행')
            ws.cell(r, 20).value = f'=R{r}*3.3058*L{r}*1.5+S{r}'
            tcnt[k] += 1; tsheet[ws.title].append(r)
        elif norm != '=R*3.3058*L*1.5+S' and listing:
            kept.append(f"'{ws.title}' {r}행 {t}")
note("추정감평 식 통일(→ =R*3.3058*L*1.5+S):", dict(tcnt))
for k, v in tsheet.items():
    note(f"  {k}: {len(v)}행 ({v[0]}~{v[-1]})")
note(f"추정감평 식 그대로 둔 매물(그 밖의 식) {len(kept)}행 —", " / ".join(kept))

# 6) 구역 · 매매가는 있는데 매물번호가 없는 매물에 번호를 붙인다.
#    D열에 날짜가 있으면 그 날짜로, 없으면 번호 붙인 날(RUN_DATE)로. 시각 자리는 0000+순번으로 구분한다.
RUN_DATE = '261209'
used = set()
for ws in wb.worksheets:
    for r in range(1, ws.max_row + 1):
        d = ws.cell(r, 4).value
        if isinstance(d, str) and re.match(r'^M\d{6}', d.strip()): used.add(d.strip())
seq = collections.Counter(); given = []
def new_id(ymd):
    while True:
        seq[ymd] += 1
        cand = f"M{ymd} {seq[ymd]:06d}"
        if cand not in used:
            used.add(cand); return cand
for ws in wb.worksheets:
    if ws.title in ('구역리스트', '구역명>진행'): continue
    hr = header_row(ws)
    if not hr: continue
    for r in range(hr + 1, ws.max_row + 1):
        if empty(ws.cell(r, 9).value) or empty(ws.cell(r, 14).value): continue
        cell = ws.cell(r, 4); d = cell.value
        if isinstance(d, str) and re.match(r'^M\d{6}', d.strip()): continue
        if hasattr(d, 'year'):
            nid = new_id(d.strftime('%y%m%d')); how = f"D열 날짜 {d:%Y-%m-%d}로"
        else:
            nid = new_id(RUN_DATE); how = '날짜 없음 → 번호 붙인 날' + ('' if empty(d) else f" (D열에 있던 {d} 지움)")
        cell.value = nid; cell.number_format = 'General'
        given.append(f"'{ws.title}' {r}행 → {nid} [{str(ws.cell(r, 3).value or '').strip() or '-'}] {how}")
note(f"매물번호 새로 붙임: {len(given)}행 ([ ]는 C열 구분)")
for g in given: note("  " + g)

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
