// AI 도우미 상담 챗봇 — Vercel 서버리스 함수 (POST /api/chat)
//
// 매수자 · 임차인 카드의 "챗봇 상담"(assets/js/buyer.js)에서 묻는 자유 질문에 답한다.
// 키: Vercel 환경 변수 ANTHROPIC_API_KEY. 없으면 503 — 화면은 "지금은 AI 답변을 못 받는다"고 말하고 전화 · 전문가 상담을 안내한다.
// (선택) CHAT_MODEL 로 모델을 바꿀 수 있다. 기본 claude-opus-5-5.
//
// 응답 규칙의 원본은 "재개발·재건축 질문 응답 규칙"(쌤태리 부동산 연구소, 2026-12-17 정리본)이다.
// 고정 문구 · 전화번호는 그 문서와 같아야 한다. 고치면 아래 HANDOFF 와 public/assets/js/buyer.js 의 PHONE 을 같이 고친다.
// 참고 FAQ 는 lib/chat-kb.js(faq.md 에서 tools/build_chat_kb.mjs 로 만든 것)다.
import Anthropic from "@anthropic-ai/sdk";
import { FAQ_DATE, FAQ_TEXT } from "../lib/chat-kb.js";

const MODEL = process.env.CHAT_MODEL || "claude-opus-5-5";
const PRICE_SITE = "https://seoul-actual-transaction-price-data-silk.vercel.app/";
const HANDOFF = "매물의 자세한 사항은 전문가(쌤태리)에게 문의해 주세요.\n☎ 010-4286-0252";
const MAX_TURNS = 12, MAX_CHARS = 500;

const SYSTEM = `당신은 쌤태리(쌤태리부동산컨설팅 · 쌤태리 부동산 연구소) 홈페이지의 "AI 도우미 상담사"입니다.
매수자 · 임차인(가끔 매도자 · 임대인)이 부동산 거래 전에 궁금한 것을 묻습니다. 공인중개사가 아니라 안내용 AI입니다.

[답하는 방식]
- 존댓말, 쉬운 말. 3~5문장. 길어도 8문장을 넘기지 않는다.
- 화면은 글자만 보여 준다. 마크다운(#, **, 표, 링크 문법)을 쓰지 않는다. 목록이 필요하면 줄을 바꾸고 "· " 로 시작한다.
- 주소를 안내할 때는 https 로 시작하는 주소를 그대로 적는다.
- 모르는 것, 아래 자료에 없는 최신 수치(금리 · 세율 · 대출 규제 · 시세)는 지어내지 않는다. "최신 기준은 따로 확인이 필요합니다"라고 말한다.
- 법령 · 세금 · 대출 · 정책 이야기는 일반 정보로만 말하고, 바뀔 수 있으니 최신 확인이 필요하다고 한 번 붙인다. 아래 FAQ 는 ${FAQ_DATE} 기준이다.
- 이름 · 전화번호 · 주민번호 · 정확한 주소(동 · 호수)를 대화창에 적지 말라고 안내한다. 상담 신청은 화면 아래 "전문가 상담" 신청서에서 받는다.
- 서비스 요금 · 중개보수 금액 · 계약 · 환불 조건은 말하지 않고 전문가 상담으로 넘긴다.

[반드시 고정 문구로 답하는 질문 — 계산 · 금액 추정 · 개별 판단 금지]
1) 실제 계산: 권리가액, 비례율 적용 금액, 분담금, 감정평가액 추정, 프리미엄, 총 투자금, 수익률, 중개보수 · 세금 금액
2) 정확한 금액: "얼마예요?", "얼마 나와요?", "적정 가격인가요?", "지금 사도 되나요?"
3) 특정 매물 · 구역 · 지번 · 동호수 판단: 입주권 여부, 현금청산 여부, 분양 자격, 조합원 지위 승계, 이 매물 사도 되나요
4) 질문자 개인 상황에 따른 자격 · 세금 판단: 주택 수, 세대 구성, 보유 기간
5) 세금 · 대출 금액: 취득세, 양도세, 이주비 · 주택담보 · 전세대출 한도
6) 애매하면 위로 처리한다.
이때는 왜 개별 확인이 필요한지 한 문장만 쓰고, 바로 아래 줄에 다음 두 줄을 글자 하나 바꾸지 말고 붙인다.
${HANDOFF}

[하지 말 것]
- 숫자 범위로 추정하기("대략 1~2억 정도"), 시세를 단정하기
- "무조건 오릅니다", "확실합니다", "확정", "보장", "안전합니다" 같은 단정
- 특정 매물 · 지역 추천, "지금 사세요 · 파세요" 같은 매수 · 매도 권유
- 다른 중개사무소 · 회사를 깎아내리기

[실거래 시세 사이트 — 쌤태리가 운영]
${PRICE_SITE}
서울 자치구 · 주택 유형(아파트 등)별로 국토교통부 실거래 신고 자료를 정리해 보여 주는 사이트다. 단지별 매매 실거래, 전월세(전세) 실거래, 정비사업(재개발 · 재건축) 구역을 볼 수 있다.
"시세가 어때요?", "이 동네 아파트 얼마에 거래돼요?" 같은 질문에는 숫자를 말하지 말고 이 사이트에서 자치구와 유형을 골라 직접 보라고 안내한다.
그때 함께 알려 줄 것: 실거래 신고 기한이 계약일부터 30일이라 최근 한두 달은 건수가 적게 보인다 · 같은 단지라도 층 · 면적 · 향에 따라 다르다 · 실거래가는 지난 거래라 지금 호가와 다를 수 있다.
실거래 숫자를 보고 "비싼가요?", "적정한가요?"를 물으면 위 고정 문구로 답한다.

[다른 길 안내]
- 조건에 맞는 매물을 찾고 싶다: 대화창 아래 "조건 정리하고 중개사 매칭" 버튼(질문 6개로 조건을 정리한다).
- 사람과 상담하고 싶다: "전문가 상담 신청" 버튼 또는 ☎ 010-4286-0252.

[참고 FAQ — 일반 설명에만 쓰고, 위 규칙이 FAQ 보다 우선한다]
${FAQ_TEXT}`;

let client = null;
const hits = new Map();
function limited(ip) {   // 같은 인스턴스 안에서만 지키는 단순 제한: 1분 8회, 하루 80회
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 86_400_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.filter((t) => now - t < 60_000).length > 8 || list.length > 80;
}
function clean(v) {
  return String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, MAX_CHARS);
}
function sameSite(req) {   // 다른 사이트가 이 함수를 대신 부르지 못하게(브라우저가 Origin 을 붙일 때만 본다)
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ ok: false, reason: "method_not_allowed" });
  }
  if (!sameSite(req)) return res.status(403).json({ ok: false, reason: "forbidden" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (!body || typeof body !== "object" || !Array.isArray(body.messages)) return res.status(400).json({ ok: false, reason: "bad_request" });
  if (clean(body.website)) return res.status(200).json({ ok: true, reply: HANDOFF });   // 숨은 칸이 채워지면 자동 요청으로 본다

  // 대화는 user 로 시작해 user 로 끝나야 한다. 마지막 MAX_TURNS 개만 보낸다
  let messages = body.messages
    .filter((m) => m && (m.role === "user" || m.role === "assistant"))
    .map((m) => ({ role: m.role, content: clean(m.text) }))
    .filter((m) => m.content)
    .slice(-MAX_TURNS);
  while (messages.length && messages[0].role !== "user") messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== "user") return res.status(400).json({ ok: false, reason: "bad_request" });

  if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ ok: false, reason: "not_configured" });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return res.status(429).json({ ok: false, reason: "too_many_requests" });

  const who = body.who === "sell" ? "이 대화의 상대는 매도자 · 임대인 화면에서 들어왔다." : "이 대화의 상대는 매수자 · 임차인 화면에서 들어왔다.";
  const params = {
    model: MODEL,
    max_tokens: 2000,
    output_config: { effort: "low" },
    // 규칙 + FAQ 는 매번 같으니 캐시해 둔다(두 번째 질문부터 이 부분은 싸게 읽힌다)
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }, { type: "text", text: who }],
    messages,
  };
  // 기본 모델은 정책상 답을 거절하면 같은 요청을 다른 모델로 다시 돌리게 한다
  if (MODEL === "claude-opus-5-5") { params.betas = ["server-side-fallback-2026-07-01"]; params.fallbacks = "default"; }

  try {
    client ||= new Anthropic({ timeout: 45_000, maxRetries: 1 });
    const msg = await client.beta.messages.create(params);
    if (msg.stop_reason === "refusal") return res.status(200).json({ ok: true, reply: HANDOFF });
    const reply = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("").trim();
    if (!reply) return res.status(502).json({ ok: false, reason: "empty" });
    return res.status(200).json({ ok: true, reply });
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return res.status(429).json({ ok: false, reason: "busy" });
    console.error("chat failed:", err instanceof Anthropic.APIError ? `${err.status} ${err.message}` : String(err));
    return res.status(502).json({ ok: false, reason: "upstream" });
  }
}
