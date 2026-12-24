/* 상담 페이지 전용: FAQ · 상담 신청 */
(function () {
  "use strict";

  /* ---------- 지식센터 FAQ ---------- */
  var items = Array.prototype.slice.call(document.querySelectorAll(".faq-item"));
  var chips = Array.prototype.slice.call(document.querySelectorAll(".chip"));
  var search = document.getElementById("faq-search");
  var countEl = document.getElementById("faq-count");
  var emptyEl = document.getElementById("faq-empty");
  var currentCat = "featured";
  function norm(s) { return s.toLowerCase().replace(/\s+/g, " "); }
  function applyFaq() {
    var q = search ? norm(search.value.trim()) : "";
    var shown = 0;
    items.forEach(function (el) {
      var show;
      if (q) show = norm(el.textContent).indexOf(q) !== -1;
      else if (currentCat === "featured") show = el.hasAttribute("data-featured");
      else if (currentCat === "all") show = true;
      else show = el.getAttribute("data-cat") === currentCat;
      el.hidden = !show;
      if (show) shown++;
    });
    chips.forEach(function (c) { c.setAttribute("aria-pressed", String(!q && c.getAttribute("data-cat") === currentCat)); });
    if (countEl) countEl.textContent = q ? "검색 결과 " + shown + "개" : shown + "개 질문";
    if (emptyEl) emptyEl.hidden = shown !== 0;
  }
  chips.forEach(function (c) {
    c.addEventListener("click", function () {
      currentCat = c.getAttribute("data-cat");
      if (search) search.value = "";
      applyFaq();
    });
  });
  if (search) search.addEventListener("input", applyFaq);
  function openFromHash() {
    var m = /^#faq-(\d{3})$/.exec(location.hash);
    if (!m) return;
    var el = document.getElementById("faq-" + m[1]);
    if (!el) return;
    if (el.hidden) { currentCat = el.getAttribute("data-cat"); if (search) search.value = ""; applyFaq(); }
    el.open = true;
    el.scrollIntoView({ block: "start" });
  }
  applyFaq();
  openFromHash();
  window.addEventListener("hashchange", openFromHash);

  /* ---------- 상담 신청 ----------
     1) /api/consult 로 보낸다(Vercel 함수, 환경 변수로 받을 곳을 정함).
     2) 받을 곳이 아직 없거나 실패하면, 예전처럼 신청서를 글로 정리해 복사하게 한다. */
  var form = document.getElementById("consult-form");
  var serviceSelect = document.getElementById("f-service");
  /* 신청서는 /consulting/apply/ 에 따로 있다. 누른 버튼이 주소에 남긴 값으로 미리 채운다:
     ?service=재개발 기초 상담 → 희망 서비스, ?topic=buy|sell|아파트… → 확인하고 싶은 내용 맨 앞 [말머리] */
  var TOPICS = { buy: "매수·임차", sell: "매도·임대" };
  var q = new URLSearchParams(location.search);
  function prefill(want, topic) {
    if (!serviceSelect) return;
    Array.prototype.forEach.call(serviceSelect.options, function (o) { if (o.value === want) serviceSelect.value = want; });
    var msg = document.getElementById("f-message");
    if (topic && msg && /^(\[[^\]]*\]\s*)?$/.test(msg.value)) msg.value = "[" + topic + "] ";   // 직접 쓴 글은 건드리지 않는다
  }
  if (form && (q.get("service") || q.get("topic"))) {
    var tp = q.get("topic") || "";
    prefill(q.get("service") || "아직 모르겠어요", (TOPICS[tp] || tp).slice(0, 20));
  }
  function val(id) { var el = document.getElementById(id); return el ? el.value.trim() : ""; }
  function payload() {
    return {
      name: val("f-name"), phone: val("f-phone"), area: val("f-area"), service: val("f-service"),
      budget: val("f-budget"), homes: val("f-homes"), purpose: val("f-purpose"), message: val("f-message"),
      website: val("f-website"), consent: true
    };
  }
  function showFallback(reason) {
    var now = new Date();
    var stamp = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    var lines = [
      "[쌤태리부동산컨설팅 상담 신청]",
      "성함: " + val("f-name"),
      "연락처: " + val("f-phone"),
      "관심 구역·물건: " + val("f-area"),
      "희망 서비스: " + val("f-service"),
      "투입 가능 자기자금: " + (val("f-budget") || "선택 안 함"),
      "세대 보유 주택 수: " + (val("f-homes") || "선택 안 함"),
      "투자 목적: " + (val("f-purpose") || "선택 안 함"),
      "확인하고 싶은 내용: " + (val("f-message") || "-"),
      "개인정보 수집·이용 동의: 예",
      "작성일: " + stamp
    ];
    var panel = document.getElementById("result-panel");
    document.getElementById("result-text").value = lines.join("\n");
    if (reason) {
      var msg = document.getElementById("fallback-msg");
      if (msg && reason === "network") msg.firstChild.textContent = "인터넷 연결이 불안정해 보내지 못했습니다. 적으신 내용은 아래에 정리해 두었습니다. 복사해 두고 잠시 뒤 다시 보내 주세요. 다른 연락 채널: ";
    }
    panel.hidden = false;
    document.getElementById("copy-status").textContent = "";
    panel.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = document.getElementById("form-error");
      var missing = [];
      if (!val("f-name")) missing.push("성함");
      if (!val("f-phone")) missing.push("연락처");
      if (!val("f-area")) missing.push("관심 구역 또는 물건 주소");
      if (!val("f-service")) missing.push("희망 서비스");
      var consent = document.getElementById("f-consent");
      if (missing.length || !consent.checked) {
        var parts = [];
        if (missing.length) parts.push(missing.join(", ") + " 항목을 입력해 주세요.");
        if (!consent.checked) parts.push("개인정보 수집·이용에 동의해 주세요.");
        err.textContent = parts.join(" ");
        err.hidden = false;
        return;
      }
      err.hidden = true;
      var btn = document.getElementById("submit-btn");
      var okPanel = document.getElementById("send-ok");
      document.getElementById("result-panel").hidden = true;
      okPanel.hidden = true;
      btn.disabled = true;
      var label = btn.lastChild.textContent;
      btn.lastChild.textContent = "보내는 중…";
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
      fetch("/api/consult", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload()),
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { ok: res.ok, body: body }; });
      }).then(function (r) {
        if (r.ok && r.body && r.body.ok) {
          okPanel.hidden = false;
          okPanel.scrollIntoView({ block: "nearest", behavior: "smooth" });
          form.reset();
        } else {
          showFallback("server");
        }
      }).catch(function () {
        showFallback("network");
      }).then(function () {
        clearTimeout(timer);
        btn.disabled = false;
        btn.lastChild.textContent = label;
      });
    });
  }
  var copyBtn = document.getElementById("copy-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var out = document.getElementById("result-text");
      var status = document.getElementById("copy-status");
      function fallback() { out.focus(); out.select(); status.textContent = "내용을 선택했습니다. 복사해 주세요."; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(out.value).then(function () { status.textContent = "복사했습니다."; }, fallback);
      } else {
        fallback();
      }
    });
  }
})();
