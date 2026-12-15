/* 매수자 · 임차인 카드(메인 · 상담 페이지)를 누르면 뜨는 화면 — 사장님 요청 2026-12-14
   1) 첫 화면: "내게 맞는 매물조건" 과 "상담" 두 장
      "내게 맞는 매물조건" 은 서울 실거래 시세 지도(PRICE)로 간다. 가입 전이면 가입 화면을 먼저 거친다
   2) 매칭 화면("챗봇 상담"): 요청 → 쌤태리 사이트 → 상담 챗봇(정해진 질문) → 지역 → 중개사 매칭
   고른 조건은 상담 신청서(/consulting/#contact)에 옮겨 적는다. 이름 · 연락처는 여기서 받지 않는다. 모양은 buyer.css */
(function () {
  "use strict";

  /* ---------- 사장님이 채우는 곳 ----------
     지역마다 담당 중개사를 적는다. 비어 있으면 "중개사 1 … 5 · 준비 중"으로 보인다.
     예: "성수": [{ name: "홍길동", office: "○○공인중개사사무소" }]   ← 본인에게 이름을 올려도 되는지 확인한 뒤 적는다 */
  var BROKERS = { "용산": [], "마포": [], "성수": [], "자양동": [], "도곡동": [] };

  var links = document.querySelectorAll("[data-buyer]");
  var form = document.getElementById("consult-form");
  var PRICE = "https://seoul-actual-transaction-price-data-silk.vercel.app/";   // 바꾸면 platform.js 의 PRICE_SITE 도 함께 바꾼다
  var KEY = "st-buyer", FORM_URL = "/consulting/?topic=buy#contact", applied = "";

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
    "재개발": ["입주권 요건 확인", "권리관계 확인", "바로 들어가 살 수 있는 집"]
  };
  var KIND = {
    "매매": ["아파트", "빌라 · 주택", "오피스텔", "상가 · 빌딩", "토지", "재개발"],
    "전세": ["아파트", "빌라 · 주택", "오피스텔"],
    "월세": ["아파트", "빌라 · 주택", "오피스텔", "상가 · 빌딩"]
  };
  var MONEY = {
    "매매": ["3억 원 이하", "3억 ~ 6억 원", "6억 ~ 10억 원", "10억 ~ 15억 원", "15억 원 이상"],
    "전세": ["1억 원 이하", "1억 ~ 3억 원", "3억 ~ 5억 원", "5억 ~ 10억 원", "10억 원 이상"],
    "월세": ["월 50만 원 이하", "월 50만 ~ 100만 원", "월 100만 ~ 200만 원", "월 200만 원 이상"]
  };
  var STEPS = [
    { k: "deal", name: "거래", q: function () { return "사실 건가요, 빌리실 건가요?"; }, o: function () { return ["매매", "전세", "월세"]; } },
    { k: "kind", name: "종류", q: function () { return "어떤 부동산을 찾으세요?"; }, o: function (a) { return KIND[a.deal] || KIND["매매"]; } },
    { k: "budget", name: "예산", q: function (a) { return a.deal === "전세" ? "보증금은 어느 정도 생각하세요?" : a.deal === "월세" ? "한 달에 얼마까지 괜찮으세요?" : "예산은 어느 정도인가요?"; }, o: function (a) { return MONEY[a.deal] || MONEY["매매"]; } },
    { k: "want", name: "꼭 필요한 것", multi: true, q: function () { return "꼭 필요한 것을 골라 주세요. 여러 개도 됩니다."; }, o: function (a) { return WANT[a.kind] || HOME; } },
    { k: "when", name: "시기", q: function () { return "언제쯤 구하시나요?"; }, o: function () { return ["바로", "3개월 안", "6개월 안", "천천히"]; } },
    { k: "region", name: "지역", q: function () { return "마지막 질문입니다. 어느 지역을 찾으세요? 지역을 누르거나 아래에 적어 주세요."; }, o: function () { return []; } }
  ];
  var REGIONS = Object.keys(BROKERS), REGION_AT = STEPS.length - 1;

  /* ---------- 화면 ---------- */
  var IMG = "/assets/img/p/";
  function img(name, w, h, v, cls) { return '<img' + (cls ? ' class="' + cls + '"' : "") + ' src="' + IMG + name + ".webp?v=" + v + '" width="' + w + '" height="' + h + '" alt="" decoding="async">'; }
  function ic(n) { return '<span class="ms" aria-hidden="true">' + n + "</span>"; }
  var ARROW = '<svg class="by-line" viewBox="0 0 60 16" preserveAspectRatio="xMaxYMid slice" aria-hidden="true"><path d="M-200 8H56M48 1.5 56 8l-8 6.5"/></svg>';
  var HTML =
    '<button class="by-x" type="button" data-by="close" aria-label="닫기">' + ic("close") + "</button>" +
    '<section class="by-home" data-view="home">' +
      '<h2 id="by-home-t">' + img("buyer-house", 112, 104, "937019ca") + '<span>매수자 <span class="by-u">임차인<svg viewBox="0 0 312 26" preserveAspectRatio="none" aria-hidden="true"><path d="M3 17C80 4 220 2 309 10M80 23c60-7 130-8 186-2"/></svg></span></span>' + img("buyer-key", 130, 160, "139276a5", "by-key") + "</h2>" +
      '<div class="by-two">' +
        '<a class="by-card" href="' + PRICE + '" data-by="price">' + img("buyer-find", 680, 464, "83f77e56", "by-art") +
          '<span class="by-name">내게 맞는 매물조건' + img("buyer-check", 72, 86, "ffe7108d", "by-check") + '</span><span class="by-btn">조건 찾기 시작' + ic("arrow_forward") + "</span></a>" +
        '<div class="by-card">' + img("buyer-talk", 680, 464, "5abe4469", "by-art") +
          '<h3 class="by-name">' + img("buyer-bot", 120, 112, "17ded28f", "by-bot") + '상담<span class="by-tip">실시간 챗봇<br>&amp; 전문가 상담</span></h3>' +
          '<div class="by-acts"><button class="by-btn line" type="button" data-by="flow">챗봇 상담</button><a class="by-btn line" href="' + FORM_URL + '" data-by="form">전문가 상담</a></div></div>' +
      "</div></section>" +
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
      '<div class="by-end" role="status" hidden><div><b></b><p></p></div><div class="by-acts"><button class="by-btn line" type="button" data-by="reset">처음부터</button><a class="by-btn" href="' + FORM_URL + '" data-by="apply">이 조건으로 신청하기' + ic("arrow_forward") + "</a></div></div>" +
      '<p class="by-note">정해진 질문에 답하면 조건이 정리됩니다. 이름과 연락처는 다음 화면의 신청서에서만 받습니다.</p>' +
    "</section>";

  var box, log, opts, input, end, map, wires, ans = {}, at = 0, timer = 0, begun = false;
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
    if (window.ResizeObserver) new ResizeObserver(draw).observe(map); else window.addEventListener("resize", draw);
  }
  function priceUrl() {
    var user = null; try { user = JSON.parse(localStorage.getItem("st-user")); } catch (e) {}
    return user ? PRICE : "/login?next=" + encodeURIComponent(PRICE);
  }
  function show(view) {
    $('[data-by="price"]').href = priceUrl();
    $$("[data-view]").forEach(function (v) { v.hidden = v.getAttribute("data-view") !== view; });
    box.setAttribute("data-at", view);
    box.setAttribute("aria-labelledby", "by-" + view + "-t");
    box.scrollTop = 0;
    if (view === "flow") { if (!begun) { begun = true; ask(true); } draw(); }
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
    if (follow) (s ? at === REGION_AT ? $(".by-regions button") : opts : $('[data-by="apply"]')).focus({ preventScroll: true });   // 키보드로 이어서 답할 수 있게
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
  function reset() { clearTimeout(timer); opts.removeAttribute("data-wait"); ans = {}; at = 0; log.textContent = ""; ask(true); reveal($(".by-chat"), "start"); }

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
      $(".by-end b").textContent = [ans.deal, ans.kind, ans.budget, r].join(" · ");
      $(".by-end p").textContent = (BROKERS[zone(r)] || []).length ? "신청서를 보내시면 쌤태리가 조건을 확인하고 연락드립니다." : r + " 담당 중개사는 아직 준비 중입니다. 신청서를 보내시면 쌤태리가 조건을 확인하고 연락드립니다.";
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

  /* ---------- 신청서로 ---------- */
  function message() { return "[매수·임차] 매물 조건\n" + STEPS.map(function (s) { return s.name + ": " + ans[s.k]; }).join("\n"); }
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
      box.showModal(); show("home");
    });
  });
})();
