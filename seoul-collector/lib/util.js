'use strict';
// 여러 수집기가 같이 쓰는 작은 도구들.

// 서울 25개 자치구 → 시군구코드(5자리). 실거래 자료의 CGG_CD 와 같은 코드다.
const GU_CODES = {
  종로구: '11110', 중구: '11140', 용산구: '11170', 성동구: '11200', 광진구: '11215',
  동대문구: '11230', 중랑구: '11260', 성북구: '11290', 강북구: '11305', 도봉구: '11320',
  노원구: '11350', 은평구: '11380', 서대문구: '11410', 마포구: '11440', 양천구: '11470',
  강서구: '11500', 구로구: '11530', 금천구: '11545', 영등포구: '11560', 동작구: '11590',
  관악구: '11620', 서초구: '11650', 강남구: '11680', 송파구: '11710', 강동구: '11740',
};

// 한국 시간 기준 오늘 (YYYY-MM-DD). GitHub 서버는 UTC 라서 그대로 쓰면 하루가 밀린다.
function todayKst(now = Date.now()) {
  return new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// '20261207' · '2026-12-07 00:00:00.0' → '2026-12-07'. 알아볼 수 없으면 ''.
function toIsoDate(value) {
  const s = String(value ?? '').trim();
  let m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  return '';
}

// '0121' → '121', '0000' → '0', '' → ''
function stripZeros(value) {
  const s = String(value ?? '').trim();
  if (!/^\d+$/.test(s)) return s;
  return String(Number(s));
}

// 정보몽땅 대표지번 → 법정동·산 여부·본번·부번
//   '반포동 30-1' → { 법정동: '반포동', 산: '', 본번: '30', 부번: '1' }
//   '중계동 산104-3' → { 법정동: '중계동', 산: 'Y', 본번: '104', 부번: '3' }
//   '신림동 1515 일대' → 본번 1515, 부번 0
// 형식이 다르면 법정동만 채우고 번지는 비워 둔다 (원문은 따로 남긴다).
function parseJibun(text) {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  const m = s.match(/^(\S+?(?:동|가|로)\d*가?)\s*(산\s*)?(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) {
    const dong = (s.match(/^(\S+)/) || [])[1] || '';
    return { 법정동: dong, 산: '', 본번: '', 부번: '' };
  }
  return {
    법정동: m[1],
    산: m[2] ? 'Y' : '',
    본번: String(Number(m[3])),
    부번: m[4] ? String(Number(m[4])) : '0',
  };
}

function toNumber(value) {
  const s = String(value ?? '').replace(/[,건%\s]/g, '');
  if (s === '' || s === '-') return '';
  const n = Number(s);
  return Number.isFinite(n) ? n : '';
}

// 여러 열 기준으로 정렬하는 비교 함수. 숫자처럼 보이면 숫자로 비교한다.
function compareBy(keys) {
  return (a, b) => {
    for (const k of keys) {
      const x = a[k] ?? '';
      const y = b[k] ?? '';
      const nx = Number(x);
      const ny = Number(y);
      const bothNum = x !== '' && y !== '' && Number.isFinite(nx) && Number.isFinite(ny);
      const c = bothNum ? nx - ny : String(x).localeCompare(String(y), 'ko');
      if (c !== 0) return c;
    }
    return 0;
  };
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

// GitHub Actions 실행 화면의 요약 칸에 글을 남긴다 (로컬에서는 아무 일도 안 한다).
function writeSummary(markdown) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  require('fs').appendFileSync(file, `${markdown}\n`);
}

module.exports = {
  GU_CODES, todayKst, addDays, toIsoDate, stripZeros, parseJibun, toNumber, compareBy, parseArgs, writeSummary,
};
