// 서울 열린데이터광장 오픈API — 부동산 실거래가(OA-21275) · 전월세(OA-21276)
//
//   http://openapi.seoul.go.kr:8088/{인증키}/json/{서비스}/{시작}/{끝}/{선택인자…}/
//
// - 한 번에 최대 1,000건. 그보다 많으면 시작·끝 번호를 옮겨 가며 나눠 받는다.
// - 끝 번호 뒤에 붙이는 선택인자(접수연도 · 자치구코드 …)로 범위를 좁힌다. 중간 인자를 비울 때는 공백(%20).
// - 선택인자 순서는 응답 열 순서에서 추정한 것이다. 그래서 받은 행이 요청한 조건과 맞는지 매번 확인하고,
//   맞지 않으면 그 조건을 빼고 다시 받아 서버에서 거른다(느려질 뿐 틀리지는 않는다).
// - 인증키는 Vercel 환경 변수 SEOUL_API_KEY 에서만 읽고, 오류 메시지 · 응답에 주소를 넣지 않는다.

const BASE = "http://openapi.seoul.go.kr:8088";
const PAGE = 1000;

export const GU = {
  "11110": "종로구", "11140": "중구", "11170": "용산구", "11200": "성동구", "11215": "광진구",
  "11230": "동대문구", "11260": "중랑구", "11290": "성북구", "11305": "강북구", "11320": "도봉구",
  "11350": "노원구", "11380": "은평구", "11410": "서대문구", "11440": "마포구", "11470": "양천구",
  "11500": "강서구", "11530": "구로구", "11545": "금천구", "11560": "영등포구", "11590": "동작구",
  "11620": "관악구", "11650": "서초구", "11680": "강남구", "11710": "송파구", "11740": "강동구",
};
export const TYPES = ["아파트", "오피스텔", "연립다세대", "단독다가구"];

export const PARAM_ORDER = {
  tbLnOpendataRtmsV: ["RCPT_YR", "CGG_CD", "CGG_NM", "STDG_CD", "LOTNO_SE", "LOTNO_SE_NM", "MNO", "SNO", "BLDG_NM", "CTRT_DAY", "BLDG_USG"],
  // 전월세는 선택 인자가 10개이고 건물용도가 10번째다(2026-12 kind=pos 로 확인: 아파트 → 서초구 23,981건 중 11,435건).
  // 전월세 구분(전세 · 월세)으로는 거를 수 없다.
  tbLnOpendataRentV: ["RCPT_YR", "CGG_CD", "CGG_NM", "STDG_CD", "LOTNO_SE", "LOTNO_SE_NM", "MNO", "SNO", "BLDG_NM", "BLDG_USG"],
};

export class FilterMismatch extends Error {}

export function buildUrl(service, key, start, end, filters = {}) {
  const order = PARAM_ORDER[service];
  let last = -1;
  order.forEach((p, i) => { if (filters[p] !== undefined && filters[p] !== "") last = i; });
  const segs = [];
  for (let i = 0; i <= last; i++) {
    const v = filters[order[i]];
    segs.push(v === undefined || v === "" ? "%20" : encodeURIComponent(String(v)));
  }
  return `${BASE}/${encodeURIComponent(key)}/json/${service}/${start}/${end}/${segs.map((s) => `${s}/`).join("")}`;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getText(url, label) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      const text = await res.text();
      if (res.status >= 500 || res.status === 429) throw new Error(`HTTP ${res.status}`);
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { fatal: true });
      return text;
    } catch (err) {
      last = err.name === "AbortError" ? new Error("시간 초과") : err;
      if (err.fatal || attempt === 3) break;
      await sleep(800 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  // 주소에는 인증키가 들어 있으므로 label 만 쓴다
  const cause = last && last.cause && (last.cause.code || last.cause.message);
  throw new Error(`${label}: ${last ? last.message : "실패"}${cause ? ` / ${cause}` : ""}`);
}

export function parseResponse(service, text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`${service}: 응답이 JSON 이 아닙니다 (${text.slice(0, 80).replace(/\s+/g, " ")})`);
  }
  const body = json[service];
  const result = (body && body.RESULT) || json.RESULT || {};
  if (result.CODE === "INFO-200") return { total: 0, rows: [] };
  if (result.CODE !== "INFO-000") throw new Error(`${service}: ${result.CODE || "알 수 없는 응답"} ${result.MESSAGE || ""}`.trim());
  return { total: Number(body.list_total_count) || 0, rows: Array.isArray(body.row) ? body.row : [] };
}

export async function fetchPage(service, key, start, end, filters = {}) {
  const text = await getText(buildUrl(service, key, start, end, filters), `${service} ${start}~${end}`);
  return parseResponse(service, text);
}

// 인자 자리를 시험할 때만 쓴다: segs 를 순서 그대로 붙인다(빈 값은 %20).
export async function fetchRaw(service, key, start, end, segs) {
  const tail = segs.map((v) => `${v === "" || v == null ? "%20" : encodeURIComponent(String(v))}/`).join("");
  const text = await getText(`${BASE}/${encodeURIComponent(key)}/json/${service}/${start}/${end}/${tail}`, `${service} ${start}~${end}`);
  return parseResponse(service, text);
}

const norm = (k, v) => {
  const s = String(v ?? "").trim();
  return (k === "MNO" || k === "SNO") && /^\d+$/.test(s) ? String(Number(s)) : s;
};
export function rowMatches(row, filters) {
  return Object.entries(filters).every(([k, v]) => v === undefined || v === "" || norm(k, row[k]) === norm(k, v));
}

async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const n = i++;
      out[n] = await fn(items[n]);
    }
  });
  await Promise.all(workers);
  return out;
}

// 조건에 맞는 행을 전부 받는다. 조건이 먹지 않으면(다른 값이 섞여 오면) FilterMismatch.
// stopBefore(YYYYMMDD)를 주면, 받은 행이 계약일 최신순으로 정렬돼 있는 동안에 한해
// 마지막 행의 계약일이 그보다 앞서면 더 받지 않는다(작년 접수분에서 최근 몇 주치만 필요할 때).
const isDesc = (rows) => rows.every((r, i) => i === 0 || String(rows[i - 1].CTRT_DAY) >= String(r.CTRT_DAY));
export async function fetchFiltered(service, key, filters, { concurrency = 8, maxRows = 160000, stopBefore = "" } = {}) {
  const first = await fetchPage(service, key, 1, PAGE, filters);
  if (first.rows.some((r) => !rowMatches(r, filters))) throw new FilterMismatch(`${service}: 조건이 적용되지 않음`);
  const lastPage = Math.ceil(first.total / PAGE);
  if (!stopBefore && first.total > maxRows) throw new Error(`${service}: ${first.total}건 — 한 번에 받기에 너무 많습니다`);
  let rows = first.rows;
  let stopped = false;
  const done = () => stopBefore && rows.length && isDesc(rows) && String(rows[rows.length - 1].CTRT_DAY) < stopBefore;
  for (let p = 2; p <= lastPage && !(stopped = done()); p += concurrency) {
    const batch = [];
    for (let q = p; q < p + concurrency && q <= lastPage; q++) batch.push(q);
    const got = await pool(batch, concurrency, async (q) => (await fetchPage(service, key, (q - 1) * PAGE + 1, q * PAGE, filters)).rows);
    rows = rows.concat(...got);
    if (rows.length > maxRows) throw new Error(`${service}: ${first.total}건 — 한 번에 받기에 너무 많습니다`);
  }
  if (rows.some((r) => !rowMatches(r, filters))) throw new FilterMismatch(`${service}: 조건이 적용되지 않음`);
  return { total: first.total, rows, early: stopped || done() };
}

// 한 자치구 · 접수연도의 행. 건물용도 조건은 위치가 확실하지 않아서, 먹지 않으면(오류 · 다른 값 · 0건인데
// 조건 없이 받으면 있음) 빼고 받아서 거른다. 결과는 인스턴스가 살아 있는 동안 기억한다.
const usgWorks = {};
async function fetchGuYear(service, key, { year, gu, usg, stopBefore = "" }) {
  const base = { RCPT_YR: String(year), CGG_CD: gu };
  const opt = { stopBefore };
  if (usg && usgWorks[service] !== false) {
    try {
      const r = await fetchFiltered(service, key, { ...base, BLDG_USG: usg }, opt);
      if (r.total > 0 || usgWorks[service] === true) {
        usgWorks[service] = true;
        return r;
      }
    } catch (err) {
      usgWorks[service] = false;
    }
  }
  const r = await fetchFiltered(service, key, base, opt);
  const rows = usg ? r.rows.filter((x) => x.BLDG_USG === usg) : r.rows;
  if (usg && rows.length && usgWorks[service] !== true) usgWorks[service] = false;
  return { total: r.total, rows, early: r.early };
}

// 최근 12개월 계약분이 들어 있는 접수연도(올해 · 작년)를 자치구 조건으로 받는다.
// 접수연도 조건이 먹지 않으면 자치구 조건만으로 받는다.
export async function fetchGuWindow(service, key, { gu, usg, today }) {
  const y = Number(today.slice(0, 4));
  // 작년 접수분은 창 시작일보다 두 달 앞서는 계약이 나오면 그만 받는다(신고 기한 30일 + 여유).
  const stop = minusMonths(today, 14);
  try {
    const parts = await Promise.all([y, y - 1].map((year) => fetchGuYear(service, key, { year, gu, usg, stopBefore: year < y ? stop : "" })));
    return { rows: parts.flatMap((p) => p.rows), mode: "year+gu", usgFilter: usgWorks[service] === true, early: parts.map((p) => !!p.early) };
  } catch (err) {
    if (!(err instanceof FilterMismatch)) throw err;
  }
  const r = await fetchFiltered(service, key, { CGG_CD: gu }, { maxRows: 120000 });
  const rows = usg ? r.rows.filter((x) => x.BLDG_USG === usg) : r.rows;
  return { rows, mode: "gu", usgFilter: false };
}

/* ---------- 계산 ---------- */

export function todayKst(now = Date.now()) {
  return new Date(now + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
}
// 'YYYYMMDD' 에서 n 달 전 (같은 날, 말일 넘으면 말일)
export function minusMonths(ymd, n) {
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(4, 6)) - 1 - n;
  const d = Number(ymd.slice(6, 8));
  const first = new Date(Date.UTC(y, m, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  first.setUTCDate(Math.min(d, last));
  return first.toISOString().slice(0, 10).replace(/-/g, "");
}
export function median(nums) {
  const a = nums.filter((v) => Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const h = a.length >> 1;
  return a.length % 2 ? a[h] : (a[h - 1] + a[h]) / 2;
}
const num = (v) => {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return String(v ?? "").trim() !== "" && Number.isFinite(n) ? n : null;
};
const strip = (v) => {
  const s = String(v ?? "").trim();
  return /^\d+$/.test(s) ? String(Number(s)) : s;
};
const ymdOf = (v) => String(v ?? "").replace(/\D/g, "").slice(0, 8);
const round = (v, d = 0) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);
const PYEONG = 3.305785;

function monthsBack(today, n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(minusMonths(`${today.slice(0, 6)}01`, i).slice(0, 6));
  return out;
}

// 실거래 행 → 단지(건물)별 시세.
//   시세   = 대표면적(12개월 거래가 가장 많은 전용면적, ㎡ 반올림)의 12개월 거래가 중간값
//   등락률 = 대표면적의 최근 6개월 중간값 ÷ 그 전 6개월 중간값 − 1 (어느 한쪽이라도 거래가 없으면 null)
//   해제(취소)된 거래는 뺀다.
export function summarizeTrades(rows, today, { detail = true } = {}) {
  const from = minusMonths(today, 12);
  const mid = minusMonths(today, 6);
  const months = monthsBack(today, 12);
  const groups = new Map();
  let used = 0;
  let cancelled = 0;
  for (const r of rows) {
    const d = ymdOf(r.CTRT_DAY);
    if (!d || d < from || d > today) continue;
    if (String(r.RTRCN_DAY ?? "").trim()) {
      cancelled++;
      continue;
    }
    const p = num(r.THING_AMT);
    const a = num(r.ARCH_AREA);
    if (!p || !a) continue;
    used++;
    const name = String(r.BLDG_NM ?? "").trim();
    const lot = `${r.STDG_CD}-${strip(r.MNO)}-${strip(r.SNO)}`;
    const k = `${lot}|${name}`;
    let g = groups.get(k);
    if (!g) {
      g = { lot, name, dong: r.STDG_NM, stdg: r.STDG_CD, bon: strip(r.MNO), bu: strip(r.SNO), san: r.LOTNO_SE_NM === "산" ? 1 : 0, years: {}, t: [] };
      groups.set(k, g);
    }
    if (r.ARCH_YR) g.years[r.ARCH_YR] = (g.years[r.ARCH_YR] || 0) + 1;
    g.t.push({ d, a: round(a, 2), p, f: num(r.FLR), x: r.DCLR_SE === "직거래" ? 1 : 0 });
  }

  const items = [];
  const seen = new Map();
  for (const g of groups.values()) {
    g.t.sort((x, y) => (x.d < y.d ? 1 : x.d > y.d ? -1 : y.p - x.p));
    const byArea = new Map();
    for (const t of g.t) {
      const b = Math.round(t.a);
      if (!byArea.has(b)) byArea.set(b, []);
      byArea.get(b).push(t);
    }
    const areas = [...byArea]
      .map(([b, ts]) => ({ b, n: ts.length, med: median(ts.map((t) => t.p)), last: ts[0].d }))
      .sort((x, y) => y.n - x.n || y.b - x.b);
    const rep = areas[0];
    const repT = byArea.get(rep.b);
    const recent = repT.filter((t) => t.d >= mid).map((t) => t.p);
    const prev = repT.filter((t) => t.d < mid).map((t) => t.p);
    const chg = recent.length && prev.length ? round((median(recent) / median(prev) - 1) * 100, 1) : null;
    const year = Object.entries(g.years).sort((x, y) => y[1] - x[1])[0]?.[0] || "";
    const n = (seen.get(g.lot) || 0) + 1;
    seen.set(g.lot, n);
    const item = {
      id: n > 1 ? `${g.lot}~${n}` : g.lot,
      lot: g.lot,
      name: g.name,
      dong: g.dong,
      jibun: `${g.san ? "산" : ""}${g.bon}${g.bu && g.bu !== "0" ? `-${g.bu}` : ""}`,
      bon: g.bon,
      bu: g.bu,
      year,
      area: rep.b,
      price: rep.med,
      n: rep.n,
      total: g.t.length,
      chg,
      nr: recent.length,
      np: prev.length,
      ppp: Math.round(rep.med / (rep.b / PYEONG)),
      last: g.t[0].d,
      lastP: g.t[0].p,
    };
    if (detail) {
      item.areas = areas.slice(0, 8);
      item.series = months.map((m) => {
        const ps = repT.filter((t) => t.d.startsWith(m)).map((t) => t.p);
        return [m, median(ps), ps.length];
      });
      item.trades = g.t.slice(0, 12);
    } else {
      item.trades = g.t.slice(0, 5);
    }
    items.push(item);
  }
  items.sort((a, b) => b.price - a.price);

  const all = items.flatMap((i) => [i.price]);
  return {
    from,
    to: today,
    mid,
    used,
    cancelled,
    complexes: items.length,
    medianPrice: median(all),
    items,
  };
}

// 전월세 행 → 지번(단지)별 · 면적별 전세 보증금 중간값(최근 12개월, 월세 0 인 계약만)
export function summarizeRents(rows, today) {
  const from = minusMonths(today, 12);
  const map = {};
  let used = 0;
  for (const r of rows) {
    const d = ymdOf(r.CTRT_DAY);
    if (!d || d < from || d > today) continue;
    const dep = num(r.GRFE);
    const mon = num(r.RTFE) || 0;
    const a = num(r.RENT_AREA);
    if (!dep || !a || mon > 0) continue;
    used++;
    const lot = `${r.STDG_CD}-${strip(r.MNO)}-${strip(r.SNO)}`;
    const b = Math.round(a);
    ((map[lot] ||= {})[b] ||= []).push(dep);
  }
  const out = {};
  for (const [lot, byArea] of Object.entries(map)) {
    out[lot] = {};
    for (const [b, deps] of Object.entries(byArea)) out[lot][b] = [median(deps), deps.length];
  }
  return { from, to: today, used, lots: out };
}
