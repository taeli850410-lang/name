/* AI 사전 점검 — 단계별 상담 + AI 답변 (사장님 요청 2026-12-19)
   · /consulting/check/ : 다섯 단계(분야 → 물건 → 상황 → 자금 → 확인)를 한 번에 한 질문씩 묻고,
     끝에서 「AI 답변 받기」를 누르면 답한 내용을 서버 함수(/api/precheck)로 보내 AI 가 정리한 답을 받는다.
     AI 가 꺼져 있거나 답이 오지 않으면 아래 규칙(recommend · prepList)으로 정리한다.
   · /consulting/apply/ : 정리한 내용을 신청서 칸에 옮겨 적는다(직접 쓴 값은 건드리지 않는다).
   이름 · 연락처는 여기서 받지 않는다. 답은 「AI 답변 받기」 · 「물어보기」를 누를 때만 서버로 가고, 그 전에는 이 기기의 sessionStorage 에만 둔다.
   서버가 받아들이는 보기는 lib/precheck-data.js 에 같은 값으로 있다 — "내용" 구역을 고치면 그 파일도 고친다(ops/tests/precheck.test.mjs 가 맞춰 본다).
   모양은 check.css */
(function () {
  "use strict";

  var APPLY_URL = "/consulting/apply/", PRICING_URL = "/consulting/#pricing";
  var AI_URL = "/api/precheck";       // 켜져 있는지(GET) · AI 답변(POST)
  var STATE_KEY = "st-check-state";   // 진행 중인 답 — 새로 고쳐도 이어서 한다
  var AI_KEY = "st-check-ai";         // 받은 AI 답변 — 같은 답이면 다시 부르지 않는다
  var AI_ON_KEY = "st-check-ai-on";   // AI 가 켜져 있는지 지난번에 확인한 값
  var HANDOFF_KEY = "st-check";       // 신청서로 넘기는 값 — 신청서가 읽고 바로 지운다
  var AI_WAIT = 55000;                // AI 답변을 기다리는 시간(ms)

  /* ======================= 내용: 여기만 고치면 질문 · 문구 · 추천이 바뀐다 ======================= */
  var STEPS = ["분야", "물건", "상황", "자금", "확인"];

  /* 분야별 checks 는 상담 페이지(#services) 분야 카드의 세 줄과 같은 문구다. 한쪽을 고치면 다른 쪽도 고친다 */
  var FIELDS = [
    { v: "apt", label: "아파트", ph: "예: ○○동 ○○아파트", checks: ["단지·평형별 실거래가 흐름", "등기 권리관계와 전세가율", "대출·세금 규제"] },
    { v: "villa", label: "빌라 · 오피스텔", ph: "예: ○○동 ○○빌라", checks: ["위반건축물 여부와 건축물 용도", "전세보증금과 선순위 채권", "대지지분과 사용승인일"] },
    { v: "land", label: "토지", ph: "예: ○○군 ○○리 123", checks: ["용도지역·지목과 행위 제한", "도로에 접했는지(맹지 여부)", "농지·산지 취득 절차"] },
    { v: "store", label: "상가", ph: "예: ○○동 ○○상가 1층", checks: ["업종 제한과 건축물 용도", "임대차 조건과 권리금", "수익률과 공실 위험"] },
    { v: "building", label: "빌딩", ph: "예: ○○동 ○○빌딩", checks: ["층별 임대 현황과 실제 순수익", "용적률과 증축·리모델링 여지", "대출 이자와 보유 비용"] },
    { v: "redev", label: "재개발 · 재건축", ph: "예: ○○재개발구역", checks: ["조합원 입주권 요건", "권리가액과 추정 분담금", "사업 단계와 지연 위험"] },
    { v: "any", label: "아직 정하지 못했어요", short: "분야 미정", ph: "예: ○○동, ○○역 근처", checks: ["권리관계", "용도", "실거래가", "임대수익"], skip: true }
  ];
  var STAGES = [
    { v: "explore", label: "알아보는 중이에요", short: "알아보는 중", ack: "알아보는 단계로 적어 두겠습니다." },
    { v: "buy", label: "매수 계약을 앞두고 있어요", short: "매수 계약 전", ack: "계약 전이라면 <b>3개월 이내 발급한 등기사항전부증명서</b>를 미리 준비해 두시면 좋습니다." },
    { v: "own", label: "이미 보유하고 있어요", short: "보유 중", ack: "보유 중인 물건 점검으로 적어 두겠습니다." },
    { v: "sell", label: "매도를 생각하고 있어요", short: "매도 검토", ack: "매도를 검토 중인 것으로 적어 두겠습니다." },
    { v: "rent", label: "임차(전세 · 월세) 계약 예정이에요", short: "임차 계약 예정", ack: "임차 계약 예정으로 적어 두겠습니다." }
  ];
  /* 아래 세 목록의 글자는 신청서(/consulting/apply/) 선택 칸의 글자와 똑같아야 옮겨 적힌다(시험이 확인한다) */
  var PURPOSES = ["실거주", "투자", "실거주와 투자 모두"];
  var BUDGETS = ["3억 원 이하", "3억 ~ 5억 원", "5억 ~ 10억 원", "10억 원 이상"];
  var HOMES = ["무주택", "1주택", "2주택 이상", "입주권·분양권 보유"];
  var OWN_PURPOSE = "보유 중인 물건 점검";
  var SKIP = "답하지 않을게요";
  var NO_AREA = "아직 정한 곳이 없어요";

  /* 신청서 「희망 서비스」 값(value)과 한 줄 설명. 설명은 상담 페이지의 서비스 소개에서 가져왔다 */
  var SERVICES = {
    basic: { value: "아직 모르겠어요", name: "기초 상담에서 안내", why: "처음이라면 60분 기초 상담에서 상황에 맞는 서비스를 안내해 드립니다." },
    redev: { value: "재개발 기초 상담", name: "재개발 기초 상담", why: "기초 상담에서 확인 범위와 맞는 서비스를 먼저 정합니다." },
    zone: { value: "재개발 정비구역 분석", name: "재개발 정비구역 분석", why: "구역 개요, 추진 단계와 고시 이력, 정비계획, 위험요인을 한 보고서로 정리합니다." },
    item: { value: "재개발 투자 물건 분석", name: "재개발 투자 물건 분석", why: "등기·건축물대장·토지대장을 대조하고 종전자산 추정 범위, 초기투자금·총투자비 시뮬레이션을 제공합니다." },
    rights: { value: "조합원 입주권 검토 지원", name: "조합원 입주권 검토 지원", why: "조례상 분양대상 요건과 조합원 지위 양도 제한을 자료로 검토합니다. 결과는 검토 의견이며 법적 확정이 아닙니다." },
    biz: { value: "재개발 사업성 분석", name: "재개발 사업성 분석", why: "비례율 3개 시나리오와 공사비·일반분양가·사업기간 변화에 따른 분담금 영향을 수치로 보여 드립니다." }
  };
  /* AI 가 꺼져 있거나 답이 오지 않을 때의 추천 규칙: 재개발에서 하나만 골랐을 때만 그 항목의 서비스를 권하고, 나머지는 기초 상담으로 보낸다 */
  function recommend() {
    if (a.field.v !== "redev") return SERVICES.basic;
    var f = a.focus.v, c = fieldOf("redev").checks;
    if (f.length !== 1) return SERVICES.redev;
    if (f[0] === c[0]) return SERVICES.rights;
    if (f[0] === c[1]) return a.stage.v === "own" ? SERVICES.biz : SERVICES.item;
    return SERVICES.zone;
  }
  /* 준비 자료는 신청서 옆 안내(「상담 전에 준비하면 좋은 자료」)와 같은 문구다 */
  function prepList() {
    var list = ["물건 지번 주소, 매도 희망가, 임대차 현황", "3개월 이내 발급한 등기사항전부증명서"];
    if (a.field.v === "redev") list.push("조합 안내문, 분양신청 안내서");
    else if (a.field.v === "any") list.push("재개발 물건이면 조합 안내문, 분양신청 안내서");
    list.push("본인 세대의 보유 주택 현황");
    return list;
  }
  var INTRO = "<p>안녕하세요, <b>쌤태리부동산컨설팅</b>입니다. 차례로 여쭙겠습니다.</p>";
  var ASK = {
    field: function () { return "<p><b>어떤 부동산</b>을 보고 계신가요?</p>"; },
    area: function () { return "<p><b>관심 지역이나 물건</b>을 알려 주세요.<br>동 이름, 단지명, 구역명 어느 것이든 좋습니다.</p><p class=\"ck-sub\">동 · 호수는 적지 않아도 됩니다.</p>"; },
    stage: function () { return "<p>지금 <b>어느 단계</b>이신가요?</p>"; },
    purpose: function () { return "<p><b>목적</b>은 어디에 가까우세요?</p>"; },
    budget: function () { return "<p><b>투입 가능한 자기자금</b>은 어느 정도인가요?</p><p class=\"ck-sub\">대출을 뺀 금액 기준입니다. 답하지 않으셔도 됩니다.</p>"; },
    homes: function () { return "<p><b>세대가 보유한 주택 수</b>도 알려 주세요.</p><p class=\"ck-sub\">대출 · 세금 규제가 주택 수에 따라 달라져서 여쭙니다.</p>"; },
    focus: function () { return "<p>마지막입니다. 상담에서 <b>가장 먼저 확인하고 싶은 것</b>을 골라 주세요.</p><p class=\"ck-sub\">여러 개 골라도 되고, 고르지 않아도 됩니다.</p>"; }
  };
  /* 답을 받은 뒤 다음 질문 앞에 붙는 한마디 */
  var ACK = {
    field: function () {
      var f = fieldOf(a.field.v);
      if (f.v === "any") return "<p>분야가 정해지지 않아도 괜찮습니다. 상담에서 함께 좁혀 갑니다.</p>";
      return "<p><b>" + esc(f.label) + "</b> 기준으로 정리하겠습니다.</p><p class=\"ck-sub\">이 분야에서 먼저 보는 것: " + esc(f.checks.join(" · ")) + "</p>";
    },
    area: function () { return a.area.v ? "<p>「" + esc(a.area.v) + "」로 적어 두겠습니다.</p>" : "<p>정한 곳이 없어도 괜찮습니다.</p>"; },
    stage: function () { return "<p>" + stageOf(a.stage.v).ack + "</p>"; },
    purpose: function () { return ""; },
    budget: function () { return a.budget.v ? "<p>확인했습니다.</p>" : ""; },
    homes: function () { return ""; },
    focus: function () { return ""; }
  };
  /* AI 로 보내기 직전에 보여 주는 안내. 고칠 때는 사실과 맞는지 먼저 본다(어디로 가는지 · 저장하는지) */
  var CONSENT = "누르면 답하신 내용이 AI 답변을 만드는 데 쓰이도록 미국 Anthropic의 AI(Claude)로 전송됩니다. 쌤태리 서버에는 저장하지 않습니다. 이름 · 연락처 · 주민등록번호는 적지 마세요.";
  var AI_NOTE = "AI가 작성한 답이라 사실과 다른 내용이 있을 수 있습니다. 분석 결과나 투자 판단이 아니며, 정확한 내용은 상담에서 확인합니다. 투자수익, 조합원 입주권 취득, 사업 일정은 보장하지 않습니다.";
  var RULE_NOTE = "사전 점검은 답하신 내용을 정리한 것으로, 분석 결과나 투자 판단이 아닙니다. 투자수익, 조합원 입주권 취득, 사업 일정은 보장하지 않습니다.";
  /* AI 답변을 받지 못했을 때 보여 주는 말 (서버가 돌려준 이유 → 문장) */
  var AI_FAIL = {
    too_many_requests: "요청이 몰려 잠시 쉬고 있습니다. 10분쯤 뒤에 다시 눌러 주세요.",
    ai_refused: "AI가 이 내용에는 답하지 않았습니다. 적은 내용을 고친 뒤 다시 받아 보세요.",
    ai_busy: "AI 사용이 몰려 답을 받지 못했습니다. 잠시 뒤 다시 눌러 주세요.",
    timeout: "AI 답변이 늦어져 기다리기를 멈췄습니다. 잠시 뒤 다시 눌러 주세요.",
    not_configured: "지금은 AI 답변을 쓸 수 없습니다.",
    other: "AI 답변을 받지 못했습니다. 잠시 뒤 다시 눌러 주세요."
  };
  /* ======================= 내용 끝 ======================= */

  var STEP_OF = { field: 0, area: 1, stage: 2, purpose: 2, budget: 3, homes: 3, focus: 4 };
  var ROWS = [["field", "분야"], ["area", "지역 · 물건"], ["stage", "단계"], ["purpose", "목적"], ["budget", "자기자금"], ["homes", "보유 주택"], ["focus", "먼저 확인"]];

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c]; }); }
  function pick(list, v) { for (var i = 0; i < list.length; i++) if (list[i].v === v) return list[i]; return null; }
  function fieldOf(v) { return pick(FIELDS, v); }
  function stageOf(v) { return pick(STAGES, v); }
  function has(list, v) { return list.indexOf(v) >= 0; }
  function svcOf(value) { for (var k in SERVICES) if (SERVICES[k].value === value) return SERVICES[k]; return null; }

  /* ---------------- 신청서에 옮겨 적기 (/consulting/apply/) ---------------- */
  var form = document.getElementById("consult-form");
  if (form) {
    var d = null;
    try { d = JSON.parse(sessionStorage.getItem(HANDOFF_KEY)); sessionStorage.removeItem(HANDOFF_KEY); } catch (e) {}
    if (d && typeof d === "object") {
      var put = function (id, v) {   // 비어 있는 칸만 채운다. 선택 칸은 같은 글자의 보기가 있을 때만
        var el = document.getElementById(id);
        if (!el || !v || el.value) return;
        v = String(v);
        if (el.tagName === "SELECT") { for (var i = 0; i < el.options.length; i++) if (el.options[i].value === v) el.value = v; }
        else el.value = v.slice(0, el.maxLength > 0 ? el.maxLength : 2000);
      };
      put("f-area", d.area); put("f-service", d.service); put("f-budget", d.budget); put("f-homes", d.homes); put("f-purpose", d.purpose);
      var msg = document.getElementById("f-message");
      if (msg && d.message) {
        var m = String(d.message).slice(0, 1200);
        msg.value = /^(\[[^\]]*\]\s*)?$/.test(msg.value) ? m : msg.value + "\n\n" + m;   // 직접 쓴 글은 지우지 않는다
      }
      var note = document.createElement("div");
      note.className = "memo ck-filled";
      note.setAttribute("role", "status");
      note.style.marginBottom = "16px"; note.style.borderColor = "var(--accent)";
      note.innerHTML = "<p class=\"memo-title\"><span class=\"ms\" aria-hidden=\"true\">fact_check</span>사전 점검 내용을 옮겨 적었습니다</p>" +
        "<p class=\"body-sm text-sub\">성함과 연락처를 적고 동의에 표시한 뒤 보내 주세요. 옮겨 적은 내용은 고칠 수 있습니다.</p>";
      form.parentNode.insertBefore(note, form);
      if (window.stPaintIcons) window.stPaintIcons(note);
    }
  }

  /* ---------------- 사전 점검 화면 (/consulting/check/) ---------------- */
  var app = document.getElementById("check-app");
  if (!app) return;

  var a = {};        // 답: { field: {v}, area: {v}, …, focus: {v: [], note: ""} }
  var stash = {};    // 앞 질문을 고치는 동안 치워 둔 뒤쪽 답 — 다시 답하면 되살린다
  var pending = false, timer = 0, lastGo = "";
  /* AI 답변: status = idle(받지 않음) · loading · done · error.  seq 는 답이 바뀐 뒤 늦게 온 응답을 버리려고 센다 */
  var ai = { status: "idle", result: null, why: "", qa: [], asking: false, askQ: "", askErr: "", max: 3, seq: 0, ctl: null };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(pointer: fine)").matches;

  function plan() {
    var s = a.stage && a.stage.v, p = ["field", "area", "stage"];
    if (!s || s === "explore" || s === "buy") p.push("purpose");   // 보유 · 매도 · 임차는 목적을 묻지 않는다
    p.push("budget");
    if (s !== "rent") p.push("homes");                             // 임차는 보유 주택을 묻지 않는다
    p.push("focus");
    return p;
  }
  function current() { var p = plan(); for (var i = 0; i < p.length; i++) if (!a[p[i]]) return p[i]; return null; }

  function valid(q, o) {
    if (!o || typeof o !== "object") return false;
    if (q === "field") return !!fieldOf(o.v);
    if (q === "area") return typeof o.v === "string" && o.v.length <= 120;
    if (q === "stage") return !!stageOf(o.v);
    if (q === "purpose") return o.v === "" || has(PURPOSES, o.v);
    if (q === "budget") return o.v === "" || has(BUDGETS, o.v);
    if (q === "homes") return o.v === "" || has(HOMES, o.v);
    if (q === "focus") {
      var f = a.field && fieldOf(a.field.v);
      if (!f || !Array.isArray(o.v) || typeof o.note !== "string" || o.note.length > 500) return false;
      for (var i = 0; i < o.v.length; i++) if (!has(f.checks, o.v[i])) return false;
      return true;
    }
    return false;
  }
  /* 화면에 보이는 답 글자는 저장된 글이 아니라 값에서 다시 만든다 */
  function show(q, short) {
    var o = a[q];
    if (!o) return "";
    if (q === "field") { var f = fieldOf(o.v); return short && f.short ? f.short : f.label; }
    if (q === "area") return o.v || NO_AREA;
    if (q === "stage") { var s = stageOf(o.v); return short ? s.short : s.label; }
    if (q === "focus") {
      var t = o.v.join(", ");
      if (short) return t || (o.note ? "메모만 남김" : "고르지 않음");
      return (t || "특별히 고르지 않았어요") + (o.note ? "\n" + o.note : "");
    }
    return o.v || (short ? "답하지 않음" : SKIP);
  }
  function save() { try { sessionStorage.setItem(STATE_KEY, JSON.stringify(a)); } catch (e) {} }
  function load() {
    var raw = null;
    try { raw = JSON.parse(sessionStorage.getItem(STATE_KEY)); } catch (e) {}
    if (!raw || typeof raw !== "object") return;
    for (var guard = 0; guard < 10; guard++) {
      var q = current();
      if (!q || !valid(q, raw[q])) break;
      a[q] = q === "focus" ? { v: raw[q].v.slice(0, 6), note: raw[q].note } : { v: raw[q].v };
    }
  }

  function setAnswer(q, o) {
    if (!valid(q, o)) return;
    aiClear();   // 답이 바뀌면 앞서 받은 AI 답변은 맞지 않는다
    a[q] = o;
    var p = plan();
    for (var i = p.indexOf(q) + 1; i < p.length; i++) {   // 고치느라 치워 둔 뒤쪽 답을 되살린다(지금도 맞는 것만)
      var k = p[i];
      if (a[k]) continue;
      if (stash[k] && valid(k, stash[k])) { a[k] = stash[k]; delete stash[k]; } else break;
    }
    save();
    clearTimeout(timer);
    if (reduce) { pending = false; render({ move: true }); return; }
    pending = true; render({});
    timer = setTimeout(function () { pending = false; render({ move: true }); }, 420);
  }
  function rewind(q) {
    var p = plan(), i = p.indexOf(q);
    if (i < 0) return;
    clearTimeout(timer); pending = false;
    aiClear();
    for (var j = i; j < p.length; j++) if (a[p[j]]) { if (j > i) stash[p[j]] = a[p[j]]; delete a[p[j]]; }
    save();
    render({ move: true });
  }
  function reset() {
    clearTimeout(timer); pending = false; a = {}; stash = {};
    aiClear();
    save();
    render({ move: true, top: true });
  }

  /* ---------------- AI 답변 ---------------- */
  /* 서버로 보내는 답. 서버(lib/precheck.js readAnswers)가 같은 보기로 다시 확인한다 */
  function payload() {
    return {
      field: a.field.v, area: a.area.v, stage: a.stage.v, purpose: a.purpose ? a.purpose.v : "", budget: a.budget.v,
      homes: a.homes ? a.homes.v : "", focus: a.focus.v, note: a.focus.note
    };
  }
  function str(v, max) { return typeof v === "string" && v.length > 0 && v.length <= max; }
  function strs(v, n, max) {
    if (!Array.isArray(v) || v.length > n) return false;
    for (var i = 0; i < v.length; i++) if (!str(v[i], max)) return false;
    return true;
  }
  /* 받은 정리가 화면에 그릴 수 있는 모양인지 (서버 응답 · 저장해 둔 값 모두 여기를 지난다) */
  function okResult(r) {
    if (!r || typeof r !== "object" || !str(r.summary, 600) || !Array.isArray(r.checks) || !r.checks.length || r.checks.length > 6) return false;
    for (var i = 0; i < r.checks.length; i++) if (!r.checks[i] || !str(r.checks[i].title, 80) || !str(r.checks[i].why, 400)) return false;
    return strs(r.prepare, 6, 200) && strs(r.questions, 6, 300) && !!svcOf(r.service) && typeof r.service_reason === "string" && r.service_reason.length <= 400;
  }
  function aiSave() {
    try {
      if (ai.status === "done") sessionStorage.setItem(AI_KEY, JSON.stringify({ sig: JSON.stringify(payload()), result: ai.result, qa: ai.qa }));
      else sessionStorage.removeItem(AI_KEY);
    } catch (e) {}
  }
  function aiLoad() {   // 새로 고쳐도 같은 답이면 받은 AI 답변을 다시 보여 준다(다시 부르지 않는다)
    if (current()) return;
    var raw = null;
    try { raw = JSON.parse(sessionStorage.getItem(AI_KEY)); } catch (e) {}
    if (!raw || raw.sig !== JSON.stringify(payload()) || !okResult(raw.result)) return;
    ai.status = "done"; ai.result = raw.result; ai.qa = [];
    if (Array.isArray(raw.qa)) for (var i = 0; i < raw.qa.length && i < ai.max; i++) if (raw.qa[i] && str(raw.qa[i].q, 300) && str(raw.qa[i].a, 1300)) ai.qa.push({ q: raw.qa[i].q, a: raw.qa[i].a });
  }
  function aiClear() {
    ai.seq++;
    if (ai.ctl) { try { ai.ctl.abort(); } catch (e) {} ai.ctl = null; }
    ai.status = "idle"; ai.result = null; ai.why = ""; ai.qa = []; ai.asking = false; ai.askQ = ""; ai.askErr = "";
    try { sessionStorage.removeItem(AI_KEY); } catch (e) {}
  }
  function aiOff() { app.setAttribute("data-ai", "off"); try { sessionStorage.setItem(AI_ON_KEY, "0"); } catch (e) {} }
  function failText(why) { return AI_FAIL[why] || AI_FAIL.other; }

  function post(body, cb) {
    var ctl = window.AbortController ? new AbortController() : null, late = false;
    var t = setTimeout(function () { late = true; if (ctl) ctl.abort(); }, AI_WAIT);
    fetch(AI_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().then(function (j) { return j; }, function () { return null; }); })
      .then(function (j) { clearTimeout(t); cb(j && j.ok === true ? "" : (j && typeof j.reason === "string" && j.reason) || "other", j || {}); },
        function () { clearTimeout(t); cb(late ? "timeout" : "other", {}); });
    return ctl;
  }
  function requestAi() {
    if (current() || ai.status === "loading" || !window.fetch) return;
    var my = ++ai.seq;
    ai.status = "loading"; ai.why = ""; ai.result = null; ai.qa = [];
    if (!pending) render({ note: "AI가 답을 정리하고 있습니다." });
    ai.ctl = post({ mode: "summary", answers: payload() }, function (why, j) {
      if (my !== ai.seq) return;
      ai.ctl = null;
      if (!why && okResult(j.result)) { ai.status = "done"; ai.result = j.result; }
      else { ai.status = "error"; ai.why = why || "other"; if (why === "not_configured") aiOff(); }
      aiSave();
      if (!pending) render({ note: ai.status === "done" ? "AI 답변이 도착했습니다." : failText(ai.why) + " 정해진 기준으로 정리했습니다." });
    });
  }
  function askAi(q) {
    if (ai.status !== "done" || ai.asking || ai.qa.length >= ai.max) return;
    var my = ai.seq;
    ai.asking = true; ai.askQ = q; ai.askErr = "";
    render({ note: "AI가 답을 쓰고 있습니다." });
    ai.ctl = post({ mode: "ask", answers: payload(), history: ai.qa.slice(), question: q }, function (why, j) {
      if (my !== ai.seq) return;
      ai.ctl = null; ai.asking = false;
      if (!why && str(j.answer, 1300)) { ai.qa.push({ q: q, a: j.answer }); ai.askQ = ""; aiSave(); render({ note: "AI가 답했습니다.", focusAnswer: true }); }
      else { ai.askErr = failText(why || "other"); render({ note: ai.askErr }); }
    });
  }

  /* ---------------- 그리기 ---------------- */
  var on0 = null;
  try { on0 = sessionStorage.getItem(AI_ON_KEY); } catch (e) {}
  app.setAttribute("data-ai", on0 === "0" ? "off" : "on");   // 켜져 있는지는 아래 probe 가 확인해 바로잡는다
  app.innerHTML =
    "<nav class=\"ck-bar\" aria-label=\"진행 단계\"><div class=\"container\"><ol class=\"ck-steps\"></ol></div></nav>" +
    "<div class=\"container ck-body\"><div class=\"ck-grid\"><div class=\"ck-talk\"></div><aside class=\"ck-memo\" aria-label=\"지금까지 답한 내용\"></aside></div>" +
    "<p class=\"visually-hidden\" role=\"status\" aria-live=\"polite\" id=\"ck-live\"></p></div>";
  var bar = app.querySelector(".ck-bar"), stepsEl = app.querySelector(".ck-steps"), talk = app.querySelector(".ck-talk"),
    memo = app.querySelector(".ck-memo"), live = document.getElementById("ck-live"), header = document.querySelector(".site-header");

  function measure() {
    app.style.setProperty("--ck-top", (header ? header.offsetHeight : 0) + "px");
    app.style.setProperty("--ck-barh", bar.offsetHeight + "px");
  }

  function optionsOf(q) {
    var list = [], i;
    if (q === "field") for (i = 0; i < FIELDS.length; i++) list.push({ v: FIELDS[i].v, label: FIELDS[i].label, skip: FIELDS[i].skip });
    else if (q === "stage") for (i = 0; i < STAGES.length; i++) list.push({ v: STAGES[i].v, label: STAGES[i].label });
    else {
      var src = q === "purpose" ? PURPOSES : q === "budget" ? BUDGETS : HOMES;
      for (i = 0; i < src.length; i++) list.push({ v: src[i], label: src[i] });
      list.push({ v: "", label: SKIP, skip: true });
    }
    return list;
  }
  function controls(q) {
    var h = "", i;
    if (q === "area") {
      return "<form class=\"ck-form\" data-q=\"area\" novalidate><label class=\"visually-hidden\" for=\"ck-in\">관심 지역 또는 물건</label>" +
        "<input class=\"ck-input\" id=\"ck-in\" maxlength=\"120\" autocomplete=\"off\" enterkeyhint=\"next\" placeholder=\"" + esc(fieldOf(a.field.v).ph) + "\">" +
        "<button class=\"btn btn-primary\" type=\"submit\">다음</button></form>" +
        "<p class=\"ck-err\" role=\"alert\" hidden></p>" +
        "<div class=\"ck-opts\"><button type=\"button\" class=\"ck-opt is-skip\" data-q=\"area\" data-v=\"\">" + NO_AREA + "</button></div>";
    }
    if (q === "focus") {
      var c = fieldOf(a.field.v).checks;
      h = "<div class=\"ck-opts cols-1\" role=\"group\" aria-label=\"먼저 확인하고 싶은 것\">";
      for (i = 0; i < c.length; i++) h += "<button type=\"button\" class=\"ck-opt is-multi\" aria-pressed=\"false\" data-m=\"" + esc(c[i]) + "\"><span class=\"ck-box\" aria-hidden=\"true\"></span>" + esc(c[i]) + "</button>";
      /* AI 가 켜져 있으면 「AI 답변 받기」와 그 안내를, 꺼져 있으면 「정리하기」만 보인다(check.css 의 [data-ai]) */
      return h + "</div><form class=\"ck-form is-col\" data-q=\"focus\" novalidate><label class=\"ck-lab\" for=\"ck-note\">더 적고 싶은 내용 <span>(선택)</span></label>" +
        "<textarea class=\"ck-input\" id=\"ck-note\" maxlength=\"500\" placeholder=\"예: 이 상가의 수익률이 맞는지 알고 싶습니다.\"></textarea>" +
        "<div class=\"ck-go ck-ai-only\"><button class=\"btn btn-primary\" type=\"submit\" data-go=\"ai\" aria-describedby=\"ck-consent\"><span class=\"ms\" aria-hidden=\"true\">auto_awesome</span>AI 답변 받기</button>" +
        "<button class=\"btn\" type=\"submit\" data-go=\"plain\">AI 없이 정리만 보기</button></div>" +
        "<p class=\"ck-consent ck-ai-only\" id=\"ck-consent\"><span class=\"ms\" aria-hidden=\"true\">info</span><span>" + CONSENT + " <a href=\"/privacy/\" target=\"_blank\" rel=\"noopener\">개인정보 처리방침</a></span></p>" +
        "<button class=\"btn btn-primary ck-plain-only\" type=\"submit\" data-go=\"plain\"><span class=\"ms\" aria-hidden=\"true\">fact_check</span>정리하기</button></form>";
    }
    var o = optionsOf(q), cols = q === "stage" ? "cols-1" : "cols-2";
    h = "<div class=\"ck-opts " + cols + "\" role=\"group\" aria-label=\"" + STEPS[STEP_OF[q]] + "\">";
    for (i = 0; i < o.length; i++) h += "<button type=\"button\" class=\"ck-opt" + (o[i].skip ? " is-skip" : "") + "\" data-q=\"" + q + "\" data-v=\"" + esc(o[i].v) + "\">" + esc(o[i].label) + "</button>";
    return h + "</div>";
  }
  function li(text, first) {
    return "<li" + (first ? " class=\"is-first\"" : "") + "><span class=\"ms\" aria-hidden=\"true\">check</span><span>" + esc(text) + "</span>" + (first ? "<em>먼저</em>" : "") + "</li>";
  }
  function recapRows(withFix) {
    var p = plan(), h = "";
    for (var i = 0; i < ROWS.length; i++) {
      var q = ROWS[i][0];
      if (!has(p, q)) continue;
      h += "<div><dt>" + ROWS[i][1] + "</dt><dd>" + (a[q] ? "<span>" + esc(show(q, true)) + "</span>" : "<span class=\"ck-empty\">—</span>") +
        (withFix && a[q] ? "<button type=\"button\" class=\"ck-fix\" data-goto=\"" + q + "\" aria-label=\"" + ROWS[i][1] + " 다시 답하기\">고치기</button>" : "") + "</dd></div>";
    }
    return h;
  }
  var AI_K = "<p class=\"ck-ai-k\"><span class=\"ms\" aria-hidden=\"true\">auto_awesome</span>AI 답변</p>";
  /* 정리 카드의 AI 칸: 기다리는 중 · 받은 정리 · 받지 못함 · 아직 받지 않음 */
  function aiBox() {
    if (ai.status === "loading") {
      return "<div class=\"ck-ai is-wait\">" + AI_K + "<div class=\"ck-wait\" aria-hidden=\"true\"><i></i><i></i><i></i></div>" +
        "<p>AI가 답하신 내용을 읽고 정리하고 있습니다. 보통 10~30초 걸립니다.</p>" +
        "<button type=\"button\" class=\"ck-fix\" data-ai-stop>기다리지 않고 정리만 보기</button></div>";
    }
    if (ai.status === "done") return "<div class=\"ck-ai\">" + AI_K + "<p class=\"ck-ai-sum\">" + esc(ai.result.summary) + "</p></div>";
    if (ai.status === "error") {
      return "<div class=\"ck-ai is-err\">" + AI_K + "<p role=\"alert\">" + esc(failText(ai.why)) + " 아래는 정해진 기준으로 정리한 내용입니다.</p>" +
        "<button type=\"button\" class=\"btn ck-ai-only\" data-ai-go><span class=\"ms\" aria-hidden=\"true\">refresh</span>AI 답변 다시 받기</button></div>";
    }
    return "<div class=\"ck-ai is-cta ck-ai-only\">" + AI_K + "<p>답하신 내용에 맞춰 확인할 항목과 이유, 상담에서 물어볼 질문을 AI가 정리해 드립니다.</p>" +
      "<button type=\"button\" class=\"btn btn-primary\" data-ai-go aria-describedby=\"ck-consent-r\"><span class=\"ms\" aria-hidden=\"true\">auto_awesome</span>AI 답변 받기</button>" +
      "<p class=\"ck-consent\" id=\"ck-consent-r\"><span class=\"ms\" aria-hidden=\"true\">info</span><span>" + CONSENT + " <a href=\"/privacy/\" target=\"_blank\" rel=\"noopener\">개인정보 처리방침</a></span></p></div>" +
      "<div class=\"ck-ai is-off ck-plain-only\"><p>지금은 AI 답변을 쓸 수 없어, 정해진 기준으로 정리했습니다.</p></div>";
  }
  /* 정해진 기준의 정리(AI 가 꺼져 있거나 받지 않았을 때) */
  function ruleSections() {
    var f = fieldOf(a.field.v), r = recommend(), chosen = a.focus.v, prep = prepList(), i, h;
    h = "<div class=\"ck-sec\"><h3>상담에서 확인할 항목</h3><ul class=\"ck-list\">";
    for (i = 0; i < chosen.length; i++) h += li(chosen[i], true);
    for (i = 0; i < f.checks.length; i++) if (!has(chosen, f.checks[i])) h += li(f.checks[i], false);
    h += "</ul></div><div class=\"ck-sec\"><h3>상담 전에 준비하면 좋은 자료</h3><ul class=\"ck-list\">";
    for (i = 0; i < prep.length; i++) h += li(prep[i], false);
    return h + "</ul><p class=\"ck-note\">주민등록번호 뒷자리 등 불필요한 개인정보는 가리고 보내 주세요.</p></div>" +
      "<div class=\"ck-sec\"><h3>맞는 서비스</h3><p class=\"ck-svc\">" + esc(r.name) + "</p><p class=\"ck-svc-why\">" + esc(r.why) + "</p>" +
      "<p class=\"ck-note\">서비스 범위와 견적은 상담에서 확정합니다. <a href=\"" + PRICING_URL + "\">요금표 보기</a></p></div>";
  }
  /* AI 가 정리한 내용. 글자는 모두 esc 를 거친다 */
  function aiSections() {
    var r = ai.result, s = svcOf(r.service), i, h;
    h = "<div class=\"ck-sec\"><h3>상담에서 확인할 항목</h3><ul class=\"ck-list is-why\">";
    for (i = 0; i < r.checks.length; i++) h += "<li><span class=\"ms\" aria-hidden=\"true\">check</span><span><b>" + esc(r.checks[i].title) + "</b><span class=\"ck-why\">" + esc(r.checks[i].why) + "</span></span></li>";
    h += "</ul></div>";
    if (r.prepare.length) {
      h += "<div class=\"ck-sec\"><h3>상담 전에 준비하면 좋은 자료</h3><ul class=\"ck-list\">";
      for (i = 0; i < r.prepare.length; i++) h += li(r.prepare[i], false);
      h += "</ul><p class=\"ck-note\">주민등록번호 뒷자리 등 불필요한 개인정보는 가리고 보내 주세요.</p></div>";
    }
    if (r.questions.length) {
      h += "<div class=\"ck-sec\"><h3>상담에서 물어보면 좋은 질문</h3><ul class=\"ck-list is-q\">";
      for (i = 0; i < r.questions.length; i++) h += "<li><span class=\"ms\" aria-hidden=\"true\">sms</span><span>" + esc(r.questions[i]) + "</span></li>";
      h += "</ul></div>";
    }
    return h + "<div class=\"ck-sec\"><h3>맞는 서비스</h3><p class=\"ck-svc\">" + esc(s.name) + "</p><p class=\"ck-svc-why\">" + esc(r.service_reason || s.why) + "</p>" +
      "<p class=\"ck-note\">서비스 범위와 견적은 상담에서 확정합니다. <a href=\"" + PRICING_URL + "\">요금표 보기</a></p></div>";
  }
  /* AI 에게 더 물어보기(정해진 횟수까지) */
  function askHtml() {
    var left = ai.max - ai.qa.length, i, h = "<div class=\"ck-sec ck-ask\" tabindex=\"-1\"><h3>AI에게 더 물어보기<span class=\"ck-left\">" + (left > 0 ? left + "번 남음" : "모두 사용") + "</span></h3>";
    if (ai.qa.length || ai.asking) {
      h += "<div class=\"ck-qa\">";
      for (i = 0; i < ai.qa.length; i++) h += "<p class=\"ck-q\">" + esc(ai.qa[i].q) + "</p><p class=\"ck-a\" tabindex=\"-1\">" + esc(ai.qa[i].a).replace(/\n/g, "<br>") + "</p>";
      if (ai.asking) h += "<p class=\"ck-q\">" + esc(ai.askQ) + "</p><div class=\"ck-wait\" aria-hidden=\"true\"><i></i><i></i><i></i></div>";
      h += "</div>";
    }
    if (ai.asking) return h + "</div>";
    if (left <= 0) return h + "<p class=\"ck-note\">더 궁금한 점은 상담에서 이어서 확인해 드립니다.</p></div>";
    return h + "<form class=\"ck-form is-col\" data-ask novalidate><label class=\"visually-hidden\" for=\"ck-ask-in\">AI에게 물어볼 내용</label>" +
      "<textarea class=\"ck-input\" id=\"ck-ask-in\" maxlength=\"300\" placeholder=\"예: 등기사항전부증명서에서 무엇부터 보면 되나요?\">" + esc(ai.askQ) + "</textarea>" +
      "<button class=\"btn\" type=\"submit\"><span class=\"ms\" aria-hidden=\"true\">send</span>물어보기</button></form>" +
      "<p class=\"ck-err\" role=\"alert\"" + (ai.askErr ? "" : " hidden") + ">" + esc(ai.askErr) + "</p>" +
      "<p class=\"ck-note\">질문도 AI 답변을 만드는 데 쓰이도록 전송됩니다. 이름 · 연락처는 적지 마세요.</p></div>";
  }
  function resultHtml() {
    var done = ai.status === "done", wait = ai.status === "loading";
    var h = (wait ? "<p>답을 모두 받았습니다. <b>AI가 정리하는 중</b>입니다.</p>"
      : "<p>" + (done ? "AI가 정리했습니다." : "정리했습니다.") + " 이 내용으로 신청하시면 <b>성함과 연락처만</b> 더 적으시면 됩니다.</p>") +
      "<section class=\"ck-result\" aria-labelledby=\"ck-r-t\"><header class=\"ck-r-head\"><span class=\"ck-r-k\">" + (done ? "AI pre-check" : "Pre-check memo") + "</span>" +
      "<h2 id=\"ck-r-t\" tabindex=\"-1\">" + (done ? "AI 사전 점검 결과" : "사전 점검 정리") + "</h2></header>" +
      "<dl class=\"ck-dl ck-recap\">" + recapRows(false) + "</dl>" + aiBox();
    if (wait) return h + "</section>";
    return h + (done ? aiSections() : ruleSections()) +
      "<div class=\"ck-acts\"><a class=\"btn btn-primary lg\" data-apply href=\"" + esc(applyHref()) + "\"><span class=\"ms\" aria-hidden=\"true\">calendar_month</span>이 내용으로 상담 신청하기</a>" +
      "<button type=\"button\" class=\"btn\" data-copy><span class=\"ms\" aria-hidden=\"true\">content_copy</span>내용 복사</button>" +
      "<button type=\"button\" class=\"btn ghost\" data-reset><span class=\"ms\" aria-hidden=\"true\">refresh</span>처음부터 다시</button></div>" +
      "<p class=\"ck-copy\" aria-live=\"polite\"></p>" + (done ? askHtml() : "") +
      "<p class=\"ck-note\">" + (done ? AI_NOTE : RULE_NOTE) + "</p></section>";
  }

  /* opt.move: 새 질문으로 옮긴다(초점 · 스크롤).  opt.note: 자리는 그대로 두고 읽어 줄 말만 바꾼다(AI 답변이 왔을 때) */
  function render(opt) {
    var p = plan(), cur = current(), curStep = cur ? STEP_OF[cur] : STEPS.length, i, h = "", last = null;

    /* 1) 단계 막대 */
    for (i = 0; i < STEPS.length; i++) {
      var st = i < curStep ? "done" : i === curStep ? "now" : "todo";
      h += "<li data-state=\"" + st + "\"" + (st === "now" ? " aria-current=\"step\"" : "") + ">" +
        (st === "done"
          ? "<button type=\"button\" class=\"ck-step\" data-step=\"" + i + "\" aria-label=\"" + (i + 1) + "단계 " + STEPS[i] + " — 다시 답하기\"><span class=\"ck-n\"><span class=\"ms\" aria-hidden=\"true\">check</span></span><span class=\"ck-l\">" + STEPS[i] + "</span></button>"
          : "<span class=\"ck-step\"><span class=\"ck-n\">" + (i + 1) + "</span><span class=\"ck-l\">" + STEPS[i] + "</span></span>") + "</li>";
    }
    stepsEl.innerHTML = h;

    /* 2) 대화 */
    for (i = 0; i < p.length; i++) if (a[p[i]]) last = p[i];
    h = "";
    for (i = 0; i < p.length; i++) {
      var q = p[i], head = i === 0 ? INTRO : ACK[p[i - 1]]();
      if (a[q]) {
        h += "<div class=\"ck-bot\">" + head + ASK[q]() + "</div>" +
          "<div class=\"ck-me" + (q === last && opt.move !== true && pending ? " ck-in" : "") + "\"><p class=\"ck-bubble\">" + esc(show(q)).replace(/\n/g, "<br>") + "</p>" +
          (q === last ? "<button type=\"button\" class=\"ck-undo\" data-goto=\"" + q + "\"><span class=\"ms\" aria-hidden=\"true\">edit_note</span>방금 답 고치기</button>" : "") + "</div>";
      } else {
        h += pending ? "<div class=\"ck-wait\" aria-hidden=\"true\"><i></i><i></i><i></i></div>"
          : "<div class=\"ck-bot ck-now" + (opt.move ? " ck-in" : "") + "\">" + head + ASK[q]() + controls(q) + "</div>";
        break;
      }
    }
    if (!cur) h += pending ? "<div class=\"ck-wait\" aria-hidden=\"true\"><i></i><i></i><i></i></div>" : "<div class=\"ck-bot ck-now ck-done" + (opt.move ? " ck-in" : "") + "\">" + resultHtml() + "</div>";
    talk.innerHTML = h;

    /* 3) 옆 메모(PC) */
    memo.innerHTML = "<p class=\"ck-memo-k\"><span class=\"ms\" aria-hidden=\"true\">description</span>상담 메모<span class=\"ck-memo-p\">" + Math.min(curStep, STEPS.length) + " / " + STEPS.length + "</span></p>" +
      "<dl class=\"ck-dl\">" + recapRows(true) + "</dl>" +
      "<p class=\"ck-note\"><span class=\"ms\" aria-hidden=\"true\">lock</span><span>이름 · 연락처는 묻지 않습니다. <span class=\"ck-ai-only\">답한 내용은 「AI 답변 받기」를 누를 때만 AI로 전송됩니다.</span><span class=\"ck-plain-only\">답한 내용은 이 기기에만 남습니다.</span></span></p>";

    if (window.stPaintIcons) window.stPaintIcons(app);
    measure();
    if (pending) return;

    var now = talk.querySelector(".ck-now");
    if (opt.note) {   // AI 답변이 오가는 동안: 자리는 그대로, 읽어 줄 말만 바꾼다. 누른 버튼이 사라졌으면 초점을 가까운 곳에 둔다
      live.textContent = opt.note;
      var ans = talk.querySelectorAll(".ck-a");
      if (opt.focusAnswer) quiet(ans[ans.length - 1]);
      else if (!document.activeElement || document.activeElement === document.body) quiet(ai.asking ? talk.querySelector(".ck-ask") : ai.askErr ? document.getElementById("ck-ask-in") : document.getElementById("ck-r-t"));
    }
    if (opt.move) {
      live.textContent = cur ? stripTo(now) : ai.status === "loading" ? "답을 모두 받았습니다. AI가 정리하는 중입니다." : "정리했습니다. 사전 점검 정리를 확인해 주세요.";
      var target = !cur ? document.getElementById("ck-r-t") : cur === "area" ? (finePointer ? now.querySelector(".ck-input") : null) : now.querySelector(".ck-opt");
      quiet(target);
      var mes = talk.querySelectorAll(".ck-me"), anchor = opt.top ? null : mes[mes.length - 1], y = 0;
      if (anchor) y = anchor.getBoundingClientRect().top + window.pageYOffset - ((header ? header.offsetHeight : 0) + bar.offsetHeight + 14);
      else y = app.getBoundingClientRect().top + window.pageYOffset - (header ? header.offsetHeight : 0) - 150;
      window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
    }
  }
  function quiet(el) { if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } } }
  function stripTo(now) {   // 읽어 주는 글: 지금 질문의 문장만(버튼 글자는 빼고)
    var ps = now.querySelectorAll(":scope > p"), t = [];
    for (var i = 0; i < ps.length; i++) t.push(ps[i].textContent);
    return t.join(" ");
  }

  /* ---------------- 신청서로 넘기기 · 복사 ---------------- */
  function service() { return ai.status === "done" ? svcOf(ai.result.service) : recommend(); }
  function summary() {
    var f = fieldOf(a.field.v), lines = ["[사전 점검] " + (f.short || f.label) + " · " + stageOf(a.stage.v).short];
    if (a.focus.v.length) lines.push("먼저 확인하고 싶은 것: " + a.focus.v.join(", "));
    if (a.focus.note) lines.push("메모: " + a.focus.note);
    if (ai.status === "done") lines.push("AI 정리(참고): " + ai.result.summary);
    return lines;
  }
  function handoff() {
    return {
      area: a.area.v || "아직 정한 곳 없음", service: service().value, budget: a.budget.v, homes: a.homes ? a.homes.v : "",
      purpose: a.stage.v === "own" ? OWN_PURPOSE : a.purpose ? a.purpose.v : "", message: summary().join("\n")
    };
  }
  function applyHref() {   // 저장소를 못 쓰는 브라우저에서도 희망 서비스와 말머리는 주소로 넘어간다(home.js 가 읽는다)
    var f = fieldOf(a.field.v);
    return APPLY_URL + "?service=" + encodeURIComponent(service().value) + "&topic=" + encodeURIComponent(f.short || f.label);
  }
  function copyText() {
    var lines = ["[쌤태리부동산컨설팅 " + (ai.status === "done" ? "AI " : "") + "사전 점검]"], i, r = ai.result;
    for (i = 0; i < ROWS.length; i++) if (a[ROWS[i][0]]) lines.push(ROWS[i][1] + ": " + show(ROWS[i][0], true));
    if (a.focus.note) lines.push("메모: " + a.focus.note);
    if (ai.status !== "done") {
      lines.push("준비하면 좋은 자료: " + prepList().join(" / "));
      lines.push("맞는 서비스: " + recommend().name);
      return lines.join("\n");
    }
    lines.push("", "AI 답변(참고용 — 정확한 내용은 상담에서 확인)", r.summary, "", "상담에서 확인할 항목");
    for (i = 0; i < r.checks.length; i++) lines.push("- " + r.checks[i].title + ": " + r.checks[i].why);
    if (r.prepare.length) lines.push("", "준비하면 좋은 자료: " + r.prepare.join(" / "));
    if (r.questions.length) { lines.push("", "상담에서 물어보면 좋은 질문"); for (i = 0; i < r.questions.length; i++) lines.push("- " + r.questions[i]); }
    lines.push("", "맞는 서비스: " + svcOf(r.service).name);
    for (i = 0; i < ai.qa.length; i++) lines.push("", "Q. " + ai.qa[i].q, "A. " + ai.qa[i].a);
    return lines.join("\n");
  }

  /* ---------------- 누르기 ---------------- */
  app.addEventListener("click", function (e) {
    var go = e.target.closest ? e.target.closest("[data-go]") : null;
    if (go && app.contains(go)) { lastGo = go.getAttribute("data-go"); return; }   // 어느 버튼으로 보냈는지 — 이어지는 submit 이 읽는다
    var t = e.target.closest ? e.target.closest("[data-q][data-v], [data-m], [data-goto], [data-step], [data-reset], [data-apply], [data-copy], [data-ai-go], [data-ai-stop]") : null;
    if (!t || !app.contains(t) || pending) return;
    if (t.hasAttribute("data-m")) { t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true"); return; }
    if (t.hasAttribute("data-ai-go")) { requestAi(); return; }
    if (t.hasAttribute("data-ai-stop")) { aiClear(); render({ note: "정해진 기준으로 정리했습니다." }); return; }
    if (t.hasAttribute("data-goto")) { rewind(t.getAttribute("data-goto")); return; }
    if (t.hasAttribute("data-step")) {
      var p = plan(), n = Number(t.getAttribute("data-step"));
      for (var i = 0; i < p.length; i++) if (STEP_OF[p[i]] === n) { rewind(p[i]); break; }
      return;
    }
    if (t.hasAttribute("data-reset")) { reset(); return; }
    if (t.hasAttribute("data-apply")) { try { sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff())); } catch (err) {} return; }   // 링크는 그대로 따라간다
    if (t.hasAttribute("data-copy")) {
      var out = app.querySelector(".ck-copy"), text = copyText();
      var fail = function () { out.textContent = "복사하지 못했습니다. 화면의 내용을 길게 눌러 복사해 주세요."; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { out.textContent = "복사했습니다."; }, fail);
      else fail();
      return;
    }
    setAnswer(t.getAttribute("data-q"), { v: t.getAttribute("data-v") });
  });
  app.addEventListener("submit", function (e) {
    var f = e.target;
    if (!f.classList || !f.classList.contains("ck-form")) return;
    e.preventDefault();
    if (pending) return;
    if (f.hasAttribute("data-ask")) {
      var ask = f.querySelector(".ck-input"), text = ask.value.replace(/\s+/g, " ").trim().slice(0, 300), err2 = f.parentNode.querySelector(".ck-err");
      if (!text) { err2.textContent = "물어볼 내용을 적어 주세요."; err2.hidden = false; ask.focus(); return; }
      askAi(text);
    } else if (f.getAttribute("data-q") === "area") {
      var input = f.querySelector(".ck-input"), v = input.value.replace(/\s+/g, " ").trim().slice(0, 120), err = talk.querySelector(".ck-err");
      if (!v) { err.textContent = "지역이나 물건 이름을 적어 주세요. 정한 곳이 없으면 아래 버튼을 눌러 주세요."; err.hidden = false; input.focus(); return; }
      setAnswer("area", { v: v });
    } else {
      var sub = e.submitter && e.submitter.getAttribute ? e.submitter.getAttribute("data-go") : lastGo;   // 「AI 답변 받기」로 보냈을 때만 AI 를 부른다
      var on = talk.querySelectorAll(".ck-opt.is-multi[aria-pressed=\"true\"]"), list = [];
      for (var i = 0; i < on.length; i++) list.push(on[i].getAttribute("data-m"));
      setAnswer("focus", { v: list, note: f.querySelector(".ck-input").value.replace(/[ \t]+/g, " ").trim().slice(0, 500) });
      if (sub === "ai" && app.getAttribute("data-ai") !== "off") requestAi();
    }
    lastGo = "";
  });
  window.addEventListener("resize", measure);

  /* AI 가 켜져 있는지 확인한다(답은 보내지 않는다). 서버 함수가 없는 곳에서는 「정리하기」만 보인다 */
  function probe() {
    if (!window.fetch) { aiOff(); return; }
    fetch(AI_URL, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || j.enabled !== true) { aiOff(); return; }
        if (j.followups >= 0 && j.followups <= 5) ai.max = j.followups;
        app.setAttribute("data-ai", "on");
        try { sessionStorage.setItem(AI_ON_KEY, "1"); } catch (e) {}
      }, aiOff);
  }

  load();
  aiLoad();
  render({});
  probe();
})();
