/* 메인 둘러보기 필름: 장면(.sim) 안의 카드(.sim-pop)를 차례로 바꾸고, 장면들을 세로 필름으로 흘린다.
   넓은 화면은 세 줄(중간 폭은 두 줄)로 위아래로, 휴대폰은 한 줄로 옆으로 흐르고 손으로 넘길 수 있다.
   화면에 보일 때만 움직인다. 마우스를 올리거나 멈추기 단추를 누르면 멈춘다. 모양은 app-sim.css, 글은 index.html */
(function () {
  "use strict";
  var film = document.getElementById("film"), toggle = document.getElementById("film-toggle");
  if (!film) return;
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var SPEED = [30, 24, 27], LANE = 26;          // 한 줄이 1초에 흐르는 길이(px) · 휴대폰
  var playing = !(document.documentElement.dataset.motion === "off" || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches));
  var started = playing, scenes = [];

  /* 글을 낱말로 나눠 하나씩 나타나게 한다 */
  each(film.querySelectorAll(".w"), function (el) {
    var words = el.textContent.split(" "); el.textContent = "";
    words.forEach(function (w, i) { var s = document.createElement("span"); s.style.setProperty("--i", i); s.textContent = w; if (i) el.appendChild(document.createTextNode(" ")); el.appendChild(s); });
  });

  /* 끝없이 이어지도록 장면을 한 벌 더 만든다. 화면 읽기 · 탭 이동에서는 뺀다 */
  var first = Array.prototype.slice.call(film.querySelectorAll(".sim"));
  var copy = first.map(function (s) {
    var c = s.cloneNode(true); c.setAttribute("aria-hidden", "true");
    each(c.querySelectorAll("a, button"), function (x) { x.tabIndex = -1; });
    return c;
  });

  /* ---------- 장면 한 장 ---------- */
  function scene(sim) {
    var pops = sim.querySelectorAll(".sim-pop"), row = sim.querySelector(".sim-tabs"), tabs = sim.querySelectorAll(".sim-tabs > span, .sim-line > span");
    var wait = Number(sim.getAttribute("data-wait")) || 4600, now = 0, timer = 0, seen = false, held = false;
    function go(i) {
      now = i % pops.length;
      each(pops, function (p, k) { p.classList.toggle("is-on", k === now); });
      each(tabs, function (t, k) { t.classList.toggle("is-on", k === now); t.classList.toggle("is-past", k < now); });
      if (row && tabs[now]) row.scrollTo({ left: Math.max(0, tabs[now].offsetLeft - row.clientWidth / 2 + tabs[now].offsetWidth / 2), behavior: playing && seen ? "smooth" : "auto" });
    }
    function run() {
      clearTimeout(timer);
      sim.classList.toggle("is-live", playing && seen);
      if (playing && seen && !held && !document.hidden) timer = setTimeout(function () { go(now + 1); run(); }, wait);
    }
    /* 카드를 읽거나 누르려는 동안에는 다음 카드로 넘기지 않는다 */
    var hold = sim.querySelector(".sim-pops");
    hold.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") { held = true; clearTimeout(timer); } });
    hold.addEventListener("pointerleave", function () { held = false; run(); });
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; run(); }, { threshold: 0.3 }).observe(sim); else seen = true;
    go(0); run();
    return run;
  }

  /* ---------- 필름 배치 ---------- */
  var cols = -1, seenFilm = false;
  function place() {
    var w = film.parentNode.clientWidth, n = !started || w < 660 ? 0 : w < 1030 ? 2 : 3;
    if (n !== cols) {
      cols = n; film.textContent = ""; film.classList.toggle("is-wall", n > 0);
      if (n) for (var c = 0; c < n; c++) {
        var col = document.createElement("div"), inn = document.createElement("div"); col.className = "film-col"; inn.className = "film-in";
        var mine = function (s, i) { if (i % n === c) inn.appendChild(s); };
        first.forEach(mine); copy.forEach(mine); col.appendChild(inn); film.appendChild(col);
      }
      else first.concat(started ? copy : []).forEach(function (s) { film.appendChild(s); });
      pos = film.scrollLeft = 0;
    }
    each(film.querySelectorAll(".film-in"), function (x, i) { x.style.setProperty("--dur", Math.round(x.offsetHeight / 2 / SPEED[i]) + "s"); });
  }
  /* 탭 키로 들어간 장면이 보이는 자리로 줄을 옮긴다(그동안 멈춤은 app-sim.css 의 :focus-visible) */
  film.addEventListener("focusin", function (e) {
    var col = e.target.closest(".film-col"), sim = e.target.closest(".sim"); if (!col || !e.target.matches(":focus-visible")) return;
    var inn = col.firstChild, list = inn.children, an = inn.getAnimations ? inn.getAnimations()[0] : null; if (!an) return;
    var loop = list[list.length / 2].offsetTop - list[0].offsetTop, at = sim.offsetTop - list[0].offsetTop - (col.clientHeight - sim.offsetHeight) / 2;
    var t = an.effect.getComputedTiming(), go = Math.max(0, Math.min(loop - 1, at)) / loop;
    an.currentTime = Math.min(0.9999, t.direction === "reverse" ? 1 - go : go) * t.duration;
    /* 브라우저가 옮기기 전 자리를 기준으로 밀어 둔 것을 되돌린다 */
    requestAnimationFrame(function () {
      col.scrollTop = 0;
      var r = film.getBoundingClientRect(); if (r.top < 76 || r.bottom > window.innerHeight + 40) window.scrollBy({ top: r.top - 90, behavior: "instant" });
    });
  });
  film.addEventListener("focusout", function () { each(film.querySelectorAll(".film-col"), function (c) { c.scrollTop = 0; }); });

  /* 휴대폰: 옆으로 저절로 흐르고, 손을 대면 멈췄다가 다시 흐른다 */
  var pos = 0, last = 0, raf = 0, rest = 0, touching = false;
  function lane(t) {
    raf = 0;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    if (t < rest || touching) pos = film.scrollLeft;
    else { pos += LANE * dt; film.scrollLeft = pos; }
    var half = copy[0].offsetLeft - first[0].offsetLeft;
    if (half > 0 && pos >= half && !touching) { pos -= half; film.scrollLeft = pos; }
    lanes();
  }
  function lanes() { if (playing && seenFilm && cols === 0 && !document.hidden) { if (!raf) raf = requestAnimationFrame(lane); } else { cancelAnimationFrame(raf); raf = last = 0; } }
  film.addEventListener("touchstart", function () { touching = true; }, { passive: true });
  ["touchend", "touchcancel"].forEach(function (n) { film.addEventListener(n, function () { touching = false; rest = performance.now() + 2200; }, { passive: true }); });
  film.addEventListener("wheel", function (e) { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) rest = performance.now() + 1500; }, { passive: true });

  function update() {
    film.classList.toggle("is-paused", !playing || !seenFilm);
    if (toggle) { toggle.classList.toggle("is-paused", !playing); toggle.querySelector("span").textContent = playing ? "멈추기" : "움직이기"; }
    scenes.forEach(function (run) { run(); }); lanes();
  }
  if (toggle) { toggle.hidden = false; toggle.addEventListener("click", function () { playing = !playing; if (playing && !started) { started = true; place(); } update(); }); }
  document.addEventListener("visibilitychange", update);

  place();
  scenes = first.concat(copy).map(scene);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seenFilm = e[e.length - 1].isIntersecting; update(); }, { rootMargin: "80px" }).observe(film); else seenFilm = true;
  if (window.ResizeObserver) new ResizeObserver(place).observe(film.parentNode); else window.addEventListener("resize", place);
  update();
})();
