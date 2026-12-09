// 서울 실거래 시세 — Vercel 서버리스 함수 (GET /api/seoul-price)
//
//   ?kind=trade&gu=11650&type=아파트   자치구 · 건물용도별 단지 시세 (최근 12개월 실거래)
//   ?kind=rent&gu=11650&type=아파트    같은 조건의 전세 보증금 중간값 (전세가율 계산용)
//   ?kind=cleanup&gu=11650             정비사업 정보몽땅 사업장 목록 (진행단계 배지용)
//   ?kind=probe                        오픈API 선택인자가 맞게 걸리는지 점검 (운영 확인용)
//
// 인증키: Vercel 환경 변수 SEOUL_API_KEY. 응답은 Vercel CDN 에 몇 시간 저장해 두므로
// 같은 구를 여러 사람이 봐도 서울시 서버에는 한 번만 묻는다.
// 서울 리전(icn1)에서 돈다(vercel.json regions).

import { GU, TYPES, fetchGuWindow, fetchPage, fetchRaw, buildUrl, rowMatches, summarizeTrades, summarizeRents, todayKst } from "../lib/seoul.js";
import { fetchCleanupGu } from "../lib/cleanup.js";

const TRADE = "tbLnOpendataRtmsV";
const RENT = "tbLnOpendataRentV";

function send(res, status, body, cache) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache || "no-store");
  res.end(JSON.stringify(body));
}

const CACHE_DATA = "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400"; // 6시간
const CACHE_CLEANUP = "public, max-age=0, s-maxage=86400, stale-while-revalidate=172800"; // 하루

// 대시보드에서 이름 앞뒤에 빈칸이 붙거나 소문자로 넣는 일이 있어 이름을 느슨하게 맞춘다. 값의 앞뒤 빈칸도 뗀다.
function readKey() {
  const want = "SEOUL_API_KEY";
  const name = Object.keys(process.env).find((n) => n.trim().toUpperCase().replace(/[\s-]+/g, "_") === want);
  return name ? String(process.env[name]).trim() : "";
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, { error: "GET 만 됩니다." });
  const q = new URL(req.url, "http://local").searchParams;
  const kind = q.get("kind") || "trade";
  const gu = q.get("gu") || "";
  const type = q.get("type") || "아파트";
  const key = readKey();
  const today = todayKst();
  const started = Date.now();

  try {
    if (kind === "cleanup") {
      if (!GU[gu]) return send(res, 400, { error: "gu 는 서울 자치구 코드(예: 11650)여야 합니다." });
      const data = await fetchCleanupGu(gu, GU[gu]);
      return send(res, 200, { gu, guName: GU[gu], asOf: today, source: "정비사업 정보몽땅", ...data }, CACHE_CLEANUP);
    }

    if (!key) return send(res, 503, {
      error: "SEOUL_API_KEY 환경 변수가 없습니다.",
      code: "NO_KEY",
      // 값은 절대 내보내지 않는다. 어느 환경에서 돌고 있는지와 비슷한 이름만 알려 준다.
      env: process.env.VERCEL_ENV || "",
      similar: Object.keys(process.env).filter((n) => /seoul|api_?key|인증/i.test(n)).slice(0, 10),
    });

    if (kind === "probe") return send(res, 200, await probe(key, today));
    if (kind === "pos") return send(res, 200, await probePositions(key, today, q.get("svc") === "trade" ? TRADE : RENT, (q.get("vals") || "아파트,전세").split(",").slice(0, 3)));

    if (!GU[gu]) return send(res, 400, { error: "gu 는 서울 자치구 코드(예: 11650)여야 합니다." });
    if (!TYPES.includes(type)) return send(res, 400, { error: `type 은 ${TYPES.join(" · ")} 중 하나여야 합니다.` });

    if (kind === "trade") {
      const got = await fetchGuWindow(TRADE, key, { gu, usg: type, today });
      const sum = summarizeTrades(got.rows, today, { detail: type === "아파트" || type === "오피스텔" });
      return send(
        res,
        200,
        { gu, guName: GU[gu], type, asOf: today, source: "서울 열린데이터광장 OA-21275", fetch: { mode: got.mode, usgFilter: got.usgFilter, early: got.early, rows: got.rows.length, ms: Date.now() - started }, ...sum },
        CACHE_DATA,
      );
    }
    if (kind === "rent") {
      const got = await fetchGuWindow(RENT, key, { gu, usg: type, today });
      const sum = summarizeRents(got.rows, today);
      return send(
        res,
        200,
        { gu, guName: GU[gu], type, asOf: today, source: "서울 열린데이터광장 OA-21276", fetch: { mode: got.mode, usgFilter: got.usgFilter, early: got.early, rows: got.rows.length, ms: Date.now() - started }, ...sum },
        CACHE_DATA,
      );
    }
    return send(res, 400, { error: "kind 는 trade · rent · cleanup 중 하나여야 합니다." });
  } catch (err) {
    return send(res, 502, { error: String(err.message || err).replaceAll(key || "\u0000", "***"), ms: Date.now() - started });
  }
}

// 선택인자 위치 점검: 조건을 걸어 5건씩 받아 보고, 받은 행이 조건과 맞는지 본다.
// 선택 인자 자리 찾기: 접수연도 · 자치구 다음 자리(3번째부터)에 값을 하나씩 넣어 보고,
// 받은 행에서 그 값과 같은 열이 무엇인지 본다. 건수가 줄고 그 열이 모두 같으면 그 자리가 그 열이다.
async function probePositions(key, today, service, vals) {
  const y = today.slice(0, 4);
  const base = await fetchRaw(service, key, 1, 5, [y, "11650"]);
  const out = [];
  for (const val of vals) {
    for (let pos = 3; pos <= 16; pos++) {
      const segs = [y, "11650"];
      while (segs.length < pos - 1) segs.push("");
      segs.push(val);
      const t0 = Date.now();
      try {
        const r = await fetchRaw(service, key, 1, 5, segs);
        const cols = r.rows.length ? Object.keys(r.rows[0]).filter((c) => r.rows.every((row) => String(row[c]).trim() === val)) : [];
        out.push({ val, pos, total: r.total, cols, ms: Date.now() - t0 });
      } catch (err) {
        out.push({ val, pos, error: String(err.message || err).replaceAll(key, "***").slice(0, 120), ms: Date.now() - t0 });
      }
    }
  }
  return { service, base: base.total, fields: base.rows[0] ? Object.keys(base.rows[0]) : [], tests: out };
}

async function probe(key, today) {
  const y = today.slice(0, 4);
  const pick = (r) => r && { RCPT_YR: r.RCPT_YR, CGG_CD: r.CGG_CD, STDG_CD: r.STDG_CD, MNO: r.MNO, SNO: r.SNO, BLDG_NM: r.BLDG_NM, CTRT_DAY: r.CTRT_DAY, BLDG_USG: r.BLDG_USG };
  const tests = [
    [TRADE, "조건 없음", {}],
    [TRADE, "접수연도", { RCPT_YR: y }],
    [TRADE, "접수연도+자치구", { RCPT_YR: y, CGG_CD: "11650" }],
    [TRADE, "자치구만(연도 비움)", { CGG_CD: "11650" }],
    [TRADE, "접수연도+자치구+건물용도", { RCPT_YR: y, CGG_CD: "11650", BLDG_USG: "아파트" }],
    [RENT, "조건 없음", {}],
    [RENT, "접수연도+자치구", { RCPT_YR: y, CGG_CD: "11650" }],
    [RENT, "접수연도+자치구+건물용도", { RCPT_YR: y, CGG_CD: "11650", BLDG_USG: "아파트" }],
  ];
  const out = [];
  for (const [service, label, filters] of tests) {
    const t0 = Date.now();
    try {
      const r = await fetchPage(service, key, 1, 5, filters);
      out.push({
        service,
        label,
        path: buildUrl(service, "KEY", 1, 5, filters).replace(/^.*\/KEY\//, ""),
        total: r.total,
        matches: r.rows.length ? r.rows.every((row) => rowMatches(row, filters)) : null,
        days: r.rows.map((x) => x.CTRT_DAY),
        first: pick(r.rows[0]),
        ms: Date.now() - t0,
      });
    } catch (err) {
      out.push({ service, label, error: String(err.message || err).replaceAll(key, "***"), ms: Date.now() - t0 });
    }
  }
  return { today, tests: out };
}
