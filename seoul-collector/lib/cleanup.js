'use strict';
// 정비사업 정보몽땅(cleanup.seoul.go.kr) 사업장검색 목록 읽기.
//
// 오픈API 가 없어서 화면이 쓰는 요청을 그대로 보낸다.
//   POST /cleanup/bsnssttus/lscrMainIndx.do   cpage=<페이지번호>
// 자치구를 지정하지 않으면 서울 전체가 나오고, 한 페이지에 10곳씩이다.
// (2026-12-09 확인: 전체 1,198곳 — 추진주체구성전 119 / 추진위원회 219 / 조합 806 / 조합청산 54)
// 화면의 엑셀다운로드 버튼은 같은 검색 조건을 /cleanup/bsnssttus/lsubBsnsSttusExcel.do 로 보낸다.
// 엑셀 파일을 풀려면 외부 라이브러리가 필요해서 여기서는 목록 화면(약 120페이지)을 읽는다.
//
// 표의 칸 순서가 바뀌어도 읽히도록 머리글 이름으로 칸을 찾는다.
// 꼭 있어야 하는 칸이 없으면 "화면 구조가 바뀌었다"고 보고 멈춘다 —
// 엉뚱한 칸을 읽어 잘못된 데이터를 저장하는 것보다 멈추는 편이 낫다.

const { request } = require('./http');
const { GU_CODES, parseJibun, toNumber } = require('./util');

const BASE = 'https://cleanup.seoul.go.kr';
const LIST_URL = `${BASE}/cleanup/bsnssttus/lscrMainIndx.do`;

// 머리글에 들어 있는 낱말 → 우리가 쓰는 열 이름
const COLUMN_RULES = [
  { key: '번호', match: /^번호$/ },
  { key: '자치구', match: /자치구/, required: true },
  { key: '사업구분', match: /사업구분/, required: true },
  { key: '사업장명', match: /사업장명/, required: true },
  { key: '대표지번', match: /대표지번/, required: true },
  { key: '진행단계', match: /진행단계/, required: true },
  { key: '공개자료수', match: /공개자료수/ },
  { key: '공개적시성', match: /공개적시성/ },
  { key: '자료충실도', match: /자료충실도/ },
  { key: '이동', match: /이동/ },
];

const STAGE_TOTALS_RE =
  /추진주체구성전\s*:\s*([\d,]+)\s*\/\s*추진위원회\s*:\s*([\d,]+)\s*\/\s*조합\s*:\s*([\d,]+)\s*\/\s*조합청산\s*:\s*([\d,]+)/;

async function fetchListPage(cpage) {
  return request(LIST_URL, {
    form: { cpage: String(cpage) },
    headers: { Referer: LIST_URL },
    label: `정보몽땅 사업장목록 ${cpage}페이지`,
  });
}

function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

function htmlToText(html) {
  return decodeEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

// 사업장 목록이 들어 있는 <table> 하나를 찾는다.
function findListTable(html) {
  const tables = html.match(/<table\b[\s\S]*?<\/table>/gi) || [];
  return tables.find((t) => {
    const text = htmlToText(t);
    return text.includes('사업장명') && text.includes('대표지번') && text.includes('진행단계');
  });
}

function cellsOf(rowHtml, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const out = [];
  let m;
  while ((m = re.exec(rowHtml))) out.push(m[1]);
  return out;
}

// 이동 칸에서 사업장 홈페이지·지도 링크가 가리키는 값을 꺼낸다.
// 2026-12-09 실제 화면:
//   <a href="javascript:cafeOpenPopup('gaepo3');">사업장</a>
//   <a href="javascript:mapOpenPopup('11000AGZ201211160062');">지도</a>
// 화면이 cafeId=… 주소나 onclick 으로 바뀌어도 읽히게 함수 이름으로 고른다.
function extractRefs(cellHtml) {
  const html = cellHtml || '';
  const calls = [...html.matchAll(/([A-Za-z_$][\w$]*)\(\s*['"]([A-Za-z0-9_.-]+)['"]/g)].map((m) => ({
    fn: m[1],
    arg: m[2],
  }));
  const byQuery = html.match(/cafeId=([A-Za-z0-9_.-]+)/);
  const cafe = calls.find((c) => /cafe/i.test(c.fn)) || calls.find((c) => !/map/i.test(c.fn));
  const map = calls.find((c) => /map/i.test(c.fn));
  return {
    사업장ID: byQuery ? byQuery[1] : cafe ? cafe.arg : '',
    구역지도ID: map ? map.arg : '',
  };
}

function parseListPage(html) {
  const pageText = htmlToText(html);
  const t = pageText.match(STAGE_TOTALS_RE);
  const stageTotals = t
    ? {
        추진주체구성전: toNumber(t[1]),
        추진위원회: toNumber(t[2]),
        조합: toNumber(t[3]),
        조합청산: toNumber(t[4]),
      }
    : null;
  const total = stageTotals ? Object.values(stageTotals).reduce((a, b) => a + b, 0) : null;

  const table = findListTable(html);
  if (!table) {
    throw new Error('화면 구조가 바뀌었습니다: 사업장 목록 표(사업장명·대표지번·진행단계)를 찾지 못했습니다.');
  }

  const headerCells = cellsOf(table, 'th').map(htmlToText);
  const index = {};
  for (const rule of COLUMN_RULES) {
    const i = headerCells.findIndex((h) => rule.match.test(h));
    if (i >= 0) index[rule.key] = i;
  }
  const missing = COLUMN_RULES.filter((r) => r.required && index[r.key] === undefined).map((r) => r.key);
  if (missing.length) {
    throw new Error(
      `화면 구조가 바뀌었습니다: 머리글에서 ${missing.join('·')} 칸을 찾지 못했습니다. (머리글: ${headerCells.join(' | ')})`,
    );
  }

  // 꼭 있어야 하는 칸 중 가장 오른쪽 칸까지는 있어야 정상 행이다.
  const minCells = Math.max(...COLUMN_RULES.filter((r) => r.required).map((r) => index[r.key])) + 1;
  const rowHtmls = (table.match(/<tr\b[\s\S]*?<\/tr>/gi) || []).filter((r) => /<td\b/i.test(r));
  const rows = [];
  for (const rowHtml of rowHtmls) {
    const cells = cellsOf(rowHtml, 'td');
    // "검색 결과가 없습니다" 같은 한 칸짜리 안내 행은 건너뛴다
    if (cells.length < minCells) continue;
    const text = (key) => (index[key] === undefined ? '' : htmlToText(cells[index[key]] || ''));
    const moveHtml = index.이동 === undefined ? rowHtml : cells[index.이동] || '';
    rows.push({
      번호: text('번호'),
      자치구: text('자치구'),
      사업구분: text('사업구분'),
      사업장명: text('사업장명'),
      대표지번: text('대표지번'),
      진행단계: text('진행단계'),
      공개자료수: text('공개자료수'),
      공개적시성: text('공개적시성'),
      자료충실도: text('자료충실도'),
      이동: text('이동'),
      ...extractRefs(moveHtml),
    });
  }

  return { total, stageTotals, headers: headerCells, rows };
}

// 화면에서 읽은 그대로의 행 → 저장할 형태
function normalizeRow(raw) {
  const jibun = parseJibun(raw.대표지번);
  return {
    사업장ID: raw.사업장ID || '',
    구역지도ID: raw.구역지도ID || '',
    자치구코드: GU_CODES[raw.자치구] || '',
    자치구: raw.자치구,
    사업구분: raw.사업구분,
    사업장명: raw.사업장명,
    대표지번: raw.대표지번,
    법정동: jibun.법정동,
    산: jibun.산,
    본번: jibun.본번,
    부번: jibun.부번,
    진행단계: raw.진행단계,
    운영상태: /일시중단/.test(raw.이동) ? '일시중단' : '운영',
    공개자료수: toNumber(raw.공개자료수),
    공개적시성: toNumber(raw.공개적시성),
    자료충실도: toNumber(raw.자료충실도),
  };
}

// 바뀐 것을 비교할 때 쓰는 열쇠. 사업장ID 가 있으면 그것, 없으면 구·이름·지번.
function rowKey(row) {
  return row.사업장ID ? `id:${row.사업장ID}` : `${row.자치구}|${row.사업장명}|${row.대표지번}`;
}

// 같은 자치구·지번·사업구분이 여러 줄이면 표시한다 (옛 추진위 기록이 남아 있는 경우 등).
function markDuplicates(rows) {
  const count = new Map();
  const k = (r) => `${r.자치구}|${r.대표지번}|${r.사업구분}`;
  for (const r of rows) count.set(k(r), (count.get(k(r)) || 0) + 1);
  return rows.map((r) => ({ ...r, 중복의심: count.get(k(r)) > 1 ? 'Y' : '' }));
}

function diffSnapshots(previous, current) {
  const prev = new Map(previous.map((r) => [rowKey(r), r]));
  const curr = new Map(current.map((r) => [rowKey(r), r]));
  const added = [];
  const removed = [];
  const stageChanged = [];
  for (const [key, row] of curr) {
    const old = prev.get(key);
    if (!old) added.push(row);
    else if (old.진행단계 !== row.진행단계) {
      stageChanged.push({ ...row, 이전단계: old.진행단계 });
    }
  }
  for (const [key, row] of prev) if (!curr.has(key)) removed.push(row);
  return { added, removed, stageChanged };
}

module.exports = {
  LIST_URL, fetchListPage, parseListPage, extractRefs, normalizeRow, markDuplicates, diffSnapshots, rowKey, htmlToText, findListTable,
};
