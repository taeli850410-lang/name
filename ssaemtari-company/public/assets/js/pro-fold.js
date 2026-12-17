/* 예전 주소 /#pro (메인 안에서 펼치던 중개사용 서비스)로 들어오면 새 페이지 /pro/ 로 보낸다.
   "중개사용" 카드 버튼은 이제 /pro/ 로 바로 가는 링크다(사장님 요청 2026-12-17). */
(function () {
  "use strict";
  function go() { if (location.hash === "#pro") location.replace("/pro/"); }
  go();
  window.addEventListener("hashchange", go);
})();
