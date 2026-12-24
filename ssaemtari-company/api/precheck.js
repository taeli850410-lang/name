// AI 사전 점검 — Vercel 서버리스 함수 (/consulting/check/ 화면이 부른다)
//   GET  /api/precheck                                                       → { ok, enabled, followups }  켜져 있는지만 알려 준다
//   POST /api/precheck  { mode: "summary", answers }                         → { ok, result }               답을 읽고 정리
//   POST /api/precheck  { mode: "ask", answers, history: [{q,a}], question } → { ok, answer, left }         더 물어보기(한 번에 3번까지)
//
// 환경 변수(Vercel 프로젝트에 넣는다. 값은 코드 · 문서에 적지 않는다)
//   ANTHROPIC_API_KEY  있어야 켜진다. 없으면 503(not_configured) → 화면은 정해진 기준의 정리로 바뀐다
//   PRECHECK_AI        (선택) off 로 두면 키가 있어도 끈다
//   PRECHECK_MODEL     (선택) 기본 claude-opus-5-5
//   PRECHECK_EFFORT    (선택) low(기본) | medium | high
//
// 받은 답은 AI 답을 만드는 데만 쓰고 저장하지 않는다. 기록(log)에는 답의 내용을 적지 않는다.
// 직접 적은 글의 연락처 · 주민등록번호 · 메일 주소 모양은 AI 로 보내기 전에 가린다(lib/precheck.js scrub).
import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";
import { readAnswers, readAsk, SYSTEM, SUMMARY_SCHEMA, summaryPrompt, askPrompt, tidySummary, tidyAnswer, MAX_FOLLOWUPS } from "../lib/precheck.js";

const MODEL = "claude-opus-5-5";
const EFFORTS = ["low", "medium", "high"];

// 시험에서 가짜 AI 를 끼워 넣는 자리 (hooks.client = () => 가짜). 운영에서는 비어 있다
const hooks = { client: null };

// 같은 인스턴스 안에서만 지키는 단순한 속도 제한: 한 주소 10분에 8번, 전체 1시간에 150번.
// 요금의 진짜 상한은 Claude Console 의 사용 한도(spend limit)로 건다.
const PER_IP = { max: 8, ms: 10 * 60_000 }, ALL = { max: 150, ms: 60 * 60_000 };
const hits = new Map();
let all = [];
function limited(ip) {
  const now = Date.now();
  all = all.filter((t) => now - t < ALL.ms);
  const list = (hits.get(ip) || []).filter((t) => now - t < PER_IP.ms);
  if (list.length >= PER_IP.max || all.length >= ALL.max) { hits.set(ip, list); return true; }
  list.push(now); all.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < PER_IP.ms)) hits.delete(k);
  return false;
}

function enabled() {
  return !!process.env.ANTHROPIC_API_KEY && !/^(off|0|false|no)$/i.test(String(process.env.PRECHECK_AI || "").trim());
}

// AI 쪽 오류 → 화면에 돌려줄 [상태 코드, 이유]. 화면은 어느 쪽이든 정해진 기준의 정리로 바꾼다
function failure(e) {
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e instanceof Anthropic.NotFoundError) return [502, "ai_config"];
  if (e instanceof Anthropic.RateLimitError) return [503, "ai_busy"];
  if (e instanceof Anthropic.APIConnectionTimeoutError) return [504, "ai_timeout"];
  if (e instanceof Anthropic.APIConnectionError) return [502, "ai_unreachable"];
  if (e instanceof Anthropic.BadRequestError) return [502, "ai_bad_request"];
  if (e instanceof Anthropic.APIError) return (e.status || 0) >= 500 ? [503, "ai_busy"] : [502, "ai_error"];
  if (e instanceof Anthropic.AnthropicError) return [502, "ai_incomplete"];   // 정리(JSON)가 끝까지 오지 않았을 때
  return [500, "server_error"];
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const on = enabled();
  if (req.method === "GET") return res.status(200).json({ ok: true, enabled: on, followups: MAX_FOLLOWUPS });
  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, reason: "method_not_allowed" });
  }
  if (!on) return res.status(503).json({ ok: false, reason: "not_configured" });

  // 다른 사이트의 화면이 이 함수를 불러 쓰지 못하게 한다(브라우저는 다른 출처에서 부를 때 Origin 을 붙인다)
  const origin = req.headers.origin;
  if (origin) {
    let host = "";
    try { host = new URL(origin).host; } catch { /* 읽지 못한 Origin */ }
    if (!host || host !== req.headers.host) return res.status(403).json({ ok: false, reason: "forbidden" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== "object") return res.status(400).json({ ok: false, reason: "bad_request" });
  const mode = body.mode === "summary" || body.mode === "ask" ? body.mode : null;
  if (!mode) return res.status(400).json({ ok: false, reason: "bad_request" });
  const answers = readAnswers(body.answers);
  const ask = mode === "ask" ? readAsk(body) : null;
  if (!answers || (mode === "ask" && !ask)) return res.status(422).json({ ok: false, reason: "invalid" });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, reason: "too_many_requests" });

  const model = String(process.env.PRECHECK_MODEL || "").trim() || MODEL;
  const effort = EFFORTS.includes(process.env.PRECHECK_EFFORT) ? process.env.PRECHECK_EFFORT : "low";
  const request = {
    model,
    max_tokens: mode === "summary" ? 6000 : 3000,
    system: SYSTEM,
    output_config: { effort },
    messages: [{ role: "user", content: mode === "summary" ? summaryPrompt(answers) : askPrompt(answers, ask) }],
  };
  // 모델이 정책상 답하지 않으면 서버가 정한 대체 모델로 한 번 더 시도한다(Haiku 는 이 기능이 없어 붙이지 않는다)
  if (!/haiku/i.test(model)) Object.assign(request, { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });

  try {
    const client = hooks.client ? hooks.client() : new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, timeout: 45_000, maxRetries: 1 });
    if (mode === "summary") {
      request.output_config.format = betaJSONSchemaOutputFormat(SUMMARY_SCHEMA);
      const message = await client.beta.messages.parse(request);
      if (message.stop_reason === "refusal") return res.status(422).json({ ok: false, reason: "ai_refused" });
      const result = message.stop_reason === "max_tokens" ? null : tidySummary(message.parsed_output);
      if (!result) return res.status(502).json({ ok: false, reason: "ai_incomplete" });
      return res.status(200).json({ ok: true, result });
    }
    const message = await client.beta.messages.create(request);
    if (message.stop_reason === "refusal") return res.status(422).json({ ok: false, reason: "ai_refused" });
    const answer = tidyAnswer(message.content.filter((b) => b.type === "text").map((b) => b.text).join("\n"));
    if (!answer) return res.status(502).json({ ok: false, reason: "ai_incomplete" });
    return res.status(200).json({ ok: true, answer, left: MAX_FOLLOWUPS - ask.history.length - 1 });
  } catch (e) {
    const [status, reason] = failure(e);
    // 운영자가 원인을 알 수 있게 종류만 적는다. 답의 내용 · 키는 적지 않는다
    console.error("[api/precheck]", mode, reason, (e && e.status) || "", reason === "server_error" ? String((e && e.name) || "") : "");
    return res.status(status).json({ ok: false, reason });
  }
}

export { hooks };
