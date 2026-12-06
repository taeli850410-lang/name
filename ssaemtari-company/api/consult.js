// 상담 신청 접수 — Vercel 서버리스 함수 (POST /api/consult)
//
// 받을 곳은 Vercel 프로젝트의 환경 변수로 정한다. 둘 다 넣으면 둘 다 보낸다.
//   1) 메일(Resend):   RESEND_API_KEY, CONSULT_TO_EMAIL, (선택) CONSULT_FROM_EMAIL
//   2) 웹훅:           CONSULT_WEBHOOK_URL, (선택) CONSULT_WEBHOOK_FORMAT = slack | discord | json(기본)
// 아무것도 없으면 503 을 돌려주고, 화면은 "신청서 복사" 방식으로 자동 전환된다.

const LIMITS = { name: 40, phone: 20, area: 120, service: 60, budget: 30, homes: 30, purpose: 30, message: 2000 };
const REQUIRED = ["name", "phone", "area", "service"];
const LABELS = {
  name: "성함", phone: "연락처", area: "관심 구역·물건", service: "희망 서비스",
  budget: "투입 가능 자기자금", homes: "세대 보유 주택 수", purpose: "투자 목적", message: "확인하고 싶은 내용",
};

// 같은 인스턴스 안에서만 지키는 아주 단순한 속도 제한(분당 5회)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

function clean(v, max) {
  return String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function kstStamp() {
  return new Date(Date.now() + 9 * 3600_000).toISOString().replace("T", " ").slice(0, 16) + " (KST)";
}

async function sendEmail(data, text) {
  const key = process.env.RESEND_API_KEY;
  const to = process.env.CONSULT_TO_EMAIL;
  if (!key || !to) return null;
  const from = process.env.CONSULT_FROM_EMAIL || "쌤태리 상담 접수 <onboarding@resend.dev>";
  const rows = Object.keys(LABELS)
    .map((k) => `<tr><th align="left" style="padding:6px 12px 6px 0;color:#55526F;font-weight:600">${LABELS[k]}</th><td style="padding:6px 0">${escapeHtml(data[k] || "-").replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: to.split(",").map((s) => s.trim()).filter(Boolean),
      subject: `[상담 신청] ${data.name} · ${data.service}`,
      text,
      html: `<div style="font-family:sans-serif;font-size:14px;color:#16142B"><h2 style="font-size:17px">쌤태리부동산컨설팅 상담 신청</h2><table>${rows}</table><p style="color:#686584;font-size:12px">접수 ${kstStamp()} · 개인정보 수집·이용 동의: 예</p></div>`,
    }),
  });
  if (!res.ok) throw new Error(`email ${res.status}`);
  return "email";
}

async function sendWebhook(data, text) {
  const url = process.env.CONSULT_WEBHOOK_URL;
  if (!url) return null;
  const format = (process.env.CONSULT_WEBHOOK_FORMAT || "json").toLowerCase();
  const body = format === "slack" ? { text } : format === "discord" ? { content: text.slice(0, 1900) } : { type: "consult", receivedAt: new Date().toISOString(), data };
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(`webhook ${res.status}`);
  return "webhook";
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, reason: "method_not_allowed" });
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  if (!body || typeof body !== "object") return res.status(400).json({ ok: false, reason: "bad_request" });

  // 사람이 볼 수 없는 칸이 채워져 있으면 자동 등록으로 보고 조용히 끝낸다
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });

  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, reason: "too_many_requests" });

  const data = {};
  for (const k of Object.keys(LIMITS)) data[k] = clean(body[k], LIMITS[k]);
  const missing = REQUIRED.filter((k) => !data[k]);
  if (missing.length || body.consent !== true) {
    return res.status(422).json({ ok: false, reason: "invalid", missing, consent: body.consent === true });
  }
  if (!/^[0-9+\-\s()]{8,20}$/.test(data.phone)) return res.status(422).json({ ok: false, reason: "invalid_phone" });

  const text = [
    "[쌤태리부동산컨설팅 상담 신청]",
    ...Object.keys(LABELS).map((k) => `${LABELS[k]}: ${data[k] || "-"}`),
    "개인정보 수집·이용 동의: 예",
    `접수: ${kstStamp()}`,
  ].join("\n");

  const jobs = [sendEmail(data, text), sendWebhook(data, text)];
  const results = await Promise.allSettled(jobs);
  const delivered = results.filter((r) => r.status === "fulfilled" && r.value).map((r) => r.value);
  const failed = results.filter((r) => r.status === "rejected");

  if (!delivered.length && !failed.length) return res.status(503).json({ ok: false, reason: "not_configured" });
  if (!delivered.length) {
    console.error("consult delivery failed:", failed.map((f) => String(f.reason)).join("; "));
    return res.status(502).json({ ok: false, reason: "delivery_failed" });
  }
  return res.status(200).json({ ok: true, delivered });
}
