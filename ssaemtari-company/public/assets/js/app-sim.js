/* 메인 둘러보기 시뮬레이션: 장면(.sim)마다 튀어나오는 카드(.sim-pop)를 차례로 바꾼다.
   화면에 보일 때만 움직이고, 멈추기 단추와 점으로 직접 고를 수 있다. 모양 · 움직임은 app-sim.css, 글은 index.html */
(function () {
  "use strict";
  var sims = document.querySelectorAll(".sim");
  if (!sims.length) return;
  var still = document.documentElement.dataset.motion === "off" || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  Array.prototype.forEach.call(sims, function (sim) {
    var pops = sim.querySelectorAll(".sim-pop"), tabs = sim.querySelectorAll(".sim-tabs > span, .sim-line > span");
    var wait = Number(sim.getAttribute("data-wait")) || 4500, now = 0, timer = 0, seen = false, playing = !still, dots = [];

    /* 글을 낱말로 나눠 하나씩 나타나게 한다 */
    Array.prototype.forEach.call(sim.querySelectorAll(".w"), function (el) {
      var words = el.textContent.split(" "); el.textContent = "";
      words.forEach(function (w, i) { var s = document.createElement("span"); s.style.setProperty("--i", i); s.textContent = w; if (i) el.appendChild(document.createTextNode(" ")); el.appendChild(s); });
    });

    var bar = document.createElement("div"); bar.className = "sim-ctrl";
    Array.prototype.forEach.call(pops, function (p, i) {
      var b = document.createElement("button"); b.type = "button"; b.className = "sim-dot"; b.innerHTML = "<i></i>";
      b.setAttribute("aria-label", (i + 1) + "번째 화면: " + p.getAttribute("data-name"));
      b.addEventListener("click", function () { go(i); run(); });
      bar.appendChild(b); dots.push(b);
    });
    var toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "sim-toggle";
    toggle.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path class="i-pause" d="M5.5 3.5v9M10.5 3.5v9"/><path class="i-play" d="m5.5 3.5 7 4.5-7 4.5Z"/></svg>';
    toggle.addEventListener("click", function () { playing = !playing; label(); run(); });
    bar.appendChild(toggle); sim.querySelector(".sim-stage").appendChild(bar);

    function label() { toggle.setAttribute("aria-label", playing ? "움직임 멈추기" : "움직임 재생"); sim.classList.toggle("is-paused", !playing); }
    function go(i) {
      now = (i + pops.length) % pops.length;
      Array.prototype.forEach.call(pops, function (p, k) { p.classList.toggle("is-on", k === now); });
      Array.prototype.forEach.call(tabs, function (t, k) { t.classList.toggle("is-on", k === now); t.classList.toggle("is-past", k < now); });
      dots.forEach(function (d, k) { if (k === now) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current"); });
    }
    function run() {
      clearTimeout(timer);
      sim.classList.toggle("is-live", playing && seen);
      if (playing && seen && !document.hidden) timer = setTimeout(function () { go(now + 1); run(); }, Number(pops[now].getAttribute("data-wait")) || wait);
    }
    /* 카드를 읽거나 누르려는 동안에는 넘기지 않는다 */
    var hold = sim.querySelector(".sim-pops");
    hold.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") clearTimeout(timer); });
    hold.addEventListener("pointerleave", run);
    hold.addEventListener("focusin", function () { clearTimeout(timer); });
    hold.addEventListener("focusout", run);

    document.addEventListener("visibilitychange", run);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; run(); }, { threshold: 0.35 }).observe(sim); else seen = true;
    label(); go(0); run();
  });
})();
