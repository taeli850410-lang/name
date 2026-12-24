// 플랫폼 신청서 접수 — Vercel 서버리스 함수 (POST /api/inquiry)
//
// 매물 등록 · 매물 문의 · 제작 견적 · 제작 주문 요청 · 제휴 문의 · 도구 요청 · 퀴즈 출시 알림 · 단체 교육을 한 곳에서 받는다.
// 받을 곳은 기존 상담 접수(/api/consult)와 같은 환경 변수를 쓴다. 둘 다 넣으면 둘 다 보낸다.
//   1) 메일(Resend):  RESEND_API_KEY, CONSULT_TO_EMAIL, (선택) CONSULT_FROM_EMAIL
//   2) 웹훅:          CONSULT_WEBHOOK_URL, (선택) CONSULT_WEBHOOK_FORMAT = slack | discord | json(기본)
// 아무것도 없으면 503 을 돌려주고, 화면은 "아직 접수되지 않았습니다 · 내용 복사" 안내로 넘어간다(접수된 것처럼 보여 주지 않는다).

const KINDS = {
  listing: "매물 등록",
  "listing-ask": "매물 문의",
  "marketing-quote": "제작 맞춤 견적",
  office: "제휴 · 도입 문의",
  "quiz-notify": "재개발 퀴즈 출시 알림",
  "tool-request": "AI 도구 요청",
  "campus-group": "캠퍼스 단체 교육",
  order: "제작 주문 요청",   // 장바구니: 온라인 결제 연결 전 — 요청만 받고 결제는 담당자가 연락해 안내한다
};
const LABELS = {
  type: "매물 유형", title: "매물 이름", detail: "매물 상세", deal: "거래 방식", region: "소재지", area: "면적(㎡)", floor: "층", built: "준공 연도",
  price: "희망가 · 보증금(만 원)", rent: "월세(만 원)", movein: "입주 가능일", feature: "특징", desc: "매물 설명",
  role: "접수자 구분", addon_ai: "AI 리포트", addon_mk: "홍보 상품", name: "성함", phone: "연락처",
  office: "사무소", seats: "사용 인원", org: "기관", people: "인원", need: "필요한 것", message: "내용",
  items: "주문 내용", amount: "주문 금액(화면 표시가)", pay: "희망 결제 수단", email: "이메일",
};
const MAX = 2000;
const MAX_OF = { detail: 4000, desc: 4000 };
const REQUIRED = { listing: ["type", "region", "name", "phone"], "listing-ask": ["name", "phone"], "marketing-quote": ["name", "phone"], office: ["office", "name", "phone"], "tool-request": ["phone", "message"], "campus-group": ["org", "phone"], "quiz-notify": ["phone"], order: ["name", "phone", "items"] };

const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 8;
}
const clean = (v, max = MAX) => String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
const escapeHtml = (s) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const kstStamp = () => new Date(Date.now() + 9 * 3600_000).toISOString().replace("T", " ").slice(0, 16) + " (KST)";

async function sendEmail(kind, data, text) {
  const key = process.env.RESEND_API_KEY, to = process.env.CONSULT_TO_EMAIL;
  if (!key || !to) return null;
  const from = process.env.CONSULT_FROM_EMAIL || "쌤태리 접수 <onboarding@resend.dev>";
  const rows = Object.keys(data).map((k) => `<tr><th align="left" style="padding:6px 12px 6px 0;color:#55526F">${LABELS[k] || k}</th><td>${escapeHtml(data[k]).replace(/\n/g, "<br>")}</td></tr>`).join("");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: to.split(",").map((s) => s.trim()).filter(Boolean), subject: `[${KINDS[kind]}] ${data.title || data.name || data.office || data.org || data.phone || ""}`, text, html: `<div style="font-family:sans-serif;font-size:14px"><h2 style="font-size:17px">${KINDS[kind]}</h2><table>${rows}</table><p style="color:#686584;font-size:12px">접수 ${kstStamp()} · 개인정보 동의: 예</p></div>` }),
  });
  if (!res.ok) throw new Error(`email ${res.status}`);
  return "email";
}
async function sendWebhook(kind, data, text) {
  const url = process.env.CONSULT_WEBHOOK_URL;
  if (!url) return null;
  const format = (process.env.CONSULT_WEBHOOK_FORMAT || "json").toLowerCase();
  const body = format === "slack" ? { text } : format === "discord" ? { content: text.slice(0, 1900) } : { type: kind, receivedAt: new Date().toISOString(), data };
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`webhook ${res.status}`);
  return "webhook";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ ok: false, reason: "method_not_allowed" }); }
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== "object") return res.status(400).json({ ok: false, reason: "bad_request" });
  const kind = clean(body.kind, 40);
  if (!KINDS[kind]) return res.status(422).json({ ok: false, reason: "unknown_kind" });
  if (clean(body.website, 200)) return res.status(200).json({ ok: true }); // 자동 등록 거르기
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, reason: "too_many_requests" });

  const data = {};
  for (const k of Object.keys(LABELS)) { const v = clean(body[k], MAX_OF[k] || MAX); if (v) data[k] = v; }
  const missing = (REQUIRED[kind] || []).filter((k) => !data[k]);
  if (missing.length || body.agree !== "on") return res.status(422).json({ ok: false, reason: "invalid", missing });
  if (data.phone && !/^[0-9+\-\s()]{8,20}$/.test(data.phone)) return res.status(422).json({ ok: false, reason: "invalid_phone" });

  const text = [`[쌤태리 ${KINDS[kind]}]`, ...Object.keys(data).map((k) => `${LABELS[k] || k}: ${data[k]}`), "개인정보 수집·이용 동의: 예", `접수: ${kstStamp()}`].join("\n");
  const results = await Promise.allSettled([sendEmail(kind, data, text), sendWebhook(kind, data, text)]);
  const delivered = results.filter((r) => r.status === "fulfilled" && r.value).map((r) => r.value);
  const failed = results.filter((r) => r.status === "rejected");
  if (!delivered.length && !failed.length) return res.status(503).json({ ok: false, reason: "not_configured" });
  if (!delivered.length) { console.error("inquiry delivery failed:", failed.map((f) => String(f.reason)).join("; ")); return res.status(502).json({ ok: false, reason: "delivery_failed" }); }
  return res.status(200).json({ ok: true, delivered });
}
