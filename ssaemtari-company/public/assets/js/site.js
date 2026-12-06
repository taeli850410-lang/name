/* 공통 동작: 아이콘 바꾸기 · 테마 · 모바일 메뉴 · 서비스 그림 */
(function () {
  "use strict";

  /* ---------- 1. 아이콘: <span class="ms">이름</span> → 선 아이콘 SVG ---------- */
  var ICONS = window.ST_ICONS || {};
  function paintIcon(el) {
    var name = (el.getAttribute("data-icon") || el.textContent || "").trim();
    var body = ICONS[name];
    if (!body) return;
    el.setAttribute("data-icon", name);
    el.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" focusable="false">' + body + "</svg>";
    el.classList.add("is-svg");
  }
  function paintAll(root) {
    Array.prototype.forEach.call((root || document).querySelectorAll(".ms:not(.is-svg)"), paintIcon);
  }
  window.stPaintIcons = paintAll;

  /* ---------- 2. 서비스 카드 그림 (BUILD:SERVICE-CARDS 의 아이콘 이름으로 연결) ---------- */
  var SERVICE_ART = {
    map: "svc-zone",
    domain: "svc-property",
    verified_user: "svc-rights",
    analytics: "svc-feasibility"
  };
  Array.prototype.forEach.call(document.querySelectorAll(".service-card .icon-box"), function (box) {
    var ms = box.querySelector(".ms");
    var key = ms && ms.textContent.trim();
    if (!key || !SERVICE_ART[key]) return;
    var img = document.createElement("img");
    img.src = "/assets/img/" + SERVICE_ART[key] + ".webp";
    img.alt = "";
    img.className = "art";
    img.decoding = "async";
    img.width = 120; img.height = 76;
    img.onerror = function () { box.innerHTML = ""; box.appendChild(ms); paintIcon(ms); };
    box.innerHTML = "";
    box.appendChild(img);
  });

  paintAll(document);

  /* ---------- 3. 테마 ---------- */
  var root = document.documentElement;
  var themeBtns = document.querySelectorAll("[data-theme-toggle]");
  var media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function isDark() {
    var t = root.getAttribute("data-theme");
    if (t) return t === "dark";
    return !!(media && media.matches);
  }
  function syncThemeBtn() {
    var dark = isDark();
    Array.prototype.forEach.call(themeBtns, function (b) {
      b.setAttribute("aria-label", dark ? "밝은 화면으로 바꾸기" : "어두운 화면으로 바꾸기");
      var ms = b.querySelector(".ms");
      if (ms) { ms.classList.remove("is-svg"); ms.setAttribute("data-icon", dark ? "light_mode" : "dark_mode"); paintIcon(ms); }
    });
    var meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
    meta.content = dark ? "#0C0A22" : "#F3F3F8";
  }
  Array.prototype.forEach.call(themeBtns, function (b) {
    b.addEventListener("click", function () {
      var next = isDark() ? "light" : "dark";
      root.setAttribute("data-theme", next);
      try { localStorage.setItem("st-theme", next); } catch (e) {}
      syncThemeBtn();
      document.dispatchEvent(new CustomEvent("st:theme"));
    });
  });
  if (media && media.addEventListener) media.addEventListener("change", syncThemeBtn);
  syncThemeBtn();

  /* ---------- 4. 모바일 메뉴 ---------- */
  var menuBtn = document.querySelector("[data-menu-toggle]");
  var mobileNav = document.getElementById("mobile-nav");
  function setMenu(open) {
    if (!menuBtn || !mobileNav) return;
    mobileNav.hidden = !open;
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    var ms = menuBtn.querySelector(".ms");
    if (ms) { ms.classList.remove("is-svg"); ms.setAttribute("data-icon", open ? "close" : "menu"); paintIcon(ms); }
  }
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener("click", function () { setMenu(mobileNav.hidden); });
    mobileNav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !mobileNav.hidden) { setMenu(false); menuBtn.focus(); } });
    window.addEventListener("resize", function () { if (window.innerWidth > 980 && !mobileNav.hidden) setMenu(false); });
  }

  /* ---------- 5. 머리 메뉴: 지금 보는 구역 표시 ---------- */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  if (navLinks.length && "IntersectionObserver" in window) {
    var byId = {};
    navLinks.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        navLinks.forEach(function (a) { a.removeAttribute("aria-current"); });
        var a = byId[en.target.id];
        if (a) a.setAttribute("aria-current", "true");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
  }
})();
