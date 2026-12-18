/* 매수자 · 임차인 카드(메인 · 상담 페이지)를 누르면 뜨는 화면 — 사장님 요청 2026-12-14
   매도자 · 임대인 카드([data-seller])도 같은 창을 쓴다(2026-12-15): 첫 화면은 "내 매물 등록하기" 와 "상담",
   챗봇은 물건 정보를 묻는 질문으로 바뀐다.
   1) 첫 화면: "내게 맞는 매물조건" 과 "상담" 두 장
      "내게 맞는 매물조건" 은 서울 실거래 시세 지도(PRICE)로 간다. 가입 전이면 가입 화면을 먼저 거친다
   2) AI 도우미 상담사("챗봇 상담", 2026-12-17): 자유 질문에 답한다. 자주 묻는 질문 칩은 미리 쓴 답(돈 안 듦),
      직접 적은 질문은 /api/chat(Claude)이 답한다. 실패하면 실패했다고 말하고 전화 · 전문가 상담을 안내한다.
      아래에서 3) 조건 정리 · 중개사 매칭, 또는 전문가 상담 신청서로 넘어간다
   3) 매칭 화면: 요청 → 쌤태리 사이트 → 상담 챗봇(정해진 질문) → 지역 → 중개사 매칭
   끝에서 성함 · 연락처 · 동의를 받아 /api/consult 로 바로 접수하거나(2026-12-18), 상담 신청서(/consulting/apply/)에 조건을 옮겨 적는다. 모양은 buyer.css */
(function () {
  "use strict";

  /* ---------- 사장님이 채우는 곳 ----------
     지역마다 담당 중개사를 적는다. 비어 있으면 "중개사 1 … 5 · 준비 중"으로 보인다.
     예: "성수": [{ name: "홍길동", office: "○○공인중개사사무소" }]   ← 본인에게 이름을 올려도 되는지 확인한 뒤 적는다 */
  var BROKERS = { "용산": [], "마포": [], "성수": [], "자양동": [], "도곡동": [] };

  var links = document.querySelectorAll("[data-buyer], [data-seller]");
  var form = document.getElementById("consult-form");
  var PRICE = "https://seoul-actual-transaction-price-data-silk.vercel.app/";   // 바꾸면 platform.js 의 PRICE_SITE 도 함께 바꾼다
  var KEY = "st-buyer", FORM_URL = "/consulting/apply/?topic=buy", SELL_URL = "/consulting/apply/?topic=sell", LIST_URL = "/listing/", applied = "";

  /* ---------- 상담 신청서에 조건 옮겨 적기 ---------- */
  function fillForm(d) {
    var area = document.getElementById("f-area"), msg = document.getElementById("f-message"), svc = document.getElementById("f-service");
    if (svc && !svc.value) svc.value = "아직 모르겠어요";
    if (area && d.area && (!area.value || area.value === area.getAttribute("data-auto"))) { area.value = d.area; area.setAttribute("data-auto", d.area); }
    if (!msg || !d.message) return;
    var v = msg.value;
    if (applied && v.indexOf(applied) >= 0) msg.value = v.replace(applied, function () { return d.message; });
    else msg.value = /^(\[[^\]]*\]\s*)?$/.test(v) ? d.message : v + "\n\n" + d.message;   // 직접 쓴 글은 지우지 않는다
    applied = d.message;
  }
  if (form) {
    try { var saved = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); if (saved) fillForm(saved); } catch (e) {}
  }
  if (!links.length || !window.HTMLDialogElement) return;   // 안 되는 브라우저는 원래 링크대로 상담 신청서로 간다

  /* ---------- 챗봇 질문 ---------- */
  var HOME = ["역 가까이", "주차", "엘리베이터", "학교 가까이", "반려동물 가능", "햇빛 잘 드는 집"];
  var WANT = {
    "상가 · 빌딩": ["1층", "역 가까이", "큰길 쪽", "주차", "엘리베이터", "바로 영업 가능"],
    "토지": ["차가 들어가는 길", "건물을 지을 수 있는 땅", "평평한 땅", "전기 · 수도"],
    "재개발": ["입주권 요건 확인", "권리관계 확인", "바로 들어가 살 수 있는 집"],
    "사무실": ["역 가까이", "주차", "회의실", "24시간 출입", "인테리어 되어 있음", "렌트프리 협의"]
  };
  /* 규모 질문(2026-12-18, 모아처럼 사무실은 인원부터 묻는다) — 종류마다 묻는 말과 보기가 다르다 */
  var SIZE = {
    "사무실": ["몇 분이 일하실 공간인가요?", ["1 ~ 5명", "6 ~ 15명", "16 ~ 30명", "31 ~ 60명", "60명 넘게"]],
    "상가 · 빌딩": ["필요한 면적은 어느 정도인가요?", ["10평 이하", "10 ~ 30평", "30 ~ 60평", "60 ~ 100평", "100평 넘게"]],
    "토지": ["땅은 어느 정도 크기를 찾으세요?", ["50평 이하", "50 ~ 100평", "100 ~ 300평", "300평 넘게"]],
    "재개발": ["새 아파트는 어느 평형을 생각하세요?", ["59㎡ 안팎(25평형)", "84㎡ 안팎(34평형)", "그보다 큰 평형", "아직 모르겠어요"]]
  };
  var ROOMS = ["원룸", "방 2개", "방 3개", "방 4개 이상"];
  function sizeQ(kind) { return (SIZE[kind] || ["방은 몇 개 필요하세요?"])[0]; }
  function sizeO(kind) { return (SIZE[kind] || [0, ROOMS])[1]; }
  var KIND = {
    "매매": ["아파트", "빌라 · 주택", "오피스텔", "사무실", "상가 · 빌딩", "토지", "재개발"],
    "전세": ["아파트", "빌라 · 주택", "오피스텔"],
    "월세": ["사무실", "아파트", "빌라 · 주택", "오피스텔", "상가 · 빌딩"]
  };
  var MONEY = {
    "매매": ["3억 원 이하", "3억 ~ 6억 원", "6억 ~ 10억 원", "10억 ~ 15억 원", "15억 원 이상"],
    "전세": ["1억 원 이하", "1억 ~ 3억 원", "3억 ~ 5억 원", "5억 ~ 10억 원", "10억 원 이상"],
    "월세": ["월 50만 원 이하", "월 50만 ~ 100만 원", "월 100만 ~ 200만 원", "월 200만 원 이상"],
    "사무실": ["월 300만 원 이하", "월 300만 ~ 700만 원", "월 700만 ~ 1,500만 원", "월 1,500만 원 이상", "아직 모르겠어요"]   // 월세 사무실: 임대료 + 관리비
  };
  function money(a, deal) { return deal === "월세" && a.kind === "사무실" ? MONEY["사무실"] : MONEY[deal] || MONEY["매매"]; }
  var STEPS = [
    { k: "deal", name: "거래", q: function () { return "사실 건가요, 빌리실 건가요?"; }, o: function () { return ["매매", "전세", "월세"]; } },
    { k: "kind", name: "종류", q: function () { return "어떤 부동산을 찾으세요?"; }, o: function (a) { return KIND[a.deal] || KIND["매매"]; } },
    { k: "budget", name: "예산", q: function (a) { return a.deal === "전세" ? "보증금은 어느 정도 생각하세요?" : a.deal === "월세" && a.kind === "사무실" ? "관리비까지 합쳐 한 달에 얼마까지 괜찮으세요?" : a.deal === "월세" ? "한 달에 얼마까지 괜찮으세요?" : "예산은 어느 정도인가요?"; }, o: function (a) { return money(a, a.deal); } },
    { k: "size", name: "규모", q: function (a) { return sizeQ(a.kind); }, o: function (a) { return sizeO(a.kind); } },
    { k: "want", name: "꼭 필요한 것", multi: true, q: function () { return "꼭 필요한 것을 골라 주세요. 여러 개도 됩니다."; }, o: function (a) { return WANT[a.kind] || HOME; } },
    { k: "when", name: "시기", q: function () { return "언제쯤 구하시나요?"; }, o: function () { return ["바로", "3개월 안", "6개월 안", "천천히"]; } },
    { k: "region", name: "지역", q: function () { return "마지막 질문입니다. 어느 지역을 찾으세요? 지역을 누르거나 아래에 적어 주세요."; }, o: function () { return []; } }
  ];
  /* 매도자 · 임대인 챗봇: 같은 차례(거래 → 종류 → 금액 → 상태 → 시기 → 지역), 묻는 말만 다르다 */
  var SELL_DEAL = { "매매로 팔기": "매매", "전세 놓기": "전세", "월세 놓기": "월세" };
  var AREA = ["30평 이하", "30 ~ 60평", "60 ~ 100평", "100평 넘게"];
  var SELL_SIZE = {
    "사무실": ["면적은 어느 정도인가요?", AREA], "상가 · 빌딩": ["면적은 어느 정도인가요?", AREA],
    "토지": ["땅은 몇 평인가요?", SIZE["토지"][1]],
    "재개발": ["대지지분은 어느 정도인가요?", ["10평 이하", "10 ~ 20평", "20평 넘게", "모르겠어요"]]
  };
  var SELL_STEPS = [
    { k: "deal", name: "거래", q: function () { return "파실 건가요, 세를 놓으실 건가요?"; }, o: function () { return Object.keys(SELL_DEAL); } },
    { k: "kind", name: "종류", q: function () { return "어떤 부동산인가요?"; }, o: function (a) { return KIND[SELL_DEAL[a.deal]] || KIND["매매"]; } },
    { k: "budget", name: "희망 금액", q: function (a) { var d = SELL_DEAL[a.deal]; return d === "전세" ? "보증금은 어느 정도 받고 싶으세요?" : d === "월세" ? "한 달 월세는 어느 정도 생각하세요?" : "희망하는 매도가는 어느 정도인가요?"; }, o: function (a) { return money(a, SELL_DEAL[a.deal]); } },
    { k: "size", name: "규모", q: function (a) { return (SELL_SIZE[a.kind] || ["방은 몇 개인가요?"])[0]; }, o: function (a) { return (SELL_SIZE[a.kind] || [0, ROOMS])[1]; } },
    { k: "want", name: "물건 상태", multi: true, q: function () { return "물건 상태를 골라 주세요. 여러 개도 됩니다."; }, o: function () { return ["지금 비어 있음", "세입자 있음", "수리 필요", "대출 있음", "급하게 정리"]; } },
    { k: "when", name: "시기", q: function () { return "언제쯤 거래하고 싶으세요?"; }, o: function () { return ["바로", "3개월 안", "6개월 안", "시세만 먼저"]; } },
    { k: "region", name: "지역", q: function () { return "마지막 질문입니다. 물건은 어느 지역에 있나요? 지역을 누르거나 아래에 적어 주세요."; }, o: function () { return []; } }
  ];
  var BUY_STEPS = STEPS, who = "buy";
  var REGIONS = Object.keys(BROKERS), REGION_AT = STEPS.length - 1;

  /* ---------- 화면 ---------- */
  var IMG = "/assets/img/p/";
  function img(name, w, h, v, cls) { return '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + IMG + name + ".webp?v=" + v + '" width="' + w + '" height="' + h + '" alt="" decoding="async">'; }
  function ic(n) { return '<span class="ms" aria-hidden="true">' + n + "</span>"; }
  var ARROW = '<svg class="by-line" viewBox="0 0 60 16" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d="M-200 8H56M48 1.5 56 8l-8 6.5"/></svg>';
  function home(view, a, b, first) {   // 첫 화면: 제목 + 카드 두 장(두 번째는 늘 "상담")
    return '<section class="by-home" data-view="' + view + '"' + (view === "home" ? "" : " hidden") + ">" +
      '<h2 id="by-' + view + '-t">' + img("buy3-house", 130, 125, "279789c8") + "<span>" + a + ' <span class="by-u">' + b + '<svg viewBox="0 0 312 26" preserveAspectRatio="none" aria-hidden="true"><path d="M3 17C80 4 220 2 309 10M80 23c60-7 130-8 186-2"/></svg></span></span>' + img("buy3-key", 130, 150, "2939847a", "by-key") + "</h2>" +
      '<div class="by-two">' + first +
        '<div class="by-card">' + img("buy3-talk", 520, 430, "ea040889", "by-art") +
          '<h3 class="by-name">' + img("buy3-bot", 116, 106, "69071b85", "by-bot") + '상담<span class="by-tip">실시간 챗봇<br>&amp; 전문가 상담</span></h3>' +
          '<div class="by-acts"><button class="by-btn line" type="button" data-by="ask">챗봇 상담</button><a class="by-btn line" href="' + (view === "sell" ? SELL_URL : FORM_URL) + '" data-by="form">전문가 상담</a></div></div>' +
      "</div></section>";
  }
  var HTML =
    '<button class="by-x" type="button" data-by="close" aria-label="닫기">' + ic("close") + "</button>" +
    home("home", "매수자", "임차인",
      '<a class="by-card" href="' + PRICE + '" data-by="price">' + img("buy3-find", 625, 425, "686d9a4d", "by-art") +
        '<span class="by-name">내게 맞는 매물조건' + img("buy3-check", 62, 65, "df5aa65d", "by-check") + '</span><span class="by-btn">조건 찾기 시작' + ic("arrow_forward") + "</span></a>") +
    home("sell", "매도자", "임대인",
      '<a class="by-card" href="' + LIST_URL + '">' + img("sell3-list", 590, 455, "03b97683", "by-art") +
        '<span class="by-name">내 매물 등록하기' + img("buy3-check", 62, 65, "df5aa65d", "by-check") + '</span><span class="by-btn">매물 등록 시작' + ic("arrow_forward") + "</span></a>") +
    '<section class="by-flow" data-view="flow" hidden>' +
      '<button class="by-back" type="button" data-by="home">' + ic("arrow_back") + "처음 화면</button>" +
      '<div class="by-head"><h2 id="by-flow-t">매수자 · 임차인 매칭 프로세스</h2><p>상담 챗봇이 조건을 묻고, 지역을 고르면 중개사 매칭으로 이어집니다.</p></div>' +
      '<div class="by-map">' +
        '<svg class="by-wires" aria-hidden="true"></svg>' +
        '<div class="by-me"><span class="by-ring">' + img("buyer-me", 190, 190, "1a209041") + "</span><b>매수자 · 임차인</b></div>" +
        '<div class="by-arrow req">' + img("buyer-doc", 86, 92, "1cb3589e") + ARROW + "<b>요청</b></div>" +
        '<div class="by-site">' + img("buyer-site", 232, 192, "c45d1766") + "<b>쌤태리 사이트</b></div>" +
        '<div class="by-arrow">' + ARROW + "</div>" +
        '<div class="by-chat">' +
          '<div class="by-chat-h">' + img("buyer-chat", 215, 192, "66855fe7") + '<div><h3>상담 챗봇</h3><span>자동 질문 <i data-count></i></span></div><button type="button" data-by="undo" hidden>이전 질문</button></div>' +
          '<div class="by-log" role="log" aria-label="챗봇 대화" tabindex="0"></div>' +
          '<div class="by-opts" role="group" aria-label="고를 수 있는 답" tabindex="-1"></div>' +
          '<form class="by-in"><label class="visually-hidden" for="by-text">답 직접 적기</label><input id="by-text" type="text" maxlength="60" autocomplete="off" enterkeyhint="send" placeholder="직접 적어도 됩니다"><button type="submit" aria-label="보내기">' + ic("send") + "</button></form>" +
        "</div>" +
        '<div class="by-regions" role="group" aria-labelledby="by-region-t"><h3 id="by-region-t">지역</h3>' +
          REGIONS.map(function (r) { return '<button type="button" data-region="' + r + '" aria-pressed="false" disabled>' + ic("location_on") + "<span>" + r + "</span></button>"; }).join("") +
          '<button type="button" data-region="" aria-pressed="false" disabled>' + ic("edit_note") + "<span>다른 지역</span></button></div>" +
        '<div class="by-pros"><h3>중개사 매칭</h3><ol></ol></div>' +
      "</div>" +
      '<div class="by-end" hidden><div role="status"><b></b><p></p></div>' +
        '<form class="by-lead" novalidate>' +
          '<label class="visually-hidden" for="by-name">성함</label><input id="by-name" type="text" maxlength="40" autocomplete="name" placeholder="성함">' +
          '<label class="visually-hidden" for="by-phone">연락처</label><input id="by-phone" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" placeholder="연락처 (예: 010-1234-5678)">' +
          '<input class="ai-hp by-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
          '<label class="by-agree"><input id="by-agree" type="checkbox"><span>개인정보 수집·이용에 동의합니다. 상담 연락에 필요한 성함 · 연락처와 위 조건만 받고, 동의 없이 제3자에게 제공하지 않습니다.</span></label>' +
          '<p class="by-msg" role="alert"></p>' +
          '<div class="by-acts"><button class="by-btn line" type="button" data-by="reset">처음부터</button><button class="by-btn" type="submit">이 조건으로 상담 받기' + ic("arrow_forward") + "</button></div>" +
          '<a class="by-more" href="' + FORM_URL + '" data-by="apply">신청서에서 더 자세히 적기</a>' +
        "</form></div>" +
      '<p class="by-note">정해진 질문에 답하면 조건이 정리됩니다. 성함과 연락처는 마지막에 상담을 원하실 때만 받습니다.</p>' +
    "</section>" +
    '<section class="by-flow by-ask" data-view="ask" hidden>' +
      '<button class="by-back" type="button" data-by="home">' + ic("arrow_back") + "처음 화면</button>" +
      '<div class="by-head"><h2 id="by-ask-t">AI 도우미 상담사</h2><p>궁금한 것을 편하게 물어보세요. 일반적인 내용은 바로 답하고, 매물마다 달라지는 것은 전문가에게 이어 드립니다.</p></div>' +
      '<div class="by-chat ai">' +
        '<div class="by-chat-h">' + img("buyer-chat", 215, 192, "66855fe7") + '<div><h3>쌤태리 AI 도우미</h3><span>부동산 궁금증 · 실거래 시세 보는 법</span></div><button type="button" data-by="askreset" hidden>새 대화</button></div>' +
        '<div class="by-log ai-log" role="log" aria-label="AI 도우미 대화" aria-live="polite" tabindex="0"></div>' +
        '<div class="by-opts ai-opts" role="group" aria-label="자주 묻는 질문"></div>' +
        '<form class="by-in ai-in"><label class="visually-hidden" for="by-ask-text">질문 적기</label><input id="by-ask-text" type="text" maxlength="300" autocomplete="off" enterkeyhint="send" placeholder="예: 전세 계약 전에 뭘 확인해야 하나요?"><input class="ai-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><button type="submit" aria-label="보내기">' + ic("send") + "</button></form>" +
      "</div>" +
      '<div class="by-acts ai-acts"><button class="by-btn line" type="button" data-by="flow">조건 정리하고 중개사 매칭</button><a class="by-btn" href="' + FORM_URL + '" data-by="askform">전문가 상담 신청' + ic("arrow_forward") + "</a></div>" +
      '<p class="by-note">AI 답변은 일반 안내이며 틀릴 수 있습니다. 매물 · 금액 · 세금 · 대출은 전문가 확인이 필요합니다. 이름 · 연락처 · 동호수는 대화창에 적지 마세요. 질문은 답을 만들기 위해 AI 서비스(Anthropic)로 보내지고, 이 사이트에는 저장하지 않습니다.</p>' +
    "</section>";

  /* ---------- AI 도우미: 자주 묻는 질문은 미리 쓴 답(규칙: 재개발·재건축 질문 응답 규칙 2026-12-17) ---------- */
  var PHONE = "010-4286-0252";
  var HANDOFF = "매물의 자세한 사항은 전문가(쌤태리)에게 문의해 주세요.\n☎ " + PHONE;   // 고정 문구 — api/chat.js 의 HANDOFF 와 같아야 한다
  var QUICK = [
    ["실거래 시세는 어디서 보나요?", "쌤태리가 운영하는 서울 실거래 시세 사이트에서 자치구와 주택 유형을 고르면 단지별 매매 · 전세 실거래와 정비사업 구역을 볼 수 있습니다.\n" + PRICE + "\n· 실거래 신고 기한이 계약일부터 30일이라 최근 한두 달은 건수가 적게 보입니다.\n· 같은 단지라도 층 · 면적 · 향에 따라 값이 다르고, 실거래가는 지난 거래라 지금 호가와 다를 수 있습니다.\n특정 매물의 가격이 적정한지는 개별 확인이 필요합니다.\n" + HANDOFF],
    ["전세 계약 전에 무엇을 확인하나요?", "계약 전에 보통 아래를 확인합니다.\n· 등기사항증명서: 집주인이 맞는지, 근저당 · 압류 같은 권리가 얼마나 있는지\n· 건축물대장: 위반건축물 여부, 주택 용도가 맞는지\n· 먼저 들어온 세입자 보증금(다가구 · 빌라)\n· 전세보증금 반환보증에 가입할 수 있는지\n· 잔금일에 전입신고와 확정일자\n보증 가입 요건 같은 기준은 바뀔 수 있어 계약 시점에 다시 확인해야 합니다. 이 집이 괜찮은지는 서류를 보고 개별로 판단해야 합니다.\n" + HANDOFF],
    ["재개발은 어떤 순서로 진행되나요?", "재개발은 보통 이 순서로 갑니다.\n정비구역 지정 → 조합설립 → 사업시행인가 → 관리처분계획인가 → 이주 · 철거 → 착공 · 일반분양 → 입주\n뒤 단계로 갈수록 사업이 구체화되지만, 공사비나 계획 변경으로 일정과 분담금이 달라질 수 있습니다. 구역마다 지금 어느 단계인지는 실거래 시세 사이트의 정비사업 칸이나 서울시 정비사업 정보몽땅에서 확인할 수 있습니다."],
    ["입주권과 분양권은 뭐가 달라요?", "입주권은 재개발 · 재건축 구역의 집이나 땅을 가진 조합원이 새 아파트를 받을 수 있는 권리이고, 분양권은 일반분양 청약에 당첨되어 새 아파트를 받을 수 있는 권리입니다. 입주권은 분담금을 내야 하고 이주 · 철거 기간을 거치며, 분양권은 정해진 분양가를 나눠 냅니다. 세금에서도 주택 수 계산 등 다루는 방식이 달라 최신 기준 확인이 필요합니다."],
    ["분담금은 얼마나 나와요?", "분담금은 감정평가와 관리처분계획에 따라 매물마다 달라져 개별 확인이 필요합니다.\n" + HANDOFF],
    ["상담은 어떻게 신청하나요?", "아래 \"전문가 상담 신청\"을 누르면 신청서가 열립니다. 이 대화에서 물어본 질문이 신청서에 함께 옮겨집니다. 바로 통화하셔도 됩니다.\n☎ " + PHONE]
  ];

  var box, log, opts, input, end, map, wires, ans = {}, at = 0, timer = 0, begun = false, sent = false, sending = false;
  var aLog, aOpts, aInput, talk = [], asked = [], busy = false, greeted = false;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  function $(s) { return box.querySelector(s); }
  function $$(s) { return Array.prototype.slice.call(box.querySelectorAll(s)); }
  function paint(root) { var f = (window.ST && window.ST.icons) || window.stPaintIcons; if (f) f(root); }
  function zone(r) { return REGIONS.filter(function (k) { return (r || "").indexOf(k) >= 0; })[0] || ""; }   // "용산구 한남동"이라고 적어도 용산으로 본다
  function wide() { return getComputedStyle(wires).display !== "none"; }
  function reveal(el, block) { if (!wide()) el.scrollIntoView({ block: block || "end", behavior: calm.matches ? "auto" : "smooth" }); }

  function build() {
    box = document.createElement("dialog");
    box.className = "by"; box.id = "buyer"; box.innerHTML = HTML;
    document.body.appendChild(box);
    log = $(".by-log"); opts = $(".by-opts"); input = $("#by-text"); end = $(".by-end"); map = $(".by-map"); wires = $(".by-wires");
    paint(box); pros("");
    box.addEventListener("click", onClick);
    $(".by-in").addEventListener("submit", function (e) { e.preventDefault(); typed(input.value.trim()); });
    $(".by-lead").addEventListener("submit", lead);
    aLog = $(".ai-log"); aOpts = $(".ai-opts"); aInput = $("#by-ask-text");
    $(".ai-in").addEventListener("submit", function (e) { e.preventDefault(); askAI(aInput.value.trim()); });
    if (window.ResizeObserver) new ResizeObserver(draw).observe(map); else window.addEventListener("resize", draw);
  }
  function mode(m) {   // 매수 ↔ 매도: 챗봇 질문 · 제목 · 신청서 주소를 바꾸고 대화를 처음부터
    if (m === who) return;
    who = m; STEPS = m === "sell" ? SELL_STEPS : BUY_STEPS;
    var me = m === "sell" ? "매도자 · 임대인" : "매수자 · 임차인";
    $("#by-flow-t").textContent = me + " 매칭 프로세스";
    $(".by-head p").textContent = m === "sell" ? "상담 챗봇이 물건 정보를 묻고, 지역을 고르면 중개사 매칭으로 이어집니다." : "상담 챗봇이 조건을 묻고, 지역을 고르면 중개사 매칭으로 이어집니다.";
    $(".by-me b").textContent = me;
    $('[data-by="apply"]').href = m === "sell" ? SELL_URL : FORM_URL;
    $('[data-by="askform"]').href = m === "sell" ? SELL_URL : FORM_URL;
    aReset();
    clearTimeout(timer); opts.removeAttribute("data-wait"); ans = {}; at = 0; log.textContent = ""; begun = false; unsend(); state();
  }
  function priceUrl() {
    var user = null; try { user = JSON.parse(localStorage.getItem("st-user")); } catch (e) {}
    return user ? PRICE : "/login?next=" + encodeURIComponent(PRICE);
  }
  function show(view) {
    if (view === "home" && who === "sell") view = "sell";
    $('[data-by="price"]').href = priceUrl();
    $$("[data-view]").forEach(function (v) { v.hidden = v.getAttribute("data-view") !== view; });
    box.setAttribute("data-at", view);
    box.setAttribute("aria-labelledby", "by-" + view + "-t");
    box.scrollTop = 0;
    if (view === "flow") { if (!begun) { begun = true; ask(true); } draw(); }
    if (view === "ask") { if (!greeted) aHello(); aInput.focus({ preventScroll: true }); }
  }

  /* ---------- 대화 ---------- */
  function bubble(text, who) {
    var p = document.createElement("p");
    p.className = "by-b " + who; p.textContent = text;
    log.appendChild(p); log.scrollTop = log.scrollHeight;
    return p;
  }
  function chip(text, cls) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = text; b.className = cls || "";
    return b;
  }
  function options() {
    var s = STEPS[at], follow = document.activeElement === log;
    opts.textContent = "";
    if (s) s.o(ans).forEach(function (t) {
      var b = chip(t); b.setAttribute("data-a", t);
      if (s.multi) b.setAttribute("aria-pressed", "false");
      opts.appendChild(b);
    });
    if (s && s.multi) { var n = chip("없어요", "go"); n.setAttribute("data-by", "picked"); opts.appendChild(n); }
    opts.hidden = !opts.children.length;
    if (follow) (s ? at === REGION_AT ? $(".by-regions button") : opts : $(sent ? '[data-by="reset"]' : "#by-name")).focus({ preventScroll: true });   // 키보드로 이어서 답할 수 있게
  }
  function ask(hello) {
    clearTimeout(timer);
    if (document.activeElement !== input) log.focus({ preventScroll: true });
    opts.textContent = ""; opts.hidden = true; state();
    var s = STEPS[at], dots = document.createElement("p");
    if (hello) bubble("안녕하세요. 쌤태리 상담 챗봇입니다. 질문 " + STEPS.length + "개로 조건을 정리해 드립니다.", "bot");
    dots.className = "by-b bot dots"; dots.setAttribute("aria-hidden", "true"); dots.innerHTML = "<i></i><i></i><i></i>";
    log.appendChild(dots); log.scrollTop = log.scrollHeight;
    opts.setAttribute("data-wait", "");
    timer = setTimeout(function () {
      dots.remove(); opts.removeAttribute("data-wait");
      bubble(s ? s.q(ans) : "조건을 정리했습니다. " + ans.region + " 담당 중개사 매칭으로 이어집니다.", "bot");
      options();
      if (at === REGION_AT) reveal($(".by-regions")); else if (at > REGION_AT) reveal(end); else if (!hello) reveal($(".by-chat"));
    }, calm.matches ? 0 : 420);
  }
  function answer(text) {
    if (!STEPS[at] || !text || opts.hasAttribute("data-wait")) return;
    bubble(text, "me");
    ans[STEPS[at].k] = text; at++;
    input.value = "";
    ask();
  }
  function typed(text) {
    if (!text) return;
    if (at > REGION_AT) { region(text); input.value = ""; return; }
    // "아파트요"처럼 적어도 있는 답으로 알아듣는다. 여러 개 고르는 질문은 적은 그대로 둔다
    var flat = text.replace(/[\s·]/g, ""), hit = STEPS[at].multi ? null : STEPS[at].o(ans).filter(function (o) { return flat.indexOf(o.replace(/[\s·]/g, "")) >= 0; })[0];
    if (STEPS[at].multi) { var on = picked(); if (on.length) text = on.join(", ") + ", " + text; }
    answer(hit || text);
  }
  function picked() { return $$('.by-opts [aria-pressed="true"]').map(function (b) { return b.getAttribute("data-a"); }); }
  function region(r) {   // 지역 질문에 답하거나, 다 끝난 뒤 지역만 바꾼다
    if (at === REGION_AT) { answer(r); return; }
    if (at < REGION_AT || r === ans.region) return;
    bubble(r, "me"); ans.region = r; ask();
  }
  function undo() {
    if (!at) return;
    clearTimeout(timer); opts.removeAttribute("data-wait");
    at--; delete ans[STEPS[at].k];
    replay();
  }
  function replay() {   // 남은 답으로 대화를 다시 적는다
    log.textContent = "";
    var keep = at; bubble("안녕하세요. 쌤태리 상담 챗봇입니다. 질문 " + STEPS.length + "개로 조건을 정리해 드립니다.", "bot");
    for (var i = 0; i < keep; i++) { bubble(STEPS[i].q(ans), "bot"); bubble(ans[STEPS[i].k], "me"); }
    ask();
  }
  function reset() { clearTimeout(timer); opts.removeAttribute("data-wait"); ans = {}; at = 0; unsend(); log.textContent = ""; ask(true); reveal($(".by-chat"), "start"); }

  /* ---------- AI 도우미 대화 ---------- */
  function aBubble(text, cls) {   // 글자만 넣는다(HTML 로 읽지 않는다). 주소와 전화번호만 링크로 바꾼다
    var p = document.createElement("p"), re = /(https?:\/\/[^\s)]+|0\d{1,2}-\d{3,4}-\d{4})/g, last = 0, m;
    p.className = "by-b " + cls;
    while ((m = re.exec(text))) {
      if (m.index > last) p.appendChild(document.createTextNode(text.slice(last, m.index)));
      var a = document.createElement("a"), t = m[0];
      if (t.charAt(0) === "0") a.href = "tel:" + t.replace(/-/g, ""); else { a.href = t; a.target = "_blank"; a.rel = "noopener"; }
      a.textContent = t; p.appendChild(a); last = m.index + t.length;
    }
    if (last < text.length) p.appendChild(document.createTextNode(text.slice(last)));
    aLog.appendChild(p); aLog.scrollTop = aLog.scrollHeight;
    return p;
  }
  function aChips() {
    aOpts.textContent = "";
    QUICK.forEach(function (q, i) { if (asked.indexOf(q[0]) < 0) { var b = chip(q[0]); b.setAttribute("data-q", i); aOpts.appendChild(b); } });
    aOpts.hidden = !aOpts.children.length;
  }
  function aHello() {
    greeted = true;
    aBubble("안녕하세요. 쌤태리 AI 도우미입니다. " + (who === "sell" ? "집을 내놓거나 세를 놓기 전에" : "집을 사거나 구하기 전에") + " 궁금한 것을 물어보세요. 아래 자주 묻는 질문을 눌러도 됩니다.", "bot");
    aChips();
  }
  function aReset() {
    if (!aLog) return;
    aLog.textContent = ""; talk = []; asked = []; busy = false; greeted = false;
    $('[data-by="askreset"]').hidden = true;
    if (box.open && !$(".by-ask").hidden) aHello();
  }
  function aSay(text, cls) { aBubble(text, cls || "bot"); talk.push({ role: "assistant", text: text }); }
  function aQuick(i) {
    var q = QUICK[i]; if (!q || busy) return;
    aBubble(q[0], "me"); asked.push(q[0]);
    talk.push({ role: "user", text: q[0] });
    aSay(q[1]); aChips();
    $('[data-by="askreset"]').hidden = false;
  }
  function askAI(text) {
    if (!text || busy) return;
    busy = true; aInput.value = ""; asked.push(text);
    aBubble(text, "me"); talk.push({ role: "user", text: text });
    $('[data-by="askreset"]').hidden = false;
    var dots = document.createElement("p");
    dots.className = "by-b bot dots"; dots.setAttribute("aria-hidden", "true"); dots.innerHTML = "<i></i><i></i><i></i>";
    aLog.appendChild(dots); aLog.scrollTop = aLog.scrollHeight;
    var done = function (reply, failed) {
      dots.remove(); busy = false;
      if (failed) { aBubble(reply, "bot warn"); talk.pop(); } else aSay(reply);   // 못 받은 질문은 다음 요청의 대화 기록에서 뺀다
    };
    fetch("/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ who: who, messages: talk.slice(-12), website: $(".ai-hp").value })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (x) {
        if (x.d && x.d.ok && x.d.reply) return done(x.d.reply);
        var why = x.status === 503 ? "지금은 AI 답변이 연결되어 있지 않습니다." : x.status === 429 ? "질문이 많아 잠시 답을 드리지 못했습니다. 잠시 뒤 다시 물어봐 주세요." : "지금은 AI 답변을 받지 못했습니다.";
        done(why + " 위의 자주 묻는 질문을 누르시거나, 전화 또는 아래 \"전문가 상담 신청\"으로 문의해 주세요.\n☎ " + PHONE, true);
      })
      .catch(function () { done("인터넷 연결이 끊겨 질문을 보내지 못했습니다. 연결을 확인한 뒤 다시 보내 주세요. 급하시면 전화 주세요.\n☎ " + PHONE, true); });
  }
  function askMessage() {
    var qs = asked.filter(function (q) { return QUICK.every(function (x) { return x[0] !== q; }); }).slice(-5);
    return qs.length ? "[AI 도우미에게 물어본 것]\n" + qs.map(function (q) { return "· " + q; }).join("\n") : "";
  }

  /* ---------- 지역 · 중개사 ---------- */
  function pros(r) {
    var list = BROKERS[zone(r)] || [], real = list.length > 0, ol = $(".by-pros ol");
    ol.textContent = "";
    (real ? list : [1, 2, 3, 4, 5].map(function (n) { return { name: "중개사 " + n }; })).forEach(function (p, i) {
      var li = document.createElement("li"), face = document.createElement("i"), b = document.createElement("b"), s = document.createElement("small");
      li.style.setProperty("--i", i);
      face.className = "by-face"; face.style.setProperty("--n", i % 5); face.setAttribute("aria-hidden", "true");
      b.textContent = p.name; s.textContent = real ? p.office || "" : r ? "준비 중" : "";
      li.appendChild(face); li.appendChild(b); if (s.textContent) li.appendChild(s);
      ol.appendChild(li);
    });
  }
  function state() {
    var done = at > REGION_AT, r = ans.region || "";
    $("[data-count]").textContent = Math.min(at + 1, STEPS.length) + " / " + STEPS.length;
    $('[data-by="undo"]').hidden = !at;
    input.placeholder = at >= REGION_AT ? "예: 마포구 아현동" : "직접 적어도 됩니다";
    $$(".by-regions button").forEach(function (b) {
      var mine = b.getAttribute("data-region"), on = !!r && mine === zone(r);
      b.disabled = at < REGION_AT; b.setAttribute("aria-pressed", String(on));
      if (!mine) b.querySelector("span:last-child").textContent = on ? r : "다른 지역";
    });
    map.setAttribute("data-on", done ? "pros" : at === REGION_AT ? "region" : "chat");
    pros(r);
    end.hidden = !done;
    if (done) {
      $(".by-end b").textContent = [ans.deal, ans.kind, ans.size, ans.budget, r].join(" · ");
      $(".by-end p").textContent = sent ? "접수했습니다. 쌤태리가 조건을 확인하고 남겨 주신 연락처로 연락드립니다." : ((BROKERS[zone(r)] || []).length ? "" : r + " 담당 중개사는 아직 준비 중입니다. ") + "성함과 연락처를 남기시면 쌤태리가 조건을 확인하고 연락드립니다.";
    }
    draw();
  }
  function draw() {   // 챗봇 → 지역, 고른 지역 → 중개사를 잇는 선(넓은 화면에서만)
    if (!box || !box.open || $(".by-flow").hidden || !wide()) return;
    var o = map.getBoundingClientRect(), on = map.getAttribute("data-on"), d = "";
    function pt(el, right) { var b = el.getBoundingClientRect(); return [(right ? b.right + 2 : b.left - 4) - o.left, b.top + b.height / 2 - o.top]; }
    function wire(a, b, cls) { var m = (b[0] - a[0]) * .55; d += '<path class="' + cls + '" d="M' + a + "C" + (a[0] + m) + " " + a[1] + " " + (b[0] - m) + " " + b[1] + " " + b + '"/><path class="' + cls + ' tip" d="M' + (b[0] - 7) + " " + (b[1] - 6) + "L" + b + "L" + (b[0] - 7) + " " + (b[1] + 6) + '"/>'; }
    var from = pt($(".by-chat"), true), pick = $('.by-regions [aria-pressed="true"]');
    $$(".by-regions button").forEach(function (b) { wire(from, pt(b), on === "region" ? "is-on" : b === pick ? "is-pick" : ""); });
    var src = pt(pick || $$(".by-regions button")[2], true);
    $$(".by-pros li").forEach(function (li) { wire(src, pt(li), pick ? "is-pick" : ""); });
    wires.setAttribute("viewBox", "0 0 " + o.width + " " + o.height);
    wires.innerHTML = d;
  }

  /* ---------- 그 자리에서 상담 접수(2026-12-18, 모아처럼 조건 → 연락처 한 번에) ----------
     /api/consult 로 보낸다. 받을 곳(메일 · 웹훅)이 설정 안 돼 있으면 503 — 보냈다고 하지 않고 신청서 · 전화로 안내한다 */
  function note(text, cls) { var m = $(".by-msg"); m.textContent = text; m.className = "by-msg" + (cls ? " " + cls : ""); }
  function unsend() {
    sent = false; sending = false;
    if (!box) return;
    $(".by-lead").removeAttribute("data-sent"); note("");
    $$(".by-lead input, .by-lead button[type=submit]").forEach(function (el) { el.disabled = false; });
  }
  function lead(e) {
    e.preventDefault();
    if (sending || sent || at <= REGION_AT) return;
    var name = $("#by-name").value.trim(), phone = $("#by-phone").value.trim();
    if (!name) { note("성함을 적어 주세요.", "warn"); $("#by-name").focus(); return; }
    if (!/^[0-9+\-\s()]{8,20}$/.test(phone)) { note("연락처를 숫자로 적어 주세요. 예: 010-1234-5678", "warn"); $("#by-phone").focus(); return; }
    if (!$("#by-agree").checked) { note("개인정보 수집·이용에 동의해 주셔야 접수할 수 있습니다.", "warn"); $("#by-agree").focus(); return; }
    sending = true; note("보내는 중입니다…");
    var go = $(".by-lead button[type=submit]"); go.disabled = true;
    var fail = function (text) { sending = false; go.disabled = false; note(text + "\n☎ " + PHONE, "warn"); };
    fetch("/api/consult", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name, phone: phone, area: ans.region, consent: true, website: $(".by-hp").value,
        service: who === "sell" ? "내놓기 상담 (상담 챗봇)" : "매물 찾기 상담 (상담 챗봇)", message: message()
      })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, d: d }; }); })
      .then(function (x) {
        if (x.d && x.d.ok) {
          sending = false; sent = true;
          $(".by-lead").setAttribute("data-sent", "");
          $$(".by-lead input").forEach(function (el) { el.disabled = true; });
          note("접수했습니다. 급하시면 전화 주세요. ☎ " + PHONE, "ok");
          bubble(name + "님, 상담 신청을 접수했습니다. 쌤태리가 조건을 확인하고 연락드립니다.", "bot");
          state(); return;
        }
        fail(x.status === 503 ? "지금은 이 화면에서 바로 접수가 연결되어 있지 않아 보내지 못했습니다. 아래 \"신청서에서 더 자세히 적기\"로 보내시거나 전화 주세요."
          : x.status === 429 ? "잠깐 사이에 여러 번 보내셨습니다. 1분 뒤 다시 눌러 주세요."
          : x.status === 422 ? "연락처를 다시 확인해 주세요."
          : "접수를 보내지 못했습니다. 잠시 뒤 다시 누르시거나 전화 주세요.");
      })
      .catch(function () { fail("인터넷 연결이 끊겨 보내지 못했습니다. 연결을 확인한 뒤 다시 눌러 주세요."); });
  }

  /* ---------- 신청서로 ---------- */
  function message() { return (who === "sell" ? "[매도·임대] 물건 정보\n" : "[매수·임차] 매물 조건\n") + STEPS.map(function (s) { return s.name + ": " + ans[s.k]; }).join("\n"); }
  function toForm(e, data) {
    if (form) {
      e.preventDefault(); box.close();
      fillForm(data || {});
      document.getElementById("contact").scrollIntoView({ block: "start" });
    } else if (data) { try { sessionStorage.setItem(KEY, JSON.stringify(data)); } catch (err) {} }
  }

  function onClick(e) {
    if (e.target === box) { box.close(); return; }   // 바깥 어두운 곳
    var b = e.target.closest("button, a"); if (!b) return;
    var act = b.getAttribute("data-by"), s = STEPS[at];
    if (act === "close") box.close();
    else if (act === "price") b.href = priceUrl();   // 다른 창에서 가입 · 로그아웃했을 수 있어 누를 때 다시 본다
    else if (act === "flow" || act === "home") show(act);
    else if (act === "undo") undo();
    else if (act === "reset") reset();
    else if (act === "form") toForm(e);
    else if (act === "ask") show("ask");
    else if (act === "askreset") aReset();
    else if (act === "askform") toForm(e, { message: askMessage() });
    else if (b.hasAttribute("data-q")) aQuick(Number(b.getAttribute("data-q")));
    else if (act === "apply") toForm(e, { area: ans.region, message: message() });
    else if (act === "picked") answer(picked().join(", ") || "없어요");
    else if (b.hasAttribute("data-a")) {
      if (!s.multi) { answer(b.getAttribute("data-a")); return; }
      b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      var n = picked().length; $('[data-by="picked"]').textContent = n ? n + "개 골랐어요" : "없어요";
    } else if (b.hasAttribute("data-region")) {
      var r = b.getAttribute("data-region");
      if (r) region(r); else { input.focus(); reveal($(".by-chat")); }
    }
  }

  Array.prototype.forEach.call(links, function (a) {
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      if (!box) build();
      mode(a.hasAttribute("data-seller") ? "sell" : "buy");
      box.showModal(); show("home");
    });
  });
})();
