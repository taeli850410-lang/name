/* 동네 모형 시뮬레이션 (상담 페이지 #district — 중개사용 페이지에서는 2026-12-19 에 뺐다)
   3D 판(district3d.js, three.js)을 가까이 왔을 때 불러온다.
   - WebGL 이 없거나 3D 가 실패하면 안의 정지 그림(hero-district.webp — 3D 판의 마지막 모습)이 그대로 보인다.
   - 예전 2D 만화 그림은 '장난감 같다'는 사장님 의견으로 없앴다(2026-12-17). */
(function () {
  "use strict";
  var host = document.getElementById("district");
  if (!host) return;
  function gl() { try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
  if (!gl() || !("noModule" in HTMLScriptElement.prototype)) return;   // 정지 그림 그대로
  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    var s = document.createElement("script"); s.type = "module"; s.src = "/assets/js/district3d.js?v=97059fd9";
    document.head.appendChild(s);
  }
  if (window.IntersectionObserver) {   // 가까이 왔을 때만 내려받는다(약 150KB)
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "600px 0px" });
    io.observe(host);
  } else load();
})();
