// ── 쌤태리_매물DB · Apps Script ──────────────────────────────
// 원본 탭이 아닌 곳. 매물 표가 없는 탭은 건너뛴다.
const SKIP = ['구역리스트', '구역명>진행', '설정', '매물DB', '실거래DB', '체결매칭'];

// 매물 표 머리글 행 찾기: D열 '매물번호' · G열 '지번'이 있는 행 중 가장 아래(조회 카드 아래 표)
function findHeaderRow_(sh) {
  const n = Math.min(sh.getLastRow(), 80);
  if (n < 1) return 0;
  const d = sh.getRange(1, 4, n, 4).getValues(); // D~G
  let found = 0;
  for (let i = 0; i < n; i++) {
    if (String(d[i][0]).trim() === '매물번호' && String(d[i][3]).trim() === '지번') found = i + 1;
  }
  return found;
}

// 구역(I열)을 입력하면 매물번호(D열)를 한 번만 고정해서 적는다. 형식: M260810 143058
function onEdit(e) {
  const sh = e.range.getSheet();
  if (SKIP.includes(sh.getName())) return;
  if (e.range.getColumn() !== 9 || e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1) return;
  if (e.value === undefined || e.value === '') return;
  const row = e.range.getRow();
  const h = findHeaderRow_(sh);
  if (!h || row <= h) return;
  const idCell = sh.getRange(row, 4);
  if (idCell.getFormula() === '' && idCell.getValue() !== '') return; // 이미 고정된 번호는 그대로
  idCell.setValue('M' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyMMdd HHmmss'));
}

// 구역별 탭의 매물 표를 '매물DB' 한 표로 다시 만든다. 상태 열은 매물번호 기준으로 이어받는다.
// 처음 들어오는 매물의 상태: C열 구분이 완료·중복·보류면 그 말 그대로, 아니면 '판매중'.
// 건물(동·호수) · 중개업소 열은 DB에 옮기지 않는다.
function firstStatus_(gubun) {
  const g = String(gubun).trim();
  return ['완료', '중복', '보류'].includes(g) ? g : '판매중';
}
function rebuildListingDB() {
  const ss = SpreadsheetApp.getActive();
  const head = ['구역', '매물번호', '등록일', '지번', '매물종류', '사용승인', '대지(평)', '전용(평)', '매매가', '보증금',
    '초투', '공시지가', '주택가격', '추정감평', '프리미엄', '분양가', '총투자금', '상태', '출처시트', '출처행'];
  const db = ss.getSheetByName('매물DB') || ss.insertSheet('매물DB');
  const prev = {};
  if (db.getLastRow() > 1) {
    db.getRange(2, 1, db.getLastRow() - 1, head.length).getValues().forEach(r => { prev[r[1]] = r[17]; });
  }
  const out = [];
  ss.getSheets().forEach(sh => {
    if (SKIP.includes(sh.getName())) return;
    const h = findHeaderRow_(sh);
    const last = sh.getLastRow();
    if (!h || last <= h) return;
    const v = sh.getRange(h + 1, 1, last - h, 23).getValues(); // A~W
    v.forEach((r, i) => {
      const id = String(r[3]).trim();
      if (!/^M\d{6}/.test(id) || r[13] === '') return;
      const ymd = id.slice(1, 7);
      const reg = '20' + ymd.slice(0, 2) + '-' + ymd.slice(2, 4) + '-' + ymd.slice(4, 6);
      out.push([r[8], id, reg, r[6], r[9], r[10], r[11], r[12], r[13], r[14],
        r[16], r[17], r[18], r[19], r[20], r[21], r[22], prev[id] || firstStatus_(r[2]), sh.getName(), h + 1 + i]);
    });
  });
  db.clearContents();
  db.getRange(1, 1, 1, head.length).setValues([head]);
  if (out.length) db.getRange(2, 1, out.length, head.length).setValues(out);
  SpreadsheetApp.getActive().toast('매물DB ' + out.length + '행을 다시 만들었습니다.');
}

// 시트를 열면 메뉴 추가
function onOpen() {
  SpreadsheetApp.getUi().createMenu('매물DB')
    .addItem('매물DB 다시 만들기', 'rebuildListingDB')
    .addToUi();
}
