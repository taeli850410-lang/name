// 정비사업 정보몽땅(cleanup.seoul.go.kr) 사업장검색 — 자치구 하나의 사업장 목록.
//
// 오픈API 가 없어 화면이 쓰는 요청을 그대로 보낸다.
//   POST /cleanup/bsnssttus/lscrMainIndx.do   cpage=<페이지> & scupBsnsSttus.signguCode=<자치구코드>
// 한 페이지 10곳. 서초구가 70곳 남짓이라 구 하나에 8페이지 안팎이다.
// 표의 칸은 머리글 이름으로 찾고, 꼭 필요한 칸이 없으면 "화면 구조가 바뀌었다"며 멈춘다.
// (2026-12-09 실제 화면 기준. 같은 읽기 방식을 seoul-collector/lib/cleanup.js 가 서울 전체에 쓴다.)

const LIST_URL = "https://cleanup.seoul.go.kr/cleanup/bsnssttus/lscrMainIndx.do";
const UA = "Mozilla/5.0 (compatible; seoul-data-collector/1.0)";

const COLUMN_RULES = [
  { key: "번호", match: /^번호$/ },
  { key: "자치구", match: /자치구/, required: true },
  { key: "사업구분", match: /사업구분/, required: true },
  { key: "사업장명", match: /사업장명/, required: true },
  { key: "대표지번", match: /대표지번/, required: true },
  { key: "진행단계", match: /진행단계/, required: true },
  { key: "이동", match: /이동/ },
];
const STAGE_TOTALS_RE =
  /추진주체구성전\s*:\s*([\d,]+)\s*\/\s*추진위원회\s*:\s*([\d,]+)\s*\/\s*조합\s*:\s*([\d,]+)\s*\/\s*조합청산\s*:\s*([\d,]+)/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function decode(s) {
  return s
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}
function text(html) {
  return decode(
    html
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  ).replace(/\s+/g, " ").trim();
}
function cells(rowHtml, tag) {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "gi");
  const out = [];
  let m;
  while ((m = re.exec(rowHtml))) out.push(m[1]);
  return out;
}
function refs(html) {
  const calls = [...(html || "").matchAll(/([A-Za-z_$][\w$]*)\(\s*['"]([A-Za-z0-9_.-]+)['"]/g)].map((m) => ({ fn: m[1], arg: m[2] }));
  const q = (html || "").match(/cafeId=([A-Za-z0-9_.-]+)/);
  const cafe = calls.find((c) => /cafe/i.test(c.fn)) || calls.find((c) => !/map/i.test(c.fn));
  const map = calls.find((c) => /map/i.test(c.fn));
  return { id: q ? q[1] : cafe ? cafe.arg : "", map: map ? map.arg : "" };
}
// '반포동 30-1' → 반포동 / 30 / 1, '중계동 산104-3' → 산 표시, 형식이 다르면 동만
export function parseJibun(s) {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  const m = t.match(/^(\S+?(?:동|가|로)\d*가?)\s*(산\s*)?(\d+)(?:\s*-\s*(\d+))?/);
  if (!m) return { dong: (t.match(/^(\S+)/) || [])[1] || "", san: 0, bon: "", bu: "" };
  return { dong: m[1], san: m[2] ? 1 : 0, bon: String(Number(m[3])), bu: m[4] ? String(Number(m[4])) : "0" };
}

export function parsePage(html) {
  const t = text(html).match(STAGE_TOTALS_RE);
  const total = t ? t.slice(1).reduce((a, v) => a + Number(v.replace(/,/g, "")), 0) : null;
  const table = (html.match(/<table\b[\s\S]*?<\/table>/gi) || []).find((x) => {
    const s = text(x);
    return s.includes("사업장명") && s.includes("대표지번") && s.includes("진행단계");
  });
  if (!table) throw new Error("정보몽땅 화면 구조가 바뀌었습니다: 사업장 목록 표를 찾지 못했습니다.");
  const head = cells(table, "th").map(text);
  const idx = {};
  for (const r of COLUMN_RULES) {
    const i = head.findIndex((h) => r.match.test(h));
    if (i >= 0) idx[r.key] = i;
  }
  const missing = COLUMN_RULES.filter((r) => r.required && idx[r.key] === undefined).map((r) => r.key);
  if (missing.length) throw new Error(`정보몽땅 화면 구조가 바뀌었습니다: ${missing.join("·")} 칸이 없습니다.`);
  const minCells = Math.max(...COLUMN_RULES.filter((r) => r.required).map((r) => idx[r.key])) + 1;
  const rows = [];
  for (const rowHtml of (table.match(/<tr\b[\s\S]*?<\/tr>/gi) || []).filter((r) => /<td\b/i.test(r))) {
    const c = cells(rowHtml, "td");
    if (c.length < minCells) continue;
    const get = (k) => (idx[k] === undefined ? "" : text(c[idx[k]] || ""));
    const move = idx.이동 === undefined ? rowHtml : c[idx.이동] || "";
    const jibun = get("대표지번");
    rows.push({
      gu: get("자치구"),
      kind: get("사업구분"),
      name: get("사업장명"),
      jibun,
      stage: get("진행단계"),
      pause: /일시중단/.test(text(move)) ? 1 : 0,
      ...refs(move),
      ...parseJibun(jibun),
    });
  }
  return { total, rows };
}

async function post(form) {
  let last;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(LIST_URL, {
        method: "POST",
        headers: {
          "User-Agent": UA,
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Referer: LIST_URL,
          Accept: "text/html",
        },
        body: new URLSearchParams(form).toString(),
        signal: ctrl.signal,
      });
      const html = await res.text();
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return html;
    } catch (err) {
      last = err.name === "AbortError" ? new Error("시간 초과") : err;
      if (attempt < 3) await sleep(700 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`정보몽땅: ${last.message}`);
}

// 한 자치구의 사업장 전부. 요청은 한 번에 하나씩, 사이에 잠깐 쉰다.
export async function fetchCleanupGu(guCode, guName, { maxPages = 25, gap = 250 } = {}) {
  const form = (p) => ({ cpage: String(p), "scupBsnsSttus.signguCode": guCode });
  const first = parsePage(await post(form(1)));
  if (first.rows.some((r) => r.gu !== guName)) {
    throw new Error(`정보몽땅: 자치구 조건이 적용되지 않았습니다 (${guName} 대신 ${first.rows.find((r) => r.gu !== guName).gu})`);
  }
  const perPage = Math.max(first.rows.length, 1);
  const pages = Math.min(Math.ceil((first.total ?? first.rows.length) / perPage), maxPages);
  const rows = [...first.rows];
  for (let p = 2; p <= pages; p++) {
    await sleep(gap);
    const page = parsePage(await post(form(p)));
    if (!page.rows.length) break;
    rows.push(...page.rows);
  }
  const seen = new Set();
  const unique = rows.filter((r) => {
    const k = r.id || `${r.name}|${r.jibun}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { total: first.total, items: unique.map(({ gu, ...r }) => r) };
}
