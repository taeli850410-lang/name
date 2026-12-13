/* 홈 전용: 투자비 계산 · FAQ · 상담 신청 */
(function () {
  "use strict";

  /* ---------- 비례율 스트레스 테스트 ---------- */
  function readNum(id) {
    var el = document.getElementById(id);
    var v = parseFloat(el && el.value);
    return isFinite(v) && v >= 0 ? v : 0;
  }
  function won(manwon) {
    return Math.round(manwon * 10000).toLocaleString("ko-KR") + "원";
  }
  function eok(manwon) {
    var neg = manwon < 0, v = Math.round(Math.abs(manwon));
    var e = Math.floor(v / 10000), m = v % 10000, s = "";
    if (e) s += e.toLocaleString("ko-KR") + "억";
    if (m) s += (s ? " " : "") + m.toLocaleString("ko-KR") + "만";
    if (!s) s = "0";
    return (neg ? "−" : "") + s + " 원";
  }
  function signed(manwon) {
    if (Math.round(manwon) === 0) return "변동 없음";
    return (manwon > 0 ? "+" : "−") + eok(Math.abs(manwon));
  }
  function shareText(d) { return d >= 0 ? won(d) : "환급 " + won(-d); }
  function setText(id, text, cls) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    if (cls !== undefined) el.className = "num " + cls;
  }
  function setBar(id, value, max, label) {
    var row = document.getElementById(id);
    if (!row) return;
    var pct = max > 0 ? Math.max(0, value) / max * 100 : 0;
    row.querySelector(".bar-fill").style.width = pct.toFixed(1) + "%";
    row.querySelector(".val").textContent = label;
    row.classList.toggle("is-max", value >= max && max > 0);
  }
  function updateCalc() {
    var price = readNum("in-price"), asset = readNum("in-asset"), sale = readNum("in-sale");
    var ratio = Math.min(readNum("in-ratio"), 200), loan = readNum("in-loan"), cost = readNum("in-cost");
    var drop = readNum("in-drop");
    var bad = Math.max(ratio - drop, 0);
    var rightBase = asset * ratio / 100, rightBad = asset * bad / 100;
    var shareBase = sale - rightBase, shareBad = sale - rightBad;
    var totalBase = price + shareBase + cost, totalBad = price + shareBad + cost;
    ["price", "asset", "sale", "loan", "cost"].forEach(function (k) {
      var h = document.getElementById("hint-" + k);
      if (h) h.textContent = "= " + eok(readNum("in-" + k));
    });
    setText("out-premium", eok(price - asset));
    setText("out-initial", eok(price - loan + cost));
    setText("out-share", shareBase >= 0 ? eok(shareBase) : "환급 " + eok(-shareBase));
    setText("out-total", eok(totalBase));
    setText("th-base", "기본 시나리오 (비례율 " + ratio + "%)");
    setText("th-bad", "악화 시나리오 (비례율 " + bad + "%)");
    if (window.stLabelTables) window.stLabelTables();
    setText("c-right-base", won(rightBase));
    setText("c-right-bad", won(rightBad));
    setText("c-right-diff", signed(rightBad - rightBase), rightBad < rightBase ? "cell-up" : "");
    setText("c-share-base", shareText(shareBase));
    setText("c-share-bad", shareText(shareBad));
    setText("c-share-diff", signed(shareBad - shareBase), shareBad > shareBase ? "cell-up" : "");
    setText("c-total-base", won(totalBase));
    setText("c-total-bad", won(totalBad));
    setText("c-total-diff", signed(totalBad - totalBase), totalBad > totalBase ? "cell-up" : "");

    var max = Math.max(shareBase, shareBad, 0);
    var baseLbl = shareBase >= 0 ? eok(shareBase) : "환급 " + eok(-shareBase);
    var badLbl = shareBad >= 0 ? eok(shareBad) : "환급 " + eok(-shareBad);
    setBar("bar-base", shareBase, max, baseLbl);
    setBar("bar-bad", shareBad, max, badLbl);
    var lb = document.querySelector("#bar-base .lbl"), lw = document.querySelector("#bar-bad .lbl");
    if (lb) lb.textContent = "기본 · 비례율 " + ratio + "%";
    if (lw) lw.textContent = "악화 · 비례율 " + bad + "%";
    var cmp = document.getElementById("compare");
    if (cmp) cmp.setAttribute("aria-label", "추정 분담금 비교: 비례율 " + ratio + "%일 때 " + baseLbl + ", 비례율 " + bad + "%일 때 " + badLbl);
  }
  var calcForm = document.getElementById("calc-form");
  if (calcForm) {
    calcForm.addEventListener("input", updateCalc);
    calcForm.addEventListener("change", updateCalc);
    calcForm.addEventListener("submit", function (e) { e.preventDefault(); });
    updateCalc();
  }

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
  var fromTopic = new URLSearchParams(location.search).get("topic");   // 메인 카드에서 넘어온 경우: 같은 카드를 누른 것처럼 채운다
  Array.prototype.forEach.call(document.querySelectorAll("[data-service]"), function (a) {
    function fill() {
      if (!serviceSelect) return;
      var want = a.getAttribute("data-service");
      Array.prototype.forEach.call(serviceSelect.options, function (o) { if (o.value === want) serviceSelect.value = want; });
      var topic = a.getAttribute("data-topic"), msg = document.getElementById("f-message");
      if (topic && msg && /^(\[[^\]]*\]\s*)?$/.test(msg.value)) msg.value = "[" + topic + "] ";   // 직접 쓴 글은 건드리지 않는다
    }
    a.addEventListener("click", fill);
    if (fromTopic && a.getAttribute("data-topic-id") === fromTopic) fill();
  });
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
      if (msg && reason === "network") msg.firstChild.textContent = "인터넷 연결이 불안정해 보내지 못했습니다. 아래 내용을 복사해 공식 상담 채널(";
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
