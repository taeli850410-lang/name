/* 동네 모형 시뮬레이션 (상담 페이지 #district)
   돋보기가 물건을 하나씩 확대해 보고, 결과가 체크판에 적힌다. 라이브러리 없이 캔버스에 직접 그린다.
   - 스크립트가 없으면 안의 그림(hero-district.webp)이 그대로 보인다.
   - 화면 밖 · 다른 탭에서는 멈춘다. '동작 줄이기' 설정이면 멈춘 채로 시작하고, 버튼으로 재생할 수 있다. */
/* 3D 판(district3d.js, three.js)이 먼저다. WebGL 이 없거나 3D 가 실패하면 아래 2D 그림을 그린다. */
(function () {
  "use strict";
  var host = document.getElementById("district");
  if (!host) return;
  function flat() { setTimeout(function () { window.stDistrict2d(); }, 0); }   // 2D 함수는 이 파일 아래에 있다
  function gl() { try { var c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch (e) { return false; } }
  if (!gl() || !("noModule" in HTMLScriptElement.prototype)) { flat(); return; }
  var loaded = false;
  function load() {
    if (loaded) return; loaded = true;
    var s = document.createElement("script"); s.type = "module"; s.src = "/assets/js/district3d.js?v=d8277f87";
    s.onerror = flat;
    document.head.appendChild(s);
  }
  if (window.IntersectionObserver) {   // 가까이 왔을 때만 내려받는다(약 150KB)
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: "600px 0px" });
    io.observe(host);
  } else load();
})();

window.stDistrict2d = function () {
  "use strict";
  var host = document.getElementById("district");
  if (!host || host.classList.contains("is-live") || !window.CanvasRenderingContext2D) return;

  /* ---------- 화면 좌표 ---------- */
  var VW = 1500, VH = 1200, OX = 640, OY = 700, C = 0.866;
  function pr(x, y, z) { return [OX + (x - y) * C, OY + (x + y) * 0.5 - (z || 0)]; }

  var INK = "#93491F", GOLD = "#9C6B1A", GOLD_D = "#7E5412", GOLD_L = "#B98A35", WIN = "#C6A057",
      WALL = "#FFFDF8", WALL_R = "#FBE6CC", CREAM = "#FFF6E4", PINK = "#F8B4C6", PINK_D = "#F394A6",
      ROOF_LINE = "rgba(70,42,4,.34)";
  var TONE = { ok: "#1F9D66", warn: "#D9822B", bad: "#D8483B" };

  /* ---------- 살펴볼 물건 ---------- */
  var STOPS = [
    { name: "아파트", check: "실거래가 · 전세가율", tone: "ok", mark: "✓", result: "확인 완료", at: [-30, -350, 150], foot: [-30, -350, 64, 64], key: "t2" },
    { name: "빌라 · 주택", check: "위반건축물 여부", tone: "warn", mark: "!", result: "확인 필요", at: [-215, 25, 30], foot: [-215, 25, 88, 74], key: "h3" },
    { name: "토지", check: "도로에 접했는지", tone: "bad", mark: "✕", result: "위험 발견", at: [60, -135, 6], foot: [60, -135, 120, 100], key: "land" },
    { name: "상가 · 빌딩", check: "임대차 · 공실", tone: "ok", mark: "✓", result: "확인 완료", at: [0, 15, 62], foot: [0, 15, 150, 104], key: "office" },
    { name: "재개발", check: "입주권 · 분담금", tone: "warn", mark: "!", result: "확인 필요", at: [190, -335, 130], foot: [190, -335, 66, 66], key: "site" }
  ];
  var STEP = 3.4, MOVE = 1.05, LOOP = STOPS.length * STEP + 4.2, INTRO = 1.9;

  /* ---------- 셈 ---------- */
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function seg(t, a, b) { return clamp((t - a) / (b - a), 0, 1); }
  function inOut(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function out(k) { return 1 - Math.pow(1 - k, 3); }
  function back(k) { var c = 1.25; return k <= 0 ? 0 : 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); }
  function mix(a, b, k) { return a + (b - a) * k; }

  /* ---------- 그리기 도구 ---------- */
  var g; // 지금 그리는 캔버스
  function path(pts, close) {
    g.beginPath();
    for (var i = 0; i < pts.length; i++) g[i ? "lineTo" : "moveTo"](pts[i][0], pts[i][1]);
    if (close !== false) g.closePath();
  }
  function face(pts, fill, w) {
    path(pts); g.fillStyle = fill; g.fill();
    if (w !== 0) { g.strokeStyle = INK; g.lineWidth = w || 1.7; g.stroke(); }
  }
  function line(a, b, color, w) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.strokeStyle = color || INK; g.lineWidth = w || 1.6; g.stroke(); }
  function grad(a, b, c1, c2) { var q = g.createLinearGradient(a[0], a[1], b[0], b[1]); q.addColorStop(0, c1); q.addColorStop(1, c2); return q; }
  // 바닥과 나란한 면 위에 그리기 (a: 오른쪽 아래로, b: 왼쪽 아래로)
  function onPlane(x, y, z, fn) { var p = pr(x, y, z); g.save(); g.transform(C, 0.5, -C, 0.5, p[0], p[1]); fn(); g.restore(); }
  // 상자: 왼쪽 앞면 · 오른쪽 앞면 · 윗면
  function box(x, y, w, d, z0, h, left, right, top, lw) {
    var X0 = x - w / 2, X1 = x + w / 2, Y0 = y - d / 2, Y1 = y + d / 2, z = z0 + h;
    face([pr(X0, Y1, z0), pr(X1, Y1, z0), pr(X1, Y1, z), pr(X0, Y1, z)], left, lw);
    face([pr(X1, Y1, z0), pr(X1, Y0, z0), pr(X1, Y0, z), pr(X1, Y1, z)], right, lw);
    face([pr(X0, Y0, z), pr(X1, Y0, z), pr(X1, Y1, z), pr(X0, Y1, z)], top, lw);
  }
  // 벽 위의 네모. side: "l"(왼쪽 앞면) | "r"(오른쪽 앞면), u: 앞 모서리에서 잰 거리
  function wallRect(b, side, u0, u1, z0, z1) {
    var X1 = b.x + b.w / 2, Y1 = b.y + b.d / 2;
    var f = side === "l" ? function (u, z) { return pr(X1 - u, Y1, z); } : function (u, z) { return pr(X1, Y1 - u, z); };
    var p = [f(u0, z0), f(u1, z0), f(u1, z1), f(u0, z1)];
    g.moveTo(p[0][0], p[0][1]); g.lineTo(p[1][0], p[1][1]); g.lineTo(p[2][0], p[2][1]); g.lineTo(p[3][0], p[3][1]); g.closePath();
  }
  function shade(b, k) {
    g.save(); g.globalAlpha = 0.16 * k; g.fillStyle = GOLD;
    path([pr(b.x - b.w / 2, b.y + b.d / 2 + 4), pr(b.x + b.w / 2 + 4, b.y + b.d / 2 + 4), pr(b.x + b.w / 2 + 34, b.y - b.d / 2 + 10), pr(b.x + b.w / 2 + 20, b.y - b.d / 2 - 14), pr(b.x + b.w / 2, b.y - b.d / 2)]);
    g.fill(); g.restore();
  }

  /* ---------- 건물 ---------- */
  function tower(b, k) {
    var h = b.h * k; if (h < 2) return;
    box(b.x, b.y, b.w, b.d, b.z || 0, h, WALL, grad(pr(b.x + b.w / 2, b.y + b.d / 2, h), pr(b.x + b.w / 2, b.y - b.d / 2, 0), "#FFF4E4", "#F6D6B0"), WALL);
    var z0 = b.z || 0, n = Math.floor((h - 26) / 17), i, z;
    g.beginPath();
    for (i = 0; i < n; i++) {
      z = z0 + 24 + i * 17;
      wallRect(b, "l", 8, 25, z, z + 9); wallRect(b, "l", 37, 54, z, z + 9);
      wallRect(b, "r", 8, 25, z, z + 9); wallRect(b, "r", 37, 54, z, z + 9);
    }
    g.fillStyle = WIN; g.fill();
    var X1 = b.x + b.w / 2, Y1 = b.y + b.d / 2;
    if (h > 18) { line(pr(X1 - b.w, Y1, z0 + 14), pr(X1, Y1, z0 + 14), INK, 1.2); line(pr(X1, Y1, z0 + 14), pr(X1, Y1 - b.d, z0 + 14), INK, 1.2); }
    if (k > 0.8) box(b.x, b.y, 28, 28, z0 + h, 24 * seg(k, 0.8, 1), GOLD, GOLD_D, GOLD_L);
  }
  // 박공지붕 집. gx: 박공이 오른쪽 앞면에 있다 / 아니면 왼쪽 앞면에 있다
  function house(b, k) {
    if (k <= 0.02) return;
    var h = b.h * k, r = b.r * k, X0 = b.x - b.w / 2, X1 = b.x + b.w / 2, Y0 = b.y - b.d / 2, Y1 = b.y + b.d / 2, o = 6, i, p, q;
    var right = grad(pr(X1, Y1, h), pr(X1, Y0, 0), "#FFF2E0", "#F6D6B0");
    if (b.gx) {
      face([pr(X0, Y1), pr(X1, Y1), pr(X1, Y1, h), pr(X0, Y1, h)], WALL);
      face([pr(X1, Y1), pr(X1, Y0), pr(X1, Y0, h), pr(X1, b.y, h + r), pr(X1, Y1, h)], right);
      detail(b, h, "l", "r");
      var s = (h + r - h) / (b.d / 2), e = h - s * o;
      face([pr(X0 - o, Y1 + o, e), pr(X1 + o, Y1 + o, e), pr(X1 + o, b.y, h + r), pr(X0 - o, b.y, h + r)], GOLD);
      g.beginPath();
      for (i = 1; i < 12; i++) { p = pr(X0 - o + (b.w + 2 * o) * i / 12, Y1 + o, e); q = pr(X0 - o + (b.w + 2 * o) * i / 12, b.y, h + r); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      for (i = 1; i < 6; i++) { p = pr(X0 - o, mix(Y1 + o, b.y, i / 6), mix(e, h + r, i / 6)); q = pr(X1 + o, mix(Y1 + o, b.y, i / 6), mix(e, h + r, i / 6)); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      g.strokeStyle = ROOF_LINE; g.lineWidth = 1; g.stroke();
      line(pr(X1 + o, b.y, h + r), pr(X1 + o, Y0 - o, e), INK, 4.2);
    } else {
      face([pr(X1, Y1), pr(X1, Y0), pr(X1, Y0, h), pr(X1, Y1, h)], right);
      face([pr(X0, Y1), pr(X1, Y1), pr(X1, Y1, h), pr(b.x, Y1, h + r), pr(X0, Y1, h)], WALL);
      detail(b, h, "r", "l");
      var s2 = r / (b.w / 2), e2 = h - s2 * o;
      face([pr(X1 + o, Y1 + o, e2), pr(X1 + o, Y0 - o, e2), pr(b.x, Y0 - o, h + r), pr(b.x, Y1 + o, h + r)], GOLD);
      g.beginPath();
      for (i = 1; i < 12; i++) { p = pr(X1 + o, Y0 - o + (b.d + 2 * o) * i / 12, e2); q = pr(b.x, Y0 - o + (b.d + 2 * o) * i / 12, h + r); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      for (i = 1; i < 6; i++) { p = pr(mix(X1 + o, b.x, i / 6), Y1 + o, mix(e2, h + r, i / 6)); q = pr(mix(X1 + o, b.x, i / 6), Y0 - o, mix(e2, h + r, i / 6)); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      g.strokeStyle = ROOF_LINE; g.lineWidth = 1; g.stroke();
      line(pr(b.x, Y1 + o, h + r), pr(X0 - o, Y1 + o, e2), INK, 4.2);
    }
  }
  function detail(b, h, longSide, gable) {
    if (h < 20) return;
    var L = longSide === "l" ? b.w : b.d, S = gable === "l" ? b.w : b.d;
    g.beginPath();
    wallRect(b, longSide, L * 0.12, L * 0.27, h * 0.42, h * 0.74); wallRect(b, longSide, L * 0.74, L * 0.89, h * 0.42, h * 0.74);
    wallRect(b, gable, S * 0.12, S * 0.28, h * 0.5, h * 0.82); wallRect(b, gable, S * 0.72, S * 0.88, h * 0.5, h * 0.82);
    g.fillStyle = WIN; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke();
    g.beginPath(); wallRect(b, longSide, L * 0.4, L * 0.6, 0, h * 0.62); wallRect(b, gable, S * 0.4, S * 0.6, 0, h * 0.62);
    g.fillStyle = CREAM; g.fill(); g.stroke();
  }
  function office(b, k) {
    var h = b.h * k; if (h < 2) return;
    box(b.x, b.y, b.w, b.d, 0, h, WALL, grad(pr(b.x + b.w / 2, b.y + b.d / 2, h), pr(b.x + b.w / 2, b.y - b.d / 2, 0), "#FFF2E0", "#F6D6B0"), WALL);
    var i, j, z, n = Math.floor((h - 44) / 24);
    g.beginPath();
    for (i = 0; i < n; i++) { z = 46 + i * 24; for (j = 0; j < 6; j++) wallRect(b, "l", 9 + j * 23.4, 24 + j * 23.4, z, z + 15); for (j = 0; j < 4; j++) wallRect(b, "r", 10 + j * 23, 25 + j * 23, z, z + 15); }
    g.fillStyle = GOLD; g.fill();
    if (h > 40) {
      g.beginPath(); wallRect(b, "l", 10, 66, 3, 25); wallRect(b, "l", 78, 138, 3, 25); wallRect(b, "r", 12, 90, 3, 25);
      g.fillStyle = "#F3DDB7"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      awning(b, "l", 4, b.w - 4, 34); awning(b, "r", 6, b.d - 6, 34);
    }
    if (k > 0.85) { box(b.x - 28, b.y - 8, 44, 40, h, 20 * seg(k, 0.85, 1), GOLD, GOLD_D, GOLD_L); box(b.x + 38, b.y + 14, 22, 22, h, 12 * seg(k, 0.85, 1), WALL, WALL_R, WALL); }
  }
  function awning(b, side, u0, u1, z) {
    var X1 = b.x + b.w / 2, Y1 = b.y + b.d / 2, n = Math.max(4, Math.round((u1 - u0) / 13)), i;
    function p(u, o, zz) { return side === "l" ? pr(X1 - u, Y1 + o, zz) : pr(X1 + o, Y1 - u, zz); }
    for (i = 0; i < n; i++) { var a = mix(u0, u1, i / n), c = mix(u0, u1, (i + 1) / n); face([p(a, 0, z), p(c, 0, z), p(c, 14, z - 10), p(a, 14, z - 10)], i % 2 ? "#FFFFFF" : PINK, 0); }
    path([p(u0, 0, z), p(u1, 0, z), p(u1, 14, z - 10), p(u0, 14, z - 10)]); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
  }
  function shop(b, k) {
    var h = b.h * k; if (h < 2) return;
    box(b.x, b.y, b.w, b.d, 0, h, WALL, WALL_R, WALL);
    if (k > 0.7) {
      g.beginPath(); wallRect(b, "l", 8, b.w - 8, 3, 22); wallRect(b, "r", 8, b.d - 8, 3, 22);
      g.fillStyle = "#F3DDB7"; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();
      awning(b, "l", 2, b.w - 2, 33); awning(b, "r", 2, b.d - 2, 33);
    }
  }
  function tree(b, k) {
    if (k <= 0) return;
    var p = pr(b.x, b.y), s = b.s * k;
    line(p, [p[0], p[1] - 20 * s], INK, 3 * s);
    g.beginPath(); g.ellipse(p[0], p[1] - 34 * s, 15 * s, 19 * s, 0, 0, 7); g.fillStyle = b.pink ? PINK : "#F2DFB4"; g.fill(); g.strokeStyle = b.pink ? "#C96A82" : GOLD; g.lineWidth = 1.6; g.stroke();
  }
  function land(b, k) {
    if (k <= 0.02) return;
    box(b.x, b.y, b.w * k, b.d * k, 0, 12, CREAM, WALL_R, PINK);
    if (k > 0.9) { var p = pr(b.x + 34, b.y - 22, 12); line(p, [p[0], p[1] - 40], INK, 2.4); path([[p[0], p[1] - 40], [p[0] + 25, p[1] - 32], [p[0], p[1] - 23]]); g.fillStyle = PINK_D; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke(); }
  }
  function siteTower(b, k, built) {
    if (k <= 0.02) return;
    var full = b.h * k, h = Math.max(18, full * built), X0 = b.x - b.w / 2, X1 = b.x + b.w / 2, Y0 = b.y - b.d / 2, Y1 = b.y + b.d / 2, z;
    tower({ x: b.x, y: b.y, w: b.w, d: b.d, h: h }, built > 0.985 ? 1 : 0.79 / 0.79 * 0.8);
    if (built < 0.985) {   // 아직 안 올라간 층은 분홍 점선 윤곽
      g.save(); g.setLineDash([7, 6]); g.lineDashOffset = -clock * 12;
      path([pr(X0, Y1, full), pr(X1, Y1, full), pr(X1, Y0, full), pr(X0, Y0, full)]); g.strokeStyle = PINK_D; g.lineWidth = 2.4; g.stroke();
      [[X0, Y1], [X1, Y1], [X1, Y0]].forEach(function (c) { line(pr(c[0], c[1], h * 0.8), pr(c[0], c[1], full), PINK_D, 2.4); });
      g.restore();
      z = h * 0.8; // 공사 중인 맨 위층의 비계
      g.beginPath();
      for (var i = 0; i <= 4; i++) { var p = pr(X0 + b.w * i / 4, Y1, z), q = pr(X0 + b.w * i / 4, Y1, z + 16); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); p = pr(X1, Y0 + b.d * i / 4, z); q = pr(X1, Y0 + b.d * i / 4, z + 16); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); }
      g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
    }
  }
  function car(b) {
    var a = b.alpha; if (a <= 0) return;
    g.save(); g.globalAlpha *= a;
    var w = b.alongX ? 30 : 15, d = b.alongX ? 15 : 30;
    box(b.x, b.y, w, d, 3, 8, b.c[0], b.c[1], b.c[2], 1.4); box(b.x, b.y, w * 0.56, d * 0.56 + (b.alongX ? 3 : 0), 11, 7, "#FFF", "#F3DDB7", "#FFF", 1.2);
    g.restore();
  }

  /* ---------- 배치 ---------- */
  var ITEMS = [
    { f: tower, key: "t0", x: -250, y: -332, w: 62, d: 62, h: 244 }, { f: tower, key: "t1", x: -140, y: -346, w: 62, d: 62, h: 208 },
    { f: tower, key: "t2", x: -30, y: -350, w: 62, d: 62, h: 232 }, { f: tower, key: "t3", x: 80, y: -346, w: 62, d: 62, h: 192 },
    { f: "site", key: "site", x: 190, y: -335, w: 62, d: 62, h: 226 },
    { f: land, key: "land", x: 60, y: -135, w: 120, d: 100 },
    { f: office, key: "office", x: 0, y: 15, w: 150, d: 104, h: 118 },
    { f: house, key: "h0", x: -215, y: -140, w: 96, d: 76, h: 40, r: 36, gx: 1 }, { f: house, key: "h1", x: -330, y: -120, w: 84, d: 72, h: 38, r: 34, gx: 1 },
    { f: house, key: "h2", x: -345, y: 15, w: 74, d: 90, h: 38, r: 34 }, { f: house, key: "h3", x: -215, y: 25, w: 88, d: 74, h: 42, r: 36, gx: 1 },
    { f: house, key: "h4", x: -320, y: 205, w: 74, d: 88, h: 38, r: 34 }, { f: house, key: "h5", x: -195, y: 195, w: 88, d: 72, h: 40, r: 34, gx: 1 },
    { f: house, key: "h6", x: -190, y: 325, w: 76, d: 70, h: 36, r: 32, gx: 1 }, { f: house, key: "h7", x: -60, y: 205, w: 74, d: 88, h: 40, r: 34 },
    { f: house, key: "h8", x: -50, y: 330, w: 88, d: 72, h: 38, r: 34, gx: 1 }, { f: house, key: "h9", x: 75, y: 210, w: 76, d: 70, h: 36, r: 32, gx: 1 },
    { f: shop, key: "s0", x: 262, y: -130, w: 84, d: 84, h: 46 }, { f: shop, key: "s1", x: 262, y: -18, w: 84, d: 84, h: 46 }, { f: shop, key: "s2", x: 262, y: 94, w: 84, d: 84, h: 46 },
    { f: tree, x: 372, y: -70, s: 1.1 }, { f: tree, x: 380, y: 40, s: 1.1, pink: 1 }, { f: tree, x: 240, y: 200, s: 1.1 }, { f: tree, x: 300, y: 215, s: 1.25, pink: 1 }, { f: tree, x: 235, y: 275, s: 1.2, pink: 1 }, { f: tree, x: 300, y: 285, s: 1.1 },
    { f: tree, x: 75, y: 330, s: 1.1, pink: 1 }, { f: tree, x: 60, y: 400, s: 1.1 }, { f: tree, x: -280, y: 320, s: 1 }, { f: tree, x: -70, y: -190, s: 1.05, pink: 1 }, { f: tree, x: -110, y: -195, s: 0.95 }, { f: tree, x: -400, y: 100, s: 1, pink: 1 }
  ];
  ITEMS.forEach(function (o) { o.depth = o.x + o.y; o.delay = 0.15 + (o.depth + 600) / 1250 * 0.9; });
  var ROADS = [
    { x: 1, at: -242, a: -395, b: 395 }, { x: 0, at: 160, a: -242, b: 425 }, { x: 1, at: 112, a: -425, b: 160 }
  ];
  var CARS = [
    { r: 0, v: 62, o: 0, c: [PINK_D, "#D9788D", PINK] }, { r: 0, v: -50, o: 420, c: [GOLD_L, GOLD_D, "#D9B35F"] },
    { r: 1, v: 56, o: 120, c: [GOLD_L, GOLD_D, "#D9B35F"] }, { r: 2, v: -46, o: 260, c: [PINK_D, "#D9788D", PINK] }, { r: 2, v: 58, o: 60, c: ["#FFFFFF", "#F3DDB7", "#FFFFFF"] }
  ];

  /* ---------- 장면 ---------- */
  var clock = 0;
  function disc() {
    var R = 490, rx = R * 1.2247, ry = R * 0.7071;
    function band(dy, h, fill) { g.beginPath(); g.ellipse(OX, OY + dy + h, rx, ry, 0, 0, Math.PI); g.lineTo(OX - rx, OY + dy); g.ellipse(OX, OY + dy, rx, ry, 0, Math.PI, 0, true); g.closePath(); g.fillStyle = fill; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2; g.stroke(); }
    var side = g.createLinearGradient(OX - rx, 0, OX + rx, 0); side.addColorStop(0, "#FFFFFF"); side.addColorStop(0.45, "#FFF8EC"); side.addColorStop(1, "#F0CFA8");
    var rim = g.createLinearGradient(OX - rx, 0, OX + rx, 0); rim.addColorStop(0, GOLD_L); rim.addColorStop(1, GOLD_D);
    band(26, 62, side); band(0, 26, rim);
    g.beginPath(); g.ellipse(OX, OY, rx, ry, 0, 0, 7); g.fillStyle = "#FFFDF8"; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2; g.stroke();
  }
  function roads() {
    g.save(); g.lineCap = "round";
    ROADS.forEach(function (r) {
      var a = r.x ? pr(r.a, r.at) : pr(r.at, r.a), b = r.x ? pr(r.b, r.at) : pr(r.at, r.b);
      line(a, b, "#F6EAD3", 21); g.setLineDash([0.1, 12]); line(a, b, GOLD, 4.6); g.setLineDash([]);
    });
    g.restore();
  }
  function scene(s) {
    disc(); roads();
    // 지금 보는 물건의 자리 표시
    if (s.hot > 0) {
      var f = STOPS[s.i].foot;
      [0, 0.5].forEach(function (o) {
        var k = (clock * 0.8 + o) % 1, m = 8 + k * 34;
        g.save(); g.globalAlpha *= s.hot * (1 - k); path([pr(f[0] - f[2] / 2 - m, f[1] - f[3] / 2 - m), pr(f[0] + f[2] / 2 + m, f[1] - f[3] / 2 - m), pr(f[0] + f[2] / 2 + m, f[1] + f[3] / 2 + m), pr(f[0] - f[2] / 2 - m, f[1] + f[3] / 2 + m)]);
        g.strokeStyle = PINK_D; g.lineWidth = 5; g.lineJoin = "round"; g.stroke(); g.restore();
      });
    }
    ITEMS.forEach(function (o) { if (o.w && o.f !== land) shade(o, s.grow(o)); });
    var list = ITEMS.slice();
    CARS.forEach(function (c) {
      var r = ROADS[c.r], L = r.b - r.a, u = (((clock * c.v + c.o) % L) + L) % L, e = Math.min(u, L - u);
      var o = { f: car, x: r.x ? r.a + u : r.at, y: r.x ? r.at : r.a + u, alongX: !!r.x, c: c.c, alpha: clamp(e / 40, 0, 1) * s.cars };
      o.depth = o.x + o.y; list.push(o);
    });
    list.sort(function (a, b) { return a.depth - b.depth; });
    list.forEach(function (o) {
      var hop = o.key && s.hot > 0 && STOPS[s.i].key === o.key ? Math.sin(s.hop * Math.PI) * 9 : 0;
      g.save(); if (hop) g.translate(0, -hop);
      if (o.f === "site") siteTower(o, s.grow(o), s.built); else o.f(o, s.grow(o));
      g.restore();
    });
    crane(s);
  }
  function crane(s) {
    var k = s.crane; if (k <= 0) return;
    var x = 292, y = -322, H = 320 * k, i, n = 15, a, b;
    g.save(); g.lineJoin = "round"; g.lineCap = "round";
    a = pr(x - 7, y + 7); b = pr(x + 7, y - 7);
    line(a, [a[0], a[1] - H], GOLD_D, 3.2); line(b, [b[0], b[1] - H], GOLD_D, 3.2);
    g.beginPath(); for (i = 0; i <= n; i++) g[i ? "lineTo" : "moveTo"](i % 2 ? a[0] : b[0], a[1] - H * i / n); g.strokeStyle = GOLD; g.lineWidth = 2; g.stroke();
    if (k > 0.9) {
      var th = 2.55 + Math.sin(clock * 0.42) * 0.95, dx = Math.cos(th), dy = Math.sin(th), top = pr(x, y, H + 46);
      function J(u, z) { return pr(x + dx * u, y + dy * u, H + z); }
      line(J(-62, 4), J(176, 4), GOLD_D, 3.2); line(J(-4, 16), J(170, 16), GOLD, 2.4);
      g.beginPath(); for (i = 0; i <= 16; i++) { var q = J(176 * i / 16, i % 2 ? 16 : 4); g[i ? "lineTo" : "moveTo"](q[0], q[1]); } g.strokeStyle = GOLD; g.lineWidth = 1.7; g.stroke();
      line(J(0, 0), top, GOLD_D, 4); line(top, J(150, 16), GOLD_D, 1.6); line(top, J(-58, 6), GOLD_D, 1.6);
      var w = J(-56, 2); g.fillStyle = GOLD; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.rect(w[0] - 9, w[1] - 3, 18, 20); g.fill(); g.stroke();
      var tr = J(112 + Math.sin(clock * 0.6) * 34, 2), len = 58 + Math.sin(clock * 0.9) * 26;
      line(tr, [tr[0], tr[1] + len], GOLD_D, 1.6); g.beginPath(); g.rect(tr[0] - 15, tr[1] + len, 30, 8); g.fillStyle = PINK_D; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
    }
    g.restore();
  }

  /* ---------- 체크판 ---------- */
  var CB = { x: 463, y: -262, z: 0, w: 232, d: 304 };
  function roundRect(a, b, w, h, r) { g.beginPath(); g.moveTo(a + r, b); g.arcTo(a + w, b, a + w, b + h, r); g.arcTo(a + w, b + h, a, b + h, r); g.arcTo(a, b + h, a, b, r); g.arcTo(a, b, a + w, b, r); g.closePath(); }
  function badge(x, y, k, tone) {   // 결과 표시: 기울이지 않고 똑바로
    g.save(); g.translate(x, y); g.scale(k * 1.12, k * 1.12);
    g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fillStyle = TONE[tone]; g.fill(); g.strokeStyle = "#FFF9EC"; g.lineWidth = 2.4; g.stroke();
    g.strokeStyle = g.fillStyle = "#FFF"; g.lineWidth = 3.6; g.lineCap = g.lineJoin = "round"; g.beginPath();
    if (tone === "ok") { g.moveTo(-6, 0.5); g.lineTo(-1.8, 5); g.lineTo(6.2, -4.6); g.stroke(); }
    else if (tone === "bad") { g.moveTo(-4.6, -4.6); g.lineTo(4.6, 4.6); g.moveTo(4.6, -4.6); g.lineTo(-4.6, 4.6); g.stroke(); }
    else { g.moveTo(0, -7); g.lineTo(0, 1.4); g.stroke(); g.beginPath(); g.arc(0, 6.8, 2.2, 0, 7); g.fill(); }
    g.restore();
  }
  function clipboard(s) {
    g.save(); g.globalAlpha = s.board; g.translate(0, (1 - s.board) * 30);
    onPlane(CB.x, CB.y, 0, function () { roundRect(-9, -9, CB.w + 18, CB.d + 18, 24); g.fillStyle = GOLD_D; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); });
    onPlane(CB.x, CB.y, 15, function () {
      roundRect(-9, -9, CB.w + 18, CB.d + 18, 24); g.fillStyle = GOLD_L; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2; g.stroke();
      roundRect(3, 3, CB.w - 6, CB.d - 6, 14); g.fillStyle = "#FFF9EC"; g.fill(); g.stroke();
      STOPS.forEach(function (o, i) {
        var y = 72 + i * 47, k = s.rows[i];
        g.strokeStyle = "#E3CFA2"; g.lineWidth = 2; g.beginPath(); g.moveTo(22, y + 23); g.lineTo(CB.w - 22, y + 23); g.stroke();
        g.beginPath(); g.arc(38, y, 14, 0, 7); g.fillStyle = "#F2E6CB"; g.fill();
        if (k <= 0) return;
        g.save(); g.beginPath(); g.rect(60, y - 22, (CB.w - 70) * out(k), 44); g.clip();
        g.fillStyle = "#3A2A10"; g.font = "700 26px " + FONT; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText(o.name, 62, y + 1); g.restore();
      });
      roundRect(56, -14, CB.w - 112, 42, 9); g.fillStyle = "#FFF"; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2.4; g.stroke();
      g.beginPath(); g.arc(CB.w / 2, -14, 24, Math.PI, 0); g.closePath(); g.fillStyle = "#FFF"; g.fill(); g.stroke(); g.beginPath(); g.arc(CB.w / 2, -18, 8, 0, 7); g.fillStyle = GOLD; g.fill();
    });
    STOPS.forEach(function (o, i) { var k = s.rows[i], p = pr(CB.x + 38, CB.y + 72 + i * 47, 15); if (k > 0.6) badge(p[0], p[1], back(seg(k, 0.6, 1)), o.tone); });
    g.restore();
  }
  // 살펴본 결과가 점이 되어 체크판으로 날아간다
  function flight(s) {
    if (s.fly <= 0 || s.fly >= 1) return;
    var a = s.lens, p = pr(CB.x + 38, CB.y + 72 + s.i * 47, 15), c = [(a[0] + p[0]) / 2 + 60, Math.min(a[1], p[1]) - 130];
    for (var j = 0; j < 7; j++) {
      var k = inOut(clamp(s.fly * 1.35 - j * 0.05, 0, 1)); if (k <= 0 || k >= 1) continue;
      var x = (1 - k) * (1 - k) * a[0] + 2 * k * (1 - k) * c[0] + k * k * p[0], y = (1 - k) * (1 - k) * a[1] + 2 * k * (1 - k) * c[1] + k * k * p[1];
      g.beginPath(); g.arc(x, y, (11 - j * 1.2) * Math.max(1, lensK * 0.9), 0, 7); g.globalAlpha = 1 - j * 0.12; g.fillStyle = TONE[STOPS[s.i].tone]; g.fill();
    }
    g.globalAlpha = 1;
  }

  /* ---------- 돋보기 ---------- */
  var lensK = 1, ZOOM = 1.62;
  function magnifier(s) {
    if (s.lensIn <= 0.02) return;
    var x = s.lens[0], y = s.lens[1], r = 112 * lensK, t = 20 * lensK, A = 2.42, ca = Math.cos(A), sa = Math.sin(A);
    g.save(); g.translate(x, y); g.scale(s.lensIn, s.lensIn); g.translate(-x, -y); g.lineCap = "round";
    // 손잡이
    function at(d) { return [x + ca * d, y + sa * d]; }
    var h0 = at(r + t + 34 * lensK), h1 = at(r + t + 172 * lensK);
    line(at(r + t * 0.4), h0, GOLD_D, 22 * lensK); line(at(r + t * 0.4), h0, "#FFF8E8", 15 * lensK);
    line(h0, h1, GOLD_D, 50 * lensK); line(h0, h1, GOLD, 45 * lensK);
    g.save(); g.globalAlpha = 0.9; g.translate(sa * 11 * lensK, -ca * 11 * lensK); line(at(r + t + 48 * lensK), at(r + t + 160 * lensK), "#FFF8E8", 5 * lensK); g.restore();
    // 테 두께
    g.beginPath(); g.arc(x - 12 * lensK, y + 7 * lensK, r + t, 0, 7); g.fillStyle = GOLD_D; g.fill();
    g.beginPath(); g.arc(x, y, r + t, 0, 7); g.fillStyle = GOLD; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2; g.stroke();
    g.beginPath(); g.arc(x, y, r + t * 0.42, 0, 7); g.fillStyle = "#FFFDF8"; g.fill(); g.stroke();
    // 렌즈 속 확대 화면
    g.beginPath(); g.arc(x, y, r, 0, 7); g.save(); g.clip();
    g.fillStyle = "#FBF2E0"; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.translate(x, y); g.scale(ZOOM, ZOOM); g.translate(-x, -y); scene(s); g.restore();
    g.beginPath(); g.arc(x, y, r, 0, 7); var q = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.2, x, y, r); q.addColorStop(0, "rgba(255,255,255,.10)"); q.addColorStop(0.75, "rgba(255,255,255,0)"); q.addColorStop(1, "rgba(120,80,20,.20)"); g.fillStyle = q; g.fill(); g.strokeStyle = GOLD_D; g.lineWidth = 2.4; g.stroke();
    g.globalAlpha = 0.75; g.beginPath(); g.arc(x, y, r * 0.86, 3.5, 4.35); g.strokeStyle = "#FFF"; g.lineWidth = 7 * lensK; g.stroke(); g.beginPath(); g.arc(x, y, r * 0.86, 4.5, 4.62); g.stroke();
    g.restore();
  }

  /* ---------- 시간 → 상태 ---------- */
  function focus(i) { return i < 0 || i >= STOPS.length ? [12 + 254 * lensK, 60 + 146 * lensK] : pr.apply(null, STOPS[i].at); }
  function state(t) {
    var s = { i: 0, hot: 0, hop: 0, fly: 0, chip: 0, rows: [], cars: seg(t, 1.2, 2), crane: out(seg(t, 0.5, 1.5)), board: out(seg(t, 0.9, 1.6)) };
    s.grow = function (o) { return back(seg(t, o.delay, o.delay + 0.8)); };
    var L = Math.max(0, t - INTRO), n = Math.floor(L / LOOP), u = L - n * LOOP, end = STOPS.length * STEP, i = Math.min(STOPS.length, Math.floor(u / STEP)), k, from, to;
    if (t < INTRO) { u = 0; i = 0; }
    if (i < STOPS.length) {
      var v = u - i * STEP; k = inOut(seg(v, 0, MOVE)); from = focus(i - 1); to = focus(i);
      s.i = i; s.hot = seg(v, MOVE * 0.8, MOVE * 1.1) * (1 - seg(v, STEP - 0.25, STEP)); s.hop = seg(v, MOVE, MOVE + 0.5); s.chip = seg(v, MOVE * 0.95, MOVE * 1.2) * (1 - seg(v, STEP - 0.2, STEP - 0.02)); s.fly = seg(v, MOVE + 0.75, MOVE + 1.75);
    } else { k = inOut(seg(u - end, 0, 1.2)); from = focus(STOPS.length - 1); to = focus(-1); s.i = STOPS.length - 1; }
    var lift = Math.sin(k * Math.PI) * 46;
    s.lens = [mix(from[0], to[0], k), mix(from[1], to[1], k) - lift];
    if (k >= 1 || t < INTRO) s.lens = [s.lens[0] + Math.cos(clock * 1.3) * 5, s.lens[1] + Math.sin(clock * 1.7) * 5];
    s.lensIn = back(seg(t, 0.8, 1.5));   // 건물처럼 제자리에서 커지며 나타난다(위에서 내려오면 그림 끝에서 잘린다)
    var clear = 1 - seg(u, LOOP - 0.7, LOOP - 0.15);
    for (var j = 0; j < STOPS.length; j++) s.rows[j] = t < INTRO ? 0 : seg(u, j * STEP + MOVE + 1.5, j * STEP + MOVE + 2.05) * clear;
    s.built = t < INTRO ? 0.3 : mix(0.3, 1, out(seg(u, 0.5, end + 0.4))) * (u > LOOP - 0.8 ? mix(1, 0.3, inOut(seg(u, LOOP - 0.8, LOOP))) : 1);
    return s;
  }

  /* ---------- 화면에 붙이기 ---------- */
  var FONT = getComputedStyle(document.body).fontFamily || "sans-serif";
  var cv = document.createElement("canvas"); cv.className = "district-canvas"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", host.querySelector(".district-still").alt);
  var chip = document.createElement("div"); chip.className = "district-chip"; chip.setAttribute("aria-hidden", "true");
  chip.innerHTML = "<b></b><span></span><em></em>";
  var btn = document.createElement("button"); btn.type = "button"; btn.className = "district-toggle";
  btn.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path class="i-pause" d="M5.5 3.5v9M10.5 3.5v9"/><path class="i-play" d="m5.5 3.5 7 4.5-7 4.5Z"/></svg>';
  var stage = host.querySelector(".district-stage"), ctx = cv.getContext("2d"), W = 0, H = 0, dpr = 1, shown = -1;
  stage.appendChild(cv); host.insertBefore(chip, stage.nextSibling); host.querySelector("figcaption").prepend(btn); host.classList.add("is-live");

  function size() {
    W = stage.clientWidth; H = Math.round(W * VH / VW); dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); lensK = W < 480 ? 1.3 : W < 620 ? 1.12 : 1; draw();
  }
  function draw() {
    if (!W) return;
    var s = state(clock), k = cv.width / VW; g = ctx;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(k, 0, 0, k, 0, 0); g.lineJoin = "round";
    scene(s); clipboard(s); flight(s); magnifier(s);
    var o = STOPS[s.i];
    if (shown !== s.i) { shown = s.i; chip.children[0].textContent = o.name; chip.children[1].textContent = o.check; chip.children[2].textContent = o.result; chip.children[2].className = "tag tag-" + (o.tone === "ok" ? "verified" : o.tone === "warn" ? "review" : "alert"); }
    chip.style.opacity = s.chip; chip.style.transform = "translateY(" + ((1 - s.chip) * 8).toFixed(1) + "px)";   // 자리는 CSS 가 정한다(그림을 가리지 않는 빈 곳)
  }

  var playing = document.documentElement.dataset.motion !== "off" && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches), seen = false, last = 0, raf = 0;
  if (!playing) clock = INTRO + STOPS.length * STEP + 1.6;   // 멈춘 채로 시작할 때는 다 확인한 모습
  function frame(now) { raf = 0; if (last) clock += Math.min(0.05, (now - last) / 1000); last = now; draw(); run(); }
  function run() { if (playing && seen && !document.hidden) { if (!raf) raf = requestAnimationFrame(frame); } else { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; } }
  function label() { btn.setAttribute("aria-label", playing ? "움직임 멈추기" : "움직임 재생"); btn.classList.toggle("is-paused", !playing); }
  btn.addEventListener("click", function () { playing = !playing; label(); run(); });
  document.addEventListener("visibilitychange", run);
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { seen = e[0].isIntersecting; run(); }, { threshold: 0.15 }).observe(host); else seen = true;
  if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener("resize", size);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  label(); size(); run();
  host.seek = function (t) { playing = false; label(); run(); clock = t; draw(); };   // 점검용: 특정 시각으로 옮긴다
};
