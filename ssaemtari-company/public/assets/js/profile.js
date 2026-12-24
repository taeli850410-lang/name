/* 인물 이름표 + 경력 · 연혁 패널 — 메인(/)과 상담(/consulting/)의 첫 화면이 함께 쓴다. 모양: intro.css 의 .pf-*
   사진(이름표)을 누르면 열리고, 한 번 더 누르거나 닫기 · Esc · 바깥(휴대폰)을 누르면 닫힌다.
   · 넓은 화면(901px 이상): 왼쪽 글이 비켜나고 사진이 왼쪽으로 옮겨 가며, 오른쪽에 패널이 뜬다.
   · 휴대폰 · 태블릿(900px 이하): 화면 아래에서 올라오는 창으로 뜬다.

   ★ 내용은 아래 PROFILE 만 고치면 두 페이지에 함께 반영된다(HTML 은 고칠 필요가 없다).
     경력 · 연혁에는 본인이 확인한 자료만 넣는다 — company-profile.md 11장: 확인되지 않은 자격 · 경력 · 실적은 표시하지 않는다.
     줄 하나의 모양:  { period: "2020 ~ 현재", text: "내용" }   ← period(연도 · 기간)는 없어도 된다
     모든 items 가 비어 있으면 「자료를 준비 중입니다」가 보인다. */
(function () {
  "use strict";

  var PROFILE = {
    name: "쌤태리",
    role: "공인중개사 · 부동산 AI 마케팅 강사",
    chips: ["공인중개사", "부동산 AI 마케팅"],
    quote: "",                       /* 한 줄 소개(본인의 말). 비우면 나오지 않는다 */
    sections: [
      { title: "경력", items: [] },
      { title: "연혁", items: [] }
    ],
    cta: { label: "부동산 상담 신청하기", href: "/consulting/apply/" }
  };

  var intro = document.querySelector(".intro");
  var grid = intro && intro.querySelector(".intro-grid");
  var figure = intro && intro.querySelector(".hero-portrait");
  if (!intro || !grid || !figure) return;

  var LABEL = "경력 · 연혁";
  var sheet = window.matchMedia("(max-width: 900px)");   /* intro.css 의 끊는 폭과 같다 */
  var open = false;

  /* ---------- 만들기 ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function icon(name) {
    var s = el("span", "ms is-svg");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + ((window.ST_ICONS || {})[name] || "") + "</svg>";
    return s;
  }

  /* 사진 전체가 누르는 곳 */
  var hit = el("button", "pf-hit");
  hit.type = "button";
  hit.setAttribute("aria-controls", "pf-panel");

  /* 이름표(떠 있는 배너) */
  var tag = el("figcaption", "pf-tag");
  tag.appendChild(el("b", "pf-tag-name", PROFILE.name));
  tag.appendChild(el("span", "pf-tag-role", PROFILE.role));
  var hint = el("span", "pf-tag-hint");
  hint.setAttribute("aria-hidden", "true");
  var hintText = el("span", "", LABEL + " 보기");
  hint.appendChild(icon("history"));
  hint.appendChild(hintText);
  tag.appendChild(hint);

  /* 패널 */
  var panel = el("aside", "pf-panel");
  panel.id = "pf-panel";
  panel.setAttribute("aria-label", PROFILE.name + " " + LABEL);
  panel.setAttribute("data-open", "false");
  panel.tabIndex = -1;

  var head = el("div", "pf-head");
  var headText = el("div", "pf-head-text");
  var kicker = el("p", "pf-kicker");
  kicker.appendChild(icon("history"));
  kicker.appendChild(el("span", "", LABEL));
  headText.appendChild(kicker);
  headText.appendChild(el("p", "pf-name", PROFILE.name));
  headText.appendChild(el("p", "pf-role", PROFILE.role));
  var close = el("button", "ibtn pf-close");
  close.type = "button";
  close.setAttribute("aria-label", LABEL + " 닫기");
  close.appendChild(icon("close"));
  head.appendChild(headText);
  head.appendChild(close);
  panel.appendChild(head);

  var body = el("div", "pf-body");
  if (PROFILE.chips && PROFILE.chips.length) {
    var chips = el("ul", "pf-chips");
    chips.setAttribute("aria-label", "분야");
    PROFILE.chips.forEach(function (c) { chips.appendChild(el("li", "", c)); });
    body.appendChild(chips);
  }
  if (PROFILE.quote) body.appendChild(el("p", "pf-quote", "“" + PROFILE.quote + "”"));

  var row = 0;
  (PROFILE.sections || []).forEach(function (sec) {
    if (!sec.items || !sec.items.length) return;
    var box = el("section", "pf-sec");
    box.appendChild(el("h3", "pf-sec-title", sec.title));
    var hasPeriod = sec.items.some(function (it) { return !!it.period; });
    var table = el("table", "pf-table" + (hasPeriod ? "" : " no-period"));
    var tb = document.createElement("tbody");
    sec.items.forEach(function (it) {
      var tr = document.createElement("tr");
      tr.style.transitionDelay = (0.14 + row++ * 0.045).toFixed(3) + "s";   /* 열릴 때 한 줄씩 차례로 */
      if (hasPeriod) { var th = el("th", "", it.period || ""); th.scope = "row"; tr.appendChild(th); }
      tr.appendChild(el("td", "", it.text));
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    box.appendChild(table);
    body.appendChild(box);
  });
  if (!row) body.appendChild(el("p", "pf-empty", LABEL + " 자료를 준비 중입니다."));

  panel.appendChild(body);
  /* 상담 버튼은 내용이 길어 넘겨 보는 동안에도 늘 보이게 아래에 붙여 둔다 */
  if (PROFILE.cta && PROFILE.cta.href) {
    var cta = el("a", "btn btn-primary btn-block pf-cta");
    cta.href = PROFILE.cta.href;
    cta.appendChild(icon("calendar_month"));
    cta.appendChild(el("span", "", PROFILE.cta.label));
    panel.appendChild(cta);
  }
  panel.appendChild(el("p", "pf-foot", "사진을 한 번 더 누르면 원래 화면으로 돌아갑니다"));

  /* 휴대폰: 창 뒤를 어둡게 가리고, 누르면 닫는다 */
  var scrim = el("button", "pf-scrim");
  scrim.type = "button";
  scrim.tabIndex = -1;
  scrim.setAttribute("aria-label", LABEL + " 닫기");
  scrim.setAttribute("data-open", "false");

  figure.appendChild(hit);
  figure.appendChild(tag);
  grid.appendChild(scrim);
  grid.appendChild(panel);
  intro.setAttribute("data-profile", "closed");

  /* ---------- 여닫기 ---------- */
  function paint() {
    hit.setAttribute("aria-expanded", String(open));
    hit.setAttribute("aria-label", PROFILE.name + " " + LABEL + (open ? " 닫기" : " 보기"));
    hintText.textContent = open ? "닫기" : LABEL + " 보기";
    intro.setAttribute("data-profile", open ? "open" : "closed");
    panel.setAttribute("data-open", String(open));
    scrim.setAttribute("data-open", String(open));
    mode();
  }
  /* 휴대폰 창일 때만: 대화상자로 알리고 뒤 화면이 따라 움직이지 않게 한다 */
  function mode() {
    var modal = open && sheet.matches;
    if (modal) { panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); }
    else { panel.removeAttribute("role"); panel.removeAttribute("aria-modal"); }
    document.body.style.overflow = modal ? "hidden" : "";
  }
  function show() {
    if (open) return;
    open = true;
    paint();
    body.scrollTop = 0;
    close.focus({ preventScroll: true });
    if (!sheet.matches) {   /* 넓은 화면: 패널 윗부분이 화면 밖이면 보이는 곳까지 올린다 */
      var top = grid.getBoundingClientRect().top;
      if (top < 96) window.scrollTo({ top: Math.max(0, window.scrollY + top - 130), behavior: "smooth" });
    }
  }
  function hide(refocus) {
    if (!open) return;
    var inside = panel.contains(document.activeElement);
    open = false;
    paint();
    if (refocus || inside) hit.focus({ preventScroll: true });
  }

  paint();
  hit.addEventListener("click", function () { if (open) hide(true); else show(); });
  close.addEventListener("click", function () { hide(true); });
  scrim.addEventListener("click", function () { hide(true); });
  document.addEventListener("keydown", function (e) {
    if (!open) return;
    if (e.key === "Escape") { e.preventDefault(); hide(true); return; }
    if (e.key !== "Tab" || !sheet.matches) return;
    /* 휴대폰 창: 탭 키가 창 밖으로 나가지 않게 한다 */
    var f = panel.querySelectorAll("a[href], button:not([disabled])");
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (!panel.contains(at)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  });
  if (sheet.addEventListener) sheet.addEventListener("change", mode);
  else if (sheet.addListener) sheet.addListener(mode);
  /* 다른 화면으로 갔다가 '뒤로' 돌아왔을 때 화면이 잠긴 채 남지 않게 한다 */
  window.addEventListener("pagehide", function () { document.body.style.overflow = ""; });
})();
