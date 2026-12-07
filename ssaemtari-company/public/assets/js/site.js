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
    map: "/assets/img/svc-zone.webp?v=9203798e",
    domain: "/assets/img/svc-property.webp?v=c7db13a2",
    verified_user: "/assets/img/svc-rights.webp?v=e25bd2cb",
    analytics: "/assets/img/svc-feasibility.webp?v=14ba6c55"
  };
  Array.prototype.forEach.call(document.querySelectorAll(".service-card .icon-box"), function (box) {
    var ms = box.querySelector(".ms");
    var key = ms && ms.textContent.trim();
    if (!key || !SERVICE_ART[key]) return;
    var img = document.createElement("img");
    img.src = SERVICE_ART[key]; // 주소 전체를 적어 두면 assetver.py 가 버전(?v=)을 붙인다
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
    return true; /* 기본은 블랙 · 골드(어두운 화면) */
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
    meta.content = dark ? "#010100" : "#F7F4EC";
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
    window.addEventListener("resize", function () { if (window.innerWidth > 1180 && !mobileNav.hidden) setMenu(false); });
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

  /* ---------- 6. 표: 휴대폰에서 카드로 보이도록 칸마다 제목 붙이기 ---------- */
  function labelTables() {
    Array.prototype.forEach.call(document.querySelectorAll(".data-table"), function (t) {
      var rows = t.tHead ? t.tHead.rows : [];
      if (rows.length !== 1) return;            /* 머리 줄이 여러 개인 표는 가로 넘김 유지 */
      var heads = Array.prototype.map.call(rows[0].cells, function (c) { return c.textContent.replace(/\s+/g, " ").trim(); });
      Array.prototype.forEach.call(t.tBodies, function (tb) {
        Array.prototype.forEach.call(tb.rows, function (tr) {
          Array.prototype.forEach.call(tr.cells, function (td, i) {
            if (heads[i]) td.setAttribute("data-label", heads[i]);
            /* 칸 안에 글과 꼬리표가 섞여 있으면 한 덩어리로 묶어 카드 배치가 깨지지 않게 */
            if (i > 0 && !td.querySelector(":scope > .td-v") && td.childNodes.length > 1) {
              var wrap = document.createElement("span"); wrap.className = "td-v";
              while (td.firstChild) wrap.appendChild(td.firstChild);
              td.appendChild(wrap);
            }
          });
        });
      });
      t.classList.add("stack");
    });
  }
  labelTables();
  window.stLabelTables = labelTables;

  /* ---------- 7. 휴대폰 하단 상담 바: 상담 구역·바닥글·메뉴가 보이면 숨김 ---------- */
  var mcta = document.getElementById("m-cta");
  if (mcta && "IntersectionObserver" in window) {
    var seen = {};
    var sync = function () {
      var hide = seen.contact || seen.footer || (mobileNav && !mobileNav.hidden) || window.scrollY < 240;
      mcta.classList.toggle("is-hidden", !!hide);
      if (hide) mcta.setAttribute("inert", ""); else mcta.removeAttribute("inert");
    };
    var io2 = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { seen[en.target.id === "contact" ? "contact" : "footer"] = en.isIntersecting; });
      sync();
    }, { rootMargin: "0px 0px -20% 0px" });
    var c = document.getElementById("contact"), f = document.querySelector(".site-footer");
    if (c) io2.observe(c);
    if (f) { if (!f.id) f.id = "site-footer"; io2.observe(f); }
    window.addEventListener("scroll", sync, { passive: true });
    if (menuBtn) menuBtn.addEventListener("click", function () { setTimeout(sync, 0); });
    sync();
  }
})();
