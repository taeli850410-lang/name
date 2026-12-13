/* 메인: "중개사용" 카드를 누르면 바로 아래에 3가지 핵심 서비스(#pro)를 펼치고, 다시 누르면 접는다.
   펼친 동안 주소 끝에 #pro 를 붙여 두어, 다른 페이지에 갔다 돌아와도 펼쳐진 채로 보인다. */
(function () {
  "use strict";
  var btn = document.querySelector("[data-fold]"), box = document.getElementById("pro");
  if (!btn || !box) return;
  function set(open, how) {
    box.hidden = !open;
    btn.setAttribute("aria-expanded", String(open));
    if (open && how) box.scrollIntoView({ block: "start", behavior: how });
  }
  btn.addEventListener("click", function () {
    var open = box.hidden;
    history.replaceState(history.state, "", open ? "#pro" : location.pathname + location.search);
    set(open, "auto");   // auto = CSS 의 부드러운 스크롤, 움직임 줄이기 설정이면 바로 이동
  });
  // 카드가 화면에 들어오면 숨은 구역의 사진을 미리 받아 둔다. 누르자마자 사진이 보이게.
  function warm() { Array.prototype.forEach.call(box.querySelectorAll('img[loading="lazy"]'), function (i) { i.decoding = "sync"; i.loading = "eager"; }); }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); warm(); } }, { rootMargin: "200px" });
    io.observe(btn);
  } else warm();
  window.addEventListener("hashchange", function () { if (location.hash === "#pro") set(true, "auto"); });
  if (location.hash === "#pro") set(true, "instant");
})();
