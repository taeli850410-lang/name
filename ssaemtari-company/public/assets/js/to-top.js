/* 맨 위로(TOP) 동그라미: 한 화면 넘게 내리면(짧은 페이지는 절반 넘게 내리면) 나타나고, 누르면 맨 위로 올라간다. 모양은 to-top.css */
(function () {
  "use strict";
  var btn = document.getElementById("to-top");
  if (!btn) return;
  function show() {
    var room = document.documentElement.scrollHeight - window.innerHeight;   // 내릴 수 있는 길이
    btn.classList.toggle("is-on", room > 160 && window.scrollY > Math.min(window.innerHeight, room / 2));
  }
  btn.addEventListener("click", function () { window.scrollTo({ top: 0 }); });   // 부드럽게 · 바로 이동은 CSS scroll-behavior 가 정한다
  window.addEventListener("scroll", show, { passive: true });
  window.addEventListener("resize", show);
  show();
})();
