/* 메인 "매수자 · 임차인 / 매도자 · 임대인 / 중개사용" 카드 버튼 — 사장님 요청 2026-12-15
   가입 전에 누르면 가입 창("10초 만에 가입")을 먼저 띄우고, 가입하면 원래 하던 일을 그대로 이어 간다.
     매수자 · 임차인 → 매물 상담 화면(buyer.js)
     매도자 · 임대인 → 상담 신청서(/consulting/?topic=sell#contact)
     중개사용        → 3가지 핵심 서비스 펼치기(pro-fold.js)
   가입 표시는 로그인 페이지와 같은 localStorage "st-user" 를 쓴다(데모: 실제 인증 연결 전). 모양: intro.css 의 .gate */
(function () {
  "use strict";
  var SUB = {
    buy: "가입하면 서울 실거래 시세 지도가 바로 열립니다",
    sell: "가입하면 내 물건 진단을 바로 시작합니다",
    pro: "가입하면 중개사용 AI 도구가 바로 열립니다"
  };
  var modal = document.getElementById("modal");
  if (!modal) return;
  var body = modal.querySelector(".modal-body");

  function user() { try { return JSON.parse(localStorage.getItem("st-user")); } catch (e) { return null; } }
  function kind(btn) { return btn.hasAttribute("data-buyer") ? "buy" : btn.hasAttribute("data-fold") ? "pro" : "sell"; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }

  function close() { modal.classList.remove("open"); document.body.style.overflow = ""; }
  function open(btn) {
    body.innerHTML =
      '<div class="gate">' +
        '<div class="gate-head"><span class="eyebrow">쌤태리 시작하기</span><h2 class="h-lg" id="gate-t">10초 만에 가입</h2><p class="text-sub">' + SUB[kind(btn)] + "</p></div>" +
        '<div class="sns"><button class="btn lg kakao" type="button" data-gate-sns="카카오">카카오로 시작하기</button><button class="btn lg naver" type="button" data-gate-sns="네이버">네이버로 시작하기</button></div>' +
        '<p class="body-sm text-muted gate-or">또는 이메일로</p>' +
        '<form class="form" novalidate>' +
          '<div class="field"><label for="g-email">이메일<span class="req">*</span></label><input id="g-email" type="email" required autocomplete="email"></div>' +
          '<div class="field"><label for="g-pw">비밀번호<span class="req">*</span></label><input id="g-pw" type="password" required autocomplete="current-password"></div>' +
          '<button class="btn btn-primary lg" type="submit">로그인 · 가입</button>' +
        "</form>" +
        '<p class="dummy-note">데모: 실제 인증(카카오 · 네이버 로그인) 연결 전입니다. 넣은 정보는 이 기기에만 저장됩니다.</p>' +
      "</div>";
    modal.querySelector(".modal-card").setAttribute("aria-labelledby", "gate-t");

    function done(name) {
      localStorage.setItem("st-user", JSON.stringify({ name: name }));
      Array.prototype.forEach.call(document.querySelectorAll("[data-login-label]"), function (el) { el.textContent = name + "님"; var a = el.closest("a"); if (a) a.href = "/my"; });
      if (window.ST && ST.toast) ST.toast("반갑습니다, " + esc(name) + "님!");
      close();
      modal.querySelector(".modal-card").removeAttribute("aria-labelledby");
      btn.click();   // 이제 가입했으므로 원래 동작(상담 화면 · 신청서 · 펼치기)이 그대로 돈다
    }
    Array.prototype.forEach.call(body.querySelectorAll("[data-gate-sns]"), function (b) {
      b.addEventListener("click", function () { done(b.getAttribute("data-gate-sns") + " 회원"); });
    });
    body.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = body.querySelector("#g-email"), pw = body.querySelector("#g-pw"), ok = true;
      [email, pw].forEach(function (el) {
        var bad = !el.value.trim() || (el.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()));
        el.closest(".field").classList.toggle("err", bad);
        if (bad && ok) { el.focus(); ok = false; }
      });
      if (ok) done(email.value.trim().split("@")[0] || "회원");
    });

    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    body.querySelector(".kakao").focus();
  }

  // 캡처 단계에서 먼저 받아, 가입 전이면 원래 동작(buyer.js · pro-fold.js · 링크 이동)을 막고 가입 창을 띄운다
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest(".who-card .link-arrow");
    if (!btn || user()) return;
    e.preventDefault();
    e.stopPropagation();
    open(btn);
  }, true);
})();
