/* 맨 위로(TOP) 동그라미: 한 화면 넘게 내리면 나타나고, 누르면 맨 위로 올라간다. 모양은 intro.css */
(function () {
  "use strict";
  var btn = document.getElementById("to-top");
  if (!btn) return;
  function show() { btn.classList.toggle("is-on", window.scrollY > window.innerHeight); }
  btn.addEventListener("click", function () { window.scrollTo({ top: 0 }); });   // 부드럽게 · 바로 이동은 CSS scroll-behavior 가 정한다
  window.addEventListener("scroll", show, { passive: true });
  window.addEventListener("resize", show);
  show();
})();
