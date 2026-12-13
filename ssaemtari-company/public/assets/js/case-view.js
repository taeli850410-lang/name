/* 홈페이지 제작 예시: 카드를 누르면 큰 그림으로 보여 준다(상담 페이지). 글과 그림은 누른 카드에서 그대로 가져온다 */
(function () {
  "use strict";
  var view = document.getElementById("case-view");
  if (!view || !view.showModal) return;
  var big = view.querySelector(".case-big"), title = view.querySelector("h2"), text = view.querySelector("p");
  document.addEventListener("click", function (e) {
    var card = e.target.closest("[data-case]");
    if (card) {
      var img = card.querySelector("img");
      big.src = img.src; big.alt = img.alt;
      title.textContent = card.querySelector("b").textContent + " · 샘플 디자인";
      text.textContent = card.querySelector(".case-cat").firstChild.textContent + " · " + card.querySelector(".case-desc").textContent;
      view.showModal(); view.scrollTop = 0;
    } else if (e.target === view || e.target.closest("[data-case-close]")) view.close();   // 바깥 어두운 곳 · 닫기 단추(Esc 는 브라우저가 닫는다)
  });
})();
