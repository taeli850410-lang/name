'use strict';
// 서울 열린데이터광장 오픈API.
//
//   http://openapi.seoul.go.kr:8088/{인증키}/json/{서비스}/{시작}/{끝}/
//
// - 한 번에 최대 1,000건. 그보다 많으면 시작·끝 번호를 옮겨 가며 나눠 받는다.
// - 인증키 'sample' 은 가입 없이 쓸 수 있지만 1~5번만 준다 (동작 확인용).
// - 응답 코드: INFO-000 정상, INFO-200 자료 없음, 그 밖(ERROR-…)은 오류.

const { request, sleep } = require('./http');

const BASE = 'http://openapi.seoul.go.kr:8088';
const PAGE_SIZE = 1000;

function parseApiResponse(service, text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${service}: 응답이 JSON 이 아닙니다 — ${text.slice(0, 200).replace(/\s+/g, ' ')}`);
  }
  const body = json[service];
  const result = (body && body.RESULT) || json.RESULT || {};
  const code = result.CODE || '';
  if (code === 'INFO-200') return { total: 0, rows: [] };
  if (code !== 'INFO-000') {
    throw new Error(`${service}: ${code || '알 수 없는 응답'} ${result.MESSAGE || ''}`.trim());
  }
  return { total: Number(body.list_total_count) || 0, rows: Array.isArray(body.row) ? body.row : [] };
}

async function fetchRange(service, key, start, end) {
  // 주소에 인증키가 들어가므로 label 에는 키를 넣지 않는다.
  const url = `${BASE}/${encodeURIComponent(key)}/json/${service}/${start}/${end}/`;
  const text = await request(url, { label: `${service} ${start}~${end}번`, timeoutMs: 90000 });
  return parseApiResponse(service, text);
}

// 전체를 처음부터 끝까지 받는다 (작은 데이터셋용 — 아파트 단지정보 2,900건 등).
// fetchPage 는 시험할 때 가짜 응답을 넣으려고 바꿔 끼울 수 있게 둔다.
async function fetchAll(service, key, { delay = 300, maxPages = 50, fetchPage = fetchRange } = {}) {
  const rows = [];
  let total = Infinity;
  for (let page = 0; page < maxPages && rows.length < total; page++) {
    const start = page * PAGE_SIZE + 1;
    const res = await fetchPage(service, key, start, start + PAGE_SIZE - 1);
    total = res.total;
    if (!res.rows.length) break;
    rows.push(...res.rows);
    if (rows.length < total) await sleep(delay);
  }
  if (rows.length < total) {
    throw new Error(`${service}: ${total}건 중 ${rows.length}건만 받았습니다 (maxPages=${maxPages}).`);
  }
  return { total, rows };
}

// 최근 자료만 받는다.
//
// 실거래·전월세는 수십만~수백만 건이라 매일 전부 받을 수는 없다. 응답이 최신 계약일
// 순으로 나온다면, 앞에서부터 읽다가 "기준일보다 오래된 행만 있는 페이지"가 두 번
// 연달아 나오면 멈춰도 된다. 순서가 그렇지 않으면 멈추지 않고 끝까지(또는 maxPages
// 까지) 읽는다 — 느려질 뿐 빠뜨리지는 않는다.
//
// 한 번이라도 기준일 이후 행을 본 다음에만 멈춘다. 오래된 순으로 나오는 경우
// 첫 페이지부터 오래된 행만 보고 멈춰 버리는 일을 막기 위해서다.
async function scanRecent(
  service,
  key,
  { dateField, cutoff, delay = 300, maxPages = 400, accept = () => true, fetchPage = fetchRange },
) {
  const rows = [];
  const pageRanges = [];
  let total = Infinity;
  let seenFresh = false;
  let oldStreak = 0;
  let stoppedEarly = false;
  let page = 0;
  for (; page < maxPages; page++) {
    const start = page * PAGE_SIZE + 1;
    if (start > total) break;
    const res = await fetchPage(service, key, start, start + PAGE_SIZE - 1);
    total = res.total;
    if (!res.rows.length) break;

    const days = res.rows.map((r) => String(r[dateField] || '')).filter(Boolean).sort();
    pageRanges.push({ page: page + 1, min: days[0], max: days[days.length - 1] });

    let freshInPage = 0;
    for (const r of res.rows) {
      if (String(r[dateField] || '') >= cutoff) {
        freshInPage++;
        if (accept(r)) rows.push(r);
      }
    }
    if (freshInPage) {
      seenFresh = true;
      oldStreak = 0;
    } else {
      oldStreak++;
    }
    if (seenFresh && oldStreak >= 2) {
      stoppedEarly = true;
      page++;
      break;
    }
    if ((page + 1) % 25 === 0) console.log(`  … ${page + 1}페이지 읽음 · 지금까지 ${rows.length}건`);
    await sleep(delay);
  }
  const pagesRead = page;
  const complete = stoppedEarly || pagesRead * PAGE_SIZE >= total;
  return { rows, total, pagesRead, stoppedEarly, complete, pageRanges };
}

module.exports = { BASE, PAGE_SIZE, parseApiResponse, fetchRange, fetchAll, scanRecent };
