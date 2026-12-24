/* =====================================================================
   쌤태리 플랫폼 — 공통 동작
   아이콘 · 테마 · 머리 · 서랍 메뉴 · 나타나기/숫자 움직임 · 장바구니 · 알림 · 카드 그리기
   페이지별 동작은 <body data-page="..."> 를 보고 아래 PAGES 에서 실행한다.
   ===================================================================== */
(function () {
  "use strict";
  var D = window.ST_DATA || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var won = function (n) { return Number(n || 0).toLocaleString("ko-KR") + "원"; };
  var pct = function (p, l) { return l > p ? Math.round((1 - p / l) * 100) : 0; };
  var byId = function (arr, id) { for (var i = 0; i < (arr || []).length; i++) if (arr[i].id === id) return arr[i]; return null; };
  var qs = function (k) { return new URLSearchParams(location.search).get(k); };

  /* ---------- 아이콘 ---------- */
  function icons(root) {
    var I = window.ST_ICONS || {};
    $$(".ms:not(.is-svg)", root).forEach(function (el) {
      var n = el.textContent.trim(); if (!I[n]) return;
      el.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[n] + "</svg>";
      el.classList.add("is-svg");
    });
  }
  var ic = function (n) { return '<span class="ms" aria-hidden="true">' + n + "</span>"; };

  /* ---------- 테마 ---------- */
  function theme() {
    var btn = $("#theme-btn"); if (!btn) return;
    var cur = function () { var t = document.documentElement.getAttribute("data-theme"); return t === "light" ? "light" : "dark"; }; /* 기본은 블랙 · 골드 */
    var paint = function () { var d = cur() === "dark"; btn.innerHTML = ic(d ? "light_mode" : "dark_mode"); btn.setAttribute("aria-label", d ? "밝은 화면으로" : "어두운 화면으로"); icons(btn); };
    btn.addEventListener("click", function () { var n = cur() === "dark" ? "light" : "dark"; document.documentElement.setAttribute("data-theme", n); try { localStorage.setItem("st-theme", n); } catch (e) {} paint(); });
    paint();
  }

  /* ---------- 머리 · 서랍 · 읽은 만큼 막대 ---------- */
  function header() {
    var gh = $(".gh"), bar = $(".progress-top");
    var onScroll = function () {
      var y = window.scrollY; if (gh) gh.classList.toggle("scrolled", y > 8);
      if (bar) { var h = document.documentElement.scrollHeight - innerHeight; bar.style.width = (h > 0 ? (y / h) * 100 : 0) + "%"; }
    };
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    var dr = $("#drawer"); if (!dr) return;
    var open = function (o) { dr.classList.toggle("open", o); document.body.style.overflow = o ? "hidden" : ""; $("#burger").setAttribute("aria-expanded", o); if (o) $(".drawer-panel a, .drawer-panel button", dr).focus(); };
    $("#burger").addEventListener("click", function () { open(true); });
    $$("[data-close-drawer]", dr).forEach(function (b) { b.addEventListener("click", function () { open(false); }); });
    addEventListener("keydown", function (e) { if (e.key === "Escape") { open(false); closeModal(); } });
    /* 로그인 상태 표시(데모) */
    var u = store.get("st-user", null);
    $$("[data-login-label]").forEach(function (el) { if (u) { el.textContent = u.name + "님"; el.closest("a").href = "/my"; } });
  }

  /* ---------- 나타나기 · 숫자 · 단계 진행 ---------- */
  function motion(root) {
    var els = $$("[data-reveal]:not(.is-in)", root);
    if (reduce || !("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("is-in"); }); }
    else {
      var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
      els.forEach(function (e) { io.observe(e); });
    }
    $$("[data-stagger]", root).forEach(function (wrap) { $$(":scope > *", wrap).forEach(function (c, i) { c.setAttribute("data-reveal", c.getAttribute("data-reveal") || ""); c.style.setProperty("--d", i % 8); }); motionOnce(wrap); });
    countUp(root);
  }
  function motionOnce(wrap) {
    var kids = $$(":scope > [data-reveal]", wrap);
    if (reduce || !("IntersectionObserver" in window)) { kids.forEach(function (k) { k.classList.add("is-in"); }); return; }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { threshold: 0.1 });
    kids.forEach(function (k) { io.observe(k); });
  }
  function countUp(root) {
    var els = $$("[data-count]:not([data-counted])", root);
    var run = function (el) {
      el.setAttribute("data-counted", "1");
      var to = parseFloat(el.getAttribute("data-count")), dec = (el.getAttribute("data-count").split(".")[1] || "").length;
      /* 움직임 정리: 계기판 숫자는 0 부터 올리지 않고 바로 보여 준다(읽는 값은 꾸미지 않는다) */
      el.textContent = to.toLocaleString("ko-KR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    };
    els.forEach(run);
  }
  /* 큰 제목 글자 하나씩(단어 단위) 떠오르기 */
  function splitWords() {
    return; /* 움직임 정리: 제목 단어별 떠오르기 삭제(홈 첫 화면만 CSS 로 한 번 등장) */
    $$("[data-split]").forEach(function (h) {
      var i = 0;
      var walk = function (node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (n) {
          if (n.nodeType === 3) {
            var frag = document.createDocumentFragment();
            n.textContent.split(/(\s+)/).forEach(function (w) {
              if (!w) return; if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
              var s = document.createElement("span"); s.textContent = w; s.style.setProperty("--i", i++); frag.appendChild(s);
            });
            n.parentNode.replaceChild(frag, n);
          } else if (n.nodeType === 1 && n.classList.contains("grad-text")) {
            n.style.setProperty("--i", i++); // 그라데이션 글자는 통째로 — 안쪽을 쪼개면 background-clip 이 깨진다
          } else if (n.nodeType === 1 && n.tagName !== "BR") walk(n);
        });
      };
      walk(h); h.classList.add("split-word");
    });
  }
  /* 카드 위 마우스 빛 */
  function glow() {
    return; /* 움직임 정리: 마우스 따라 빛 삭제 */
    $$(".pillar").forEach(function (c) {
      c.addEventListener("pointermove", function (e) { var r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px"); });
    });
  }
  /* 단계 막대: 화면에 들어온 만큼 채움 */
  function stepsProgress() {
    $$(".steps").forEach(function (s) {
      var items = $$(".step", s);
      var upd = function () {
        var vis = 1; /* 움직임 정리: 스크롤에 따라 채우지 않고 처음부터 다 보여 줌 */
        s.style.setProperty("--prog", (vis * 100) + "%");
        items.forEach(function (it, i) { it.classList.toggle("on", vis >= (i + 0.5) / items.length || reduce); });
      };
      upd();
    });
  }
  /* 글자 치기 */
  function type(el, text, speed, done) {
    if (reduce) { el.textContent = text; if (done) done(); return; }
    el.textContent = ""; el.classList.add("typing"); var i = 0;
    (function tick() { el.textContent = text.slice(0, i); i += Math.max(1, Math.round(text.length / 260)); if (i <= text.length + 1) setTimeout(tick, speed || 14); else { el.classList.remove("typing"); if (done) done(); } })();
  }
  /* 검색창 안내 글자 바뀌기 */
  function rotatingPlaceholder(input, list) {
    if (!input || reduce) return; var k = 0, i = 0, del = false;
    (function tick() {
      if (document.activeElement === input || input.value) { setTimeout(tick, 800); return; }
      var w = list[k]; input.placeholder = w.slice(0, i);
      if (!del) { i++; if (i > w.length) { del = true; setTimeout(tick, 1600); return; } }
      else { i--; if (i < 0) { del = false; i = 0; k = (k + 1) % list.length; } }
      setTimeout(tick, del ? 30 : 70);
    })();
  }

  /* ---------- 알림 · 창 ---------- */
  var toastT;
  function toast(html) {
    var t = $("#toast"); if (!t) return; t.innerHTML = html; icons(t); t.classList.add("show");
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove("show"); }, 2800);
  }
  function openModal(html) { var m = $("#modal"); $(".modal-body", m).innerHTML = html; icons(m); m.classList.add("open"); document.body.style.overflow = "hidden"; $(".x", m).focus(); }
  function closeModal() { var m = $("#modal"); if (m && m.classList.contains("open")) { m.classList.remove("open"); document.body.style.overflow = ""; } }

  /* ---------- 장바구니 ---------- */
  var cart = {
    all: function () { return store.get("st-cart", []); },
    save: function (c) { store.set("st-cart", c); cart.paint(true); },
    count: function () { return cart.all().reduce(function (s, x) { return s + x.qty; }, 0); },
    add: function (item, fromEl) {
      var c = cart.all(), key = item.kind + ":" + item.id + ":" + (item.opt || "");
      var hit = c.filter(function (x) { return x.key === key; })[0];
      if (hit) hit.qty += item.qty || 1;
      else { item.key = key; item.qty = item.qty || 1; c.push(item); }
      cart.save(c); fly(fromEl);
      toast(ic("check_circle") + " 장바구니에 담았습니다 · <a href=\"/cart\">바로 보기</a>");
    },
    paint: function (bump) {
      var n = cart.count();
      $$(".cart-count").forEach(function (b) { b.textContent = n; b.setAttribute("data-n", n); if (bump) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); } });
    }
  };
  function fly(fromEl) {
    if (!fromEl || reduce) return;
    var to = $$(".cart-btn").filter(function (b) { return b.offsetParent; })[0] || $(".tabbar [href='/cart']"); if (!to) return;
    var a = fromEl.getBoundingClientRect(), b = to.getBoundingClientRect(), d = document.createElement("div");
    d.className = "fly"; d.style.left = (a.left + a.width / 2 - 22) + "px"; d.style.top = (a.top + a.height / 2 - 22) + "px"; document.body.appendChild(d);
    requestAnimationFrame(function () { d.style.transform = "translate(" + (b.left + b.width / 2 - a.left - a.width / 2) + "px," + (b.top + b.height / 2 - a.top - a.height / 2) + "px) scale(.3)"; d.style.opacity = ".2"; });
    setTimeout(function () { d.remove(); }, 750);
  }

  /* ---------- 카드 그리기 ---------- */
  var R = {
    product: function (p, i) {
      if (p.consult) return '<a class="pcard" href="/marketing/product?id=' + p.id + '" data-reveal style="--d:' + (i || 0) % 8 + '">' +
        '<div class="thumb"><img src="' + p.img + '" alt="" loading="lazy"></div>' +
        '<div class="body"><h3>' + esc(p.name) + '</h3><p class="sub">' + esc(p.sub) + "</p>" +
        '<div class="prices"><b>상담 요망</b></div>' +
        '<div class="fpline"><em class="fp ask">마케팅 대행</em><span class="text-muted">영상 · 카드뉴스 · 블로그</span></div></div></a>';
      var d = pct(p.price, p.list);
      return '<a class="pcard" href="/marketing/product?id=' + p.id + '" data-reveal style="--d:' + (i || 0) % 8 + '">' +
        '<div class="thumb"><img src="' + p.img + '" alt="" loading="lazy">' + (p.badge && p.free == null && p.badge !== "무료 · 유료" ? '<span class="badge point">' + esc(p.badge) + "</span>" : "") + (d ? '<span class="disc">' + d + "%</span>" : "") +
        '<button class="quick-add" type="button" data-add-product="' + p.id + '" aria-label="' + esc(p.name) + ' 장바구니 담기">' + ic("shopping_cart") + "</button></div>" +
        '<div class="body"><h3>' + esc(p.name) + '</h3><p class="sub">' + esc(p.sub) + "</p>" +
        '<div class="prices">' + (p.list > p.price ? "<s>" + won(p.list) + "</s>" : "") + "<b>" + won(p.price) + "</b>" + (p.unit ? "<em>" + p.unit + "</em>" : "") + "</div>" +
        '<div class="fpline">' + (p.free ? '<em class="fp">무료 제작 가능</em>' : '<em class="fp paid">유료 전용</em>') + '<span class="text-muted">작업 ' + esc(p.days) + "</span></div></div></a>";
    },
    tool: function (t, i) {
      return '<a class="tcard" href="/ai/tool?id=' + t.id + '" data-reveal style="--d:' + (i || 0) % 8 + '">' +
        '<div class="ti"><img src="' + t.img + '" alt="" loading="lazy">' + (t.badge ? '<span class="badge' + (t.plan === "member" && t.badge === "회원" ? " dark" : "") + '">' + esc(t.badge) + "</span>" : "") + "</div>" +
        "<h3>" + esc(t.name) + "</h3><p>" + esc(t.desc) + "</p>" +
        '<div class="tfoot"><span>' + (t.plan === "free" ? "무료 · 하루 " + t.uses + "회" : "회원 무료 · 하루 " + t.uses + "회") + "</span><b>사용하기 " + ic("arrow_forward") + "</b></div></a>";
    },
    listing: function (l, i) {
      var c = byId(D.categories, l.type) || {};
      return '<button type="button" class="lcard" data-listing="' + l.id + '" data-reveal style="--d:' + (i || 0) % 8 + '">' +
        '<div class="lth"><img src="' + c.img + '" alt="" loading="lazy"><span class="badge">' + esc(c.name) + " · " + esc(l.deal) + "</span>" + (l.new ? '<span class="badge point newb">NEW</span>' : "") + "</div>" +
        '<div class="lb2"><span class="lp">' + esc(l.price) + '</span><span class="lt">' + esc(l.title) + '</span><span class="lm">' + ic("location_on") + esc(l.region) + " · " + esc(l.area) + "</span>" +
        '<div class="ltags">' + l.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") + "</div></div></button>";
    },
    cat: function (c, i, href) {
      return '<a class="cat" href="' + (href || "/listing?type=") + c.id + '" data-reveal style="--d:' + (i || 0) + '"><img src="' + c.img + '" alt="" loading="lazy"><b>' + esc(c.name) + "</b><span>" + esc(c.desc) + "</span></a>";
    }
  };
  /* 홈페이지 제작 예시(샘플 디자인) 카드 — 홈 · 홈페이지 제작 상세 공용 */
  var caseSrc = function (c) { return D.IMG + "case-" + c.id + ".webp" + D.v("case-" + c.id); };
  R.caseCard = function (c) {
    return '<button class="case-card" type="button" data-case="' + c.id + '"><span class="case-shot"><img src="' + caseSrc(c) + '" alt="' + esc(c.name) + ' 샘플 홈페이지 첫 화면" loading="lazy" width="1024" height="772"></span>' +
      '<span class="case-body"><span class="case-cat">' + esc(c.cat) + '<em>샘플</em></span><b>' + esc(c.name) + "</b><span>" + esc(c.desc) + "</span></span></button>";
  };
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-case]"); if (!b || !D.cases) return;
    var c = byId(D.cases, b.getAttribute("data-case")); if (!c) return;
    openModal('<img class="case-big" src="' + caseSrc(c) + '" alt="' + esc(c.name) + ' 샘플 홈페이지 첫 화면"><h2 class="h-md" style="margin-top:14px">' + esc(c.name) + ' <span class="badge">샘플 디자인</span></h2><p class="text-sub body-sm" style="margin:6px 0 16px">' + esc(c.cat) + " · " + esc(c.desc) + '</p><div class="hero-cta"><a class="btn btn-primary" href="/marketing#quote">이 방향으로 상담받기</a><a class="btn" href="/marketing/product?id=homepage">홈페이지 제작 보기</a></div>');
  });
  function addProductFrom(btn, optId, qty) {
    var p = byId(D.products, btn.getAttribute("data-add-product")); if (!p) return;
    var o = optId ? byId(p.options, optId) : p.options[0];
    cart.add({ kind: "product", id: p.id, name: p.name, opt: o.id, optName: o.name, price: p.price + o.add, img: p.img, qty: qty || 1 }, btn);
  }
  function officeForm() {
    return '<h2 class="h-md">제휴 · 도입 문의</h2><p class="text-sub body-sm" style="margin:6px 0 18px">중개사무소 · 법인 제휴와 대량 제작은 규모에 맞춰 안내해 드립니다.</p>' + inquiryForm("office", [["office", "사무소 이름", "text", true], ["name", "담당자", "text", true], ["phone", "연락처", "tel", true], ["seats", "사용 인원", "number", false]]);
  }
  function inquiryForm(kind, fields) {
    return '<form class="form" data-inquiry="' + kind + '" novalidate>' + fields.map(function (f) {
      return '<div class="field"><label for="q-' + f[0] + '">' + f[1] + (f[3] ? '<span class="req">*</span>' : "") + '</label><input id="q-' + f[0] + '" name="' + f[0] + '" type="' + f[2] + '"' + (f[3] ? " required" : "") + "></div>";
    }).join("") + '<label class="check"><input type="checkbox" name="agree" required><span>개인정보 수집 · 이용에 동의합니다(상담 목적, 1년 보관). <a href="/privacy/" target="_blank" rel="noopener">처리방침 보기</a></span></label><button class="btn btn-primary lg" type="submit">신청하기</button></form>';
  }

  /* ---------- 신청서 보내기 (/api/inquiry, 없으면 기기에 저장 = 데모) ---------- */
  function bindInquiry(root) {
    $$("form[data-inquiry]:not([data-bound])", root).forEach(function (f) {
      f.setAttribute("data-bound", "1");
      f.addEventListener("submit", function (e) {
        e.preventDefault();
        if (!validate(f)) return;
        var data = { kind: f.getAttribute("data-inquiry") };
        new FormData(f).forEach(function (v, k) { if (typeof v === "string") data[k] = v; });
        var btn = $("[type=submit]", f), old = btn.textContent; btn.disabled = true; btn.textContent = "보내는 중…";
        var gone = $(".send-fail", f); if (gone) gone.remove();
        send(data).then(function (r) {
          var ok = r.ok, list = store.get("st-inquiries", []); list.unshift({ at: Date.now(), kind: data.kind, data: data, sent: ok }); store.set("st-inquiries", list.slice(0, 50));
          btn.disabled = false; btn.textContent = old;
          /* 전달되지 않았으면 "접수됨"이라고 하지 않는다: 적은 내용은 그대로 두고, 복사해서 보낼 길을 보여 준다 */
          if (!ok) { notSent(f, data, r.why); return; }
          if (f.closest(".modal")) closeModal();
          f.dispatchEvent(new CustomEvent("st:sent", { detail: { ok: true, data: data } }));
          toast(ic("check_circle") + " 접수되었습니다. 곧 연락드리겠습니다.");
          if (!f.hasAttribute("data-keep")) f.reset();
        });
      });
    });
  }
  function send(data) {
    if (!window.fetch) return Promise.resolve({ ok: false, why: "network" });
    return fetch("/api/inquiry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
      .then(function (r) { return { ok: r.ok, why: r.status === 429 ? "busy" : r.status === 422 ? "invalid" : r.status === 503 ? "closed" : "server" }; }).catch(function () { return { ok: false, why: "network" }; });
  }
  var KIND_NAME = { listing: "매물 등록", "listing-ask": "매물 문의", "marketing-quote": "제작 상담 · 견적", office: "제휴 · 도입 문의", "quiz-notify": "재개발 퀴즈 출시 알림", "tool-request": "AI 도구 요청", "campus-group": "캠퍼스 단체 교육", order: "제작 주문 요청" };
  /* 적은 내용을 사람이 읽는 글로: 칸 이름표를 그대로 쓴다 */
  function asText(f, data) {
    var lines = ["[쌤태리 " + (KIND_NAME[data.kind] || "신청") + "]"];
    Object.keys(data).forEach(function (k) {
      if (k === "kind" || k === "agree" || k === "website" || !String(data[k]).trim()) return;
      var el = f.elements[k], one = el && el.length && !el.tagName ? el[0] : el, lab = one && one.id ? $('label[for="' + one.id + '"]', f) : null;
      var name = lab ? lab.textContent.replace(/\*/g, "").trim() : (one && one.getAttribute && (one.getAttribute("data-dl") || one.getAttribute("aria-label"))) || k;
      lines.push(name + ": " + String(data[k]).trim());
    });
    return lines.join("\n");
  }
  function notSent(f, data, why) {
    var box = document.createElement("div"); box.className = "send-fail"; box.setAttribute("role", "alert");
    /* closed = 접수 창구(메일 · 메신저 연결)가 아직 열리지 않은 서버. 상담 신청서도 같은 창구를 쓰므로 그쪽으로 보내지 않는다 */
    var head = why === "busy" ? "잠시 뒤 다시 보내 주세요" : why === "invalid" ? "빠진 칸이 있어 접수하지 못했습니다" : why === "network" ? "인터넷 연결이 불안정해 보내지 못했습니다" : "아직 접수되지 않았습니다";
    var body = why === "busy" ? "짧은 시간에 여러 번 보내셨습니다. 1분 뒤 다시 눌러 주세요." : why === "invalid" ? "필수 칸과 연락처, 동의 표시를 확인하고 다시 보내 주세요."
      : why === "closed" ? '지금은 온라인 접수 창구가 열려 있지 않아 내용이 전달되지 않았습니다. 적으신 내용은 그대로 두었습니다. 아래 글을 복사해 두고, 창구가 열리면 다시 보내 주세요. 다른 연락 채널: <span class="tbd">확인 후 기재</span>'
      : "내용이 전달되지 않았습니다. 적으신 내용은 그대로 두었으니 잠시 뒤 다시 보내 주세요. 급하면 아래 글을 복사해 두세요.";
    box.innerHTML = "<b>" + ic("info") + " " + head + '</b><p>' + body + "</p>" + (why === "busy" || why === "invalid" ? "" : '<label class="visually-hidden" for="send-fail-text">정리한 신청 내용</label><textarea id="send-fail-text" readonly rows="5"></textarea><div class="send-fail-act"><button class="btn btn-sm" type="button" data-copy-fail>' + ic("content_copy") + ' 내용 복사</button>' + (why === "server" ? '<a class="btn btn-sm" href="/consulting/apply/">상담 신청서로 보내기</a>' : "") + '<span class="body-sm text-muted" aria-live="polite"></span></div>');
    f.appendChild(box); icons(box);
    var ta = $("textarea", box); if (ta) ta.value = asText(f, data);
    var cp = $("[data-copy-fail]", box);
    if (cp) cp.addEventListener("click", function () {
      var out = $("span[aria-live]", box), sel = function () { ta.focus(); ta.select(); out.textContent = "글을 선택했습니다. 복사해 주세요."; };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(function () { out.textContent = "복사했습니다."; }, sel); else sel();
    });
    box.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
  }
  function validate(f) {
    var ok = true;
    $$("[required]", f).forEach(function (el) {
      var fld = el.closest(".field") || el.closest(".check"), bad = el.type === "checkbox" ? !el.checked : !String(el.value).trim();
      if (el.type === "tel" && !bad) bad = !/^[0-9\-+ ]{9,}$/.test(el.value);
      if (fld) { fld.classList.toggle("err", bad); var m = $(".msg", fld); if (bad && !m && fld.classList.contains("field")) { m = document.createElement("p"); m.className = "msg"; fld.appendChild(m); } if (m) m.textContent = bad ? (el.type === "tel" ? "연락처를 확인해 주세요." : "꼭 넣어 주세요.") : ""; }
      if (bad && ok) { el.focus(); ok = false; }
    });
    if (!ok) toast(ic("info") + " 빠진 칸을 채워 주세요.");
    return ok;
  }

  /* ---------- 공통 클릭 ---------- */
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-add-product]"); if (a) { e.preventDefault(); addProductFrom(a); return; }
    var c = e.target.closest("[data-add-course]"); if (c) { e.preventDefault(); var co = byId(D.courses, c.getAttribute("data-add-course")); cart.add({ kind: "course", id: co.id, name: "[캠퍼스] " + co.name, opt: "", optName: co.hours, price: co.price, img: D.IMG + "campus-ai.webp?v=8bb19974", qty: 1 }, c); return; }
    var l = e.target.closest("[data-listing]"); if (l) { listingModal(l.getAttribute("data-listing")); return; }
    if (e.target.closest("[data-close-modal]")) closeModal();
    var o = e.target.closest("[data-open-office]"); if (o) { e.preventDefault(); openModal(officeForm()); bindInquiry($("#modal")); }
  });
  /* 내가 접수한 매물 보기 — 기록은 이 기기에만 있고, 진행 상태는 서버에서 받아 오지 않는다(받아 오는 척하지 않는다) */
  function listingModal(id) {
    var l = byId(store.get("st-my-listings", []), id); if (!l) return;
    var c = byId(D.categories, l.type) || {};
    openModal('<div style="display:grid;grid-template-columns:120px 1fr;gap:18px;align-items:center"><div style="background:var(--soft);border-radius:6px;padding:12px"><img src="' + c.img + '" alt=""></div><div><span class="badge">' + esc(c.name) + " · " + esc(l.deal) + '</span><h2 class="h-md" style="margin-top:8px">' + esc(l.title) + '</h2><p class="text-sub body-sm">' + esc(l.region) + " · " + esc(l.area) + "</p></div></div>" +
      '<dl class="kv" style="margin:20px 0"><div><dt>희망가</dt><dd>' + esc(l.price) + "</dd></div><div><dt>접수 번호</dt><dd>" + esc(l.id) + "</dd></div><div><dt>상태</dt><dd>" + l.tags.map(esc).join(" · ") + "</dd></div></dl>" +
      '<div class="memo body-sm" style="margin-bottom:18px">담당자가 내용을 확인한 뒤 남기신 연락처로 연락드립니다. 이 기록은 이 기기에만 남고, 진행 상황은 연락으로 안내합니다.</div>' +
      '<div class="hero-cta"><button class="btn btn-primary" type="button" data-close-modal>확인</button><a class="btn" href="/listing">매물 하나 더 내놓기</a></div>');
  }

  /* ===================================================================
     페이지별
     =================================================================== */
  var PAGES = {};

  PAGES.home = function () {
    $("#home-products").innerHTML = D.products.map(R.product).join("");
    $("#home-tools").innerHTML = D.tools.filter(function (t) { return t.plan === "free"; }).slice(0, 4).map(R.tool).join("");
    if ($("#home-cases") && D.cases) $("#home-cases").innerHTML = D.cases.slice(0, 4).map(R.caseCard).join("");
  };

  /* 만 원 → "11억 2,000만 원" */
  var man = function (n) { n = Math.round(Number(n) || 0); var e = Math.floor(n / 10000), r = n % 10000; return (e ? e + "억" + (r ? " " : "") : "") + (r ? r.toLocaleString("ko-KR") + "만" : "") + " 원"; };
  var PY = D.PYEONG || 3.3058;
  /* "11억 2,000" · "6억" · "3,000" → 만 원 */
  /* 받침 따라 조사 붙이기: josa("초품아", "을", "를") → "초품아를" */
function josa(w, a, b) { var c = String(w).trim().slice(-1).charCodeAt(0); if (c < 0xac00 || c > 0xd7a3) return w + a + "(" + b + ")"; return w + ((c - 0xac00) % 28 ? a : b); }
function parseMoney(s) {
    s = String(s || "").replace(/\s/g, ""); if (!s) return null;
    var m = s.match(/^(\d+(?:\.\d+)?)억(\d[\d,]*)?/); if (m) return Math.round(parseFloat(m[1]) * 10000) + (m[2] ? parseInt(m[2].replace(/,/g, ""), 10) : 0);
    m = s.match(/^\d[\d,]*/); return m ? parseInt(m[0].replace(/,/g, ""), 10) : null;
  }
  /* 매물 광고 글 → 값 (사장님 '매물 정리 프롬프트' 규칙: 글에 있는 것만, 없으면 비움) */
  function parseListing(t) {
    var o = {}, m; t = String(t || "").replace(/ /g, " ");
    if ((m = t.match(/(매매|전세|월세|분양권|입주권|임대)\s*((?:\d+(?:\.\d+)?\s*억\s*(?:\d[\d,]*)?)|\d[\d,]*)(?:\s*\/\s*(\d[\d,]*))?/))) {
      o.deal = m[1] === "입주권" || m[1] === "분양권" ? "분양권 · 입주권" : m[1]; o.price = parseMoney(m[2]); if (m[3]) { o.rent = parseInt(m[3].replace(/,/g, ""), 10); if (o.deal === "전세") o.deal = "월세"; }
    }
    if ((m = t.match(/(\d+(?:\.\d+)?)\s*[A-Za-z]?\s*\/\s*(\d+(?:\.\d+)?)\s*(?:m²|㎡|m2|제곱미터)/i))) { o.supply = parseFloat(m[1]); o.excl = parseFloat(m[2]); }
    else if ((m = t.match(/(\d+(?:\.\d+)?)\s*(?:m²|㎡|m2|제곱미터)/i))) o.area = parseFloat(m[1]);
    else if ((m = t.match(/(\d+(?:\.\d+)?)\s*평(?![가-힣])/))) o.area = Math.round(parseFloat(m[1]) * PY * 100) / 100;
    if ((m = t.match(/(\d+|저|중|고)\s*\/\s*(\d+)\s*층/))) { o.floor = /\d/.test(m[1]) ? m[1] : m[1] + "층"; o.floors = m[2]; }
    else if ((m = t.match(/(\d+)\s*층/))) o.floor = m[1];
    if ((m = t.match(/(남동|남서|북동|북서|남|북|동|서)향/))) o.dir = m[1] + "향";
    if ((m = t.match(/(\d{1,4})\s*동(?![가-힣])/))) o.dong = m[1];
    if ((m = t.match(/(\d{2,5})\s*호(?![가-힣])/))) o.ho = m[1];
    if ((m = t.match(/(?:^|\s)(대|전|답|과수원|임야|잡종지|공장용지|창고용지)(?=\s|,|$)/))) o.jimok = m[1];
    var head = t.split(/\s(?=\d{1,4}\s*동(?![가-힣])|매매|전세|월세|분양권|입주권|임대|\d)/)[0].trim();
    if (head && head.length <= 30 && /[가-힣A-Za-z]/.test(head)) o.title = head;
    return o;
  }

  PAGES.listing = function () {
    var form = $("#listing-form"), box = $("#type-fields"), cat = null, F = null;
    var pre = qs("type");
    $("#type-choices").innerHTML = D.categories.map(function (c) { return '<label class="choice"><input type="radio" name="type" value="' + c.id + '" required' + (pre === c.id ? " checked" : "") + '><span><img src="' + c.img + '" alt="">' + c.name + "</span></label>"; }).join("");

    /* ---- 입력칸 그리기 ---- */
    var A = function (f) { return ' data-dl="' + esc(f.label) + '"'; };
    var unitIn = function (name, unit, attrs) { return '<div class="unit-in"><input name="' + name + '" type="number" inputmode="decimal" step="any"' + (attrs || "") + "><i>" + esc(unit) + "</i></div>"; };
    var fieldWrap = function (f, inner, wide, forId) {
      var lab = forId ? '<label for="' + forId + '">' : '<span class="lb">';
      return '<div class="field' + (wide ? " wide" : "") + '"' + (f.when ? ' data-when="' + esc(JSON.stringify(f.when)) + '" hidden' : "") + ">" + (f.label ? lab + esc(f.label) + (f.req ? '<span class="req">*</span>' : "") + (f.sub ? ' <small class="text-muted">' + esc(f.sub) + "</small>" : "") + (forId ? "</label>" : "</span>") : "") + inner + (f.help ? '<p class="hint">' + esc(f.help) + "</p>" : "") + "</div>";
    };
    var fld = function (f) {
      var n = "d_" + f.id, R0 = f.req ? " required" : "", id = "lf-" + f.id;
      switch (f.k) {
        case "text": return fieldWrap(f, '<input id="' + id + '" name="' + n + '"' + A(f) + R0 + ' placeholder="' + esc(f.ph || "") + '">', f.id === "biz", id);
        case "num": return fieldWrap(f, unitIn(n, f.unit, ' id="' + id + '"' + A(f) + R0 + ' placeholder="' + esc(f.ph || "") + '"'), false, id);
        case "num2": return fieldWrap(f, '<div class="pair">' + '<span class="pl">' + f.a[0] + "</span>" + unitIn(n + "_a", f.a[1], ' data-dl="' + esc(f.label + " " + f.a[0]) + '" aria-label="' + esc(f.a[0]) + '"') + '<span class="pl">' + f.b[0] + "</span>" + unitIn(n + "_b", f.b[1], ' data-dl="' + esc(f.label + " " + f.b[0]) + '" aria-label="' + esc(f.b[0]) + '"') + "</div>");
        case "area": return fieldWrap(f, '<div class="pair area"><div class="unit-in"><input id="' + id + '" name="' + n + '" type="number" inputmode="decimal" step="any" placeholder="㎡"' + A(f) + R0 + (f.main ? " data-main" : "") + ' data-area="m"><i>㎡</i></div><span class="eq" aria-hidden="true">=</span><div class="unit-in"><input name="' + n + '_py" type="number" inputmode="decimal" step="any" placeholder="평" aria-label="' + esc(f.label) + ' 평" data-area="p"><i>평</i></div></div><p class="hint">두 값은 자동 환산됩니다 (1평 ≈ 3.3058㎡)</p>', false, id);
        case "floor": return fieldWrap({ label: "해당층 / 전체층", help: "숫자를 모르면 저 · 중 · 고 로 적어도 됩니다" }, '<div class="pair"><input id="lf-floor" name="d_floor" data-dl="해당층" placeholder="예: 9 또는 고" aria-label="해당층"><span class="eq" aria-hidden="true">/</span>' + unitIn("d_floors", "층", ' data-dl="전체층" placeholder="25" aria-label="전체층"') + "</div>", false, "lf-floor");
        case "sel": return fieldWrap(f, '<select id="' + id + '" name="' + n + '"' + A(f) + R0 + ">" + f.opts.map(function (o) { return '<option value="' + (o === "선택 안 함" ? "" : esc(o)) + '">' + (o || "골라 주세요") + "</option>"; }).join("") + "</select>", false, id);
        case "seg": return fieldWrap(f, '<div class="seg sm">' + f.opts.map(function (o) { return '<label><input type="radio" name="' + n + '" value="' + esc(o) + '"' + A(f) + "><span>" + esc(o) + "</span></label>"; }).join("") + "</div>", f.opts.length > 3);
        case "chips": return fieldWrap(f, '<div class="seg sm">' + f.opts.map(function (o) { return '<label><input type="checkbox" name="' + n + '" value="' + esc(o) + '"' + A(f) + "><span>" + esc(o) + "</span></label>"; }).join("") + "</div>", true);
        case "memo": return fieldWrap(f, '<textarea id="' + id + '" name="' + n + '" rows="3"' + A(f) + ' placeholder="' + esc(f.ph || "") + '"></textarea>', true, id);
        case "note": return '<div class="field wide" data-when="' + esc(JSON.stringify(f.when)) + '" hidden><div class="memo body-sm">' + esc(f.text) + "</div></div>";
        case "yield": return '<div class="field wide"><div class="yield" id="yield-out" aria-live="polite"><span>예상 임대 수익률</span><b>—</b><small>(월 임대료 × 12) ÷ (매매가 − 보증금) · 매매가와 임대 현황을 넣으면 계산됩니다</small></div></div>';
      }
      return "";
    };
    var LK = {
      parcel: ["location_on", "주소 · 필지", "필지 조회", "주소를 좌표와 지번으로 바꾸고 지목 · 용도지역 · 공시지가를 확인합니다.", "주소를 입력하거나 검색해 주세요. 도로명주소만 있어도 지번을 찾아냅니다."],
      bldg: ["apartment", "건축물대장", "대장 조회", "면적 · 용도 · 층수 · 사용승인일을 국토교통부 대장에서 그대로 가져옵니다.", "주소를 먼저 검색해 주세요. 검색 결과의 법정동코드로 대장을 찾습니다."]
    };
    var priceBox = function (deal) {
      if (F.noPrice) return "";
      var h = [], P = function (name, label, req, dl) { return '<div class="field"><label for="lf-' + name + '">' + label + (req ? '<span class="req">*</span>' : "") + "</label>" + unitIn(name, "만 원", ' id="lf-' + name + '" data-dl="' + (dl || label) + '"' + (req ? " required" : "")) + '<p class="hint" data-man-for="' + name + '"></p></div>'; };
      if (deal === "전세") h.push(P("price", "전세 보증금", true));
      else if (deal === "월세" || deal === "임대") { h.push(P("price", "보증금", true)); h.push(P("rent", "월세", true)); }
      else { h.push(P("price", deal === "분양권 · 입주권" ? "총 매매가" : "매매가", true)); if (cat.id === "redev" || deal === "분양권 · 입주권") h.push(P("d_prem", "프리미엄")); if (cat.id !== "land" && cat.id !== "redev") h.push(P("d_loan", "융자금")); }
      if (F.key && deal !== "매매") h.push(P("d_keymoney", "권리금"));
      return h.join("");
    };
    var render = function (id) {
      cat = byId(D.categories, id); F = D.forms[id]; if (!cat || !F) return;
      $("#lf-title").textContent = cat.name + " 정보";
      var nm = F.name, nreq = nm.req !== false;
      var h = '<fieldset class="fs"><legend>위치</legend><div class="fgrid">' +
        '<div class="field"><label for="lf-title-in">' + esc(nm.label) + (nreq ? '<span class="req">*</span>' : "") + '</label><input id="lf-title-in" name="d_title" data-dl="' + esc(nm.label) + '"' + (nreq ? " required" : "") + ' placeholder="' + esc(nm.ph) + '"></div>' +
        '<div class="field wide"><label for="region">주소<span class="req">*</span></label><div class="addr"><input id="region" name="region" required placeholder="도로명 또는 지번으로 검색" autocomplete="street-address"><button class="btn" type="button" id="addr-btn"><span class="ms" aria-hidden="true">search</span>검색</button></div>' +
        (F.dongho ? '<p class="hint">동 / 호를 입력해야 등기소 단일 물건 확인과 실거래가 조회가 정확합니다. 빌라 등 동이 없으면 동은 비워 두세요.</p>' : "") + '<input type="hidden" name="d_jibun" data-dl="지번 주소"><input type="hidden" name="d_bcode" data-dl="법정동코드"></div>' +
        (F.dongho ? '<div class="field"><span class="lb">동 / 호</span><div class="pair"><input name="d_dong" data-dl="동" placeholder="동" aria-label="동"><input name="d_ho" data-dl="호" placeholder="호" aria-label="호"></div></div>' : "") +
        "</div>" + '<div class="lookups">' + F.lookup.map(function (k) { var L = LK[k]; return '<div class="lookup" data-lookup="' + k + '"><div class="lk-h"><span class="ms" aria-hidden="true">' + L[0] + "</span><b>" + L[1] + '</b><button class="btn btn-sm" type="button" data-lk="' + k + '"><span class="ms" aria-hidden="true">search</span>' + L[2] + '</button></div><p>' + L[3] + '</p><p class="lk-st"><span data-lk-st>' + L[4] + '</span> <button class="linkbtn" type="button" data-lk-demo="' + k + '">예시 응답 보기</button></p></div>'; }).join("") + "</div></fieldset>";
      F.sections.forEach(function (s) { h += '<fieldset class="fs"><legend>' + esc(s.h) + '</legend><div class="fgrid">' + s.f.map(fld).join("") + "</div></fieldset>"; });
      h += '<fieldset class="fs"><legend>' + (F.noPrice ? "의뢰 내용" : "거래 조건") + '</legend><div class="field"><span class="lb">' + (F.noPrice ? "무엇을 도와드릴까요" : "계약 방식") + '<span class="req">*</span></span><div class="seg">' + F.deals.map(function (d, i) { return '<label><input type="radio" name="deal" value="' + esc(d) + '"' + (i === 0 ? " checked" : "") + "><span>" + esc(d) + "</span></label>"; }).join("") + '</div></div><div class="fgrid" id="price-fields">' + priceBox(F.deals[0]) + "</div>" +
        (F.noPrice ? "" : '<div class="fgrid"><div class="field"><label for="movein">입주 가능일</label><select id="movein" name="movein"><option>즉시</option><option>1개월 안</option><option>3개월 안</option><option>협의</option></select></div><div class="field"><label for="lf-fee2">특이 사항</label><input id="lf-fee2" name="d_etc" data-dl="특이 사항" placeholder="예: 세입자 있음 · 2027년 3월 만기"></div></div>') + "</fieldset>";
      box.innerHTML = h; icons(box);
      /* 특징 고르기 */
      var kw = D.keywords.common.concat(D.keywords[cat.group] || []);
      $("#kw-chips").innerHTML = kw.map(function (k) { return '<button type="button" class="fchip" aria-pressed="false">' + esc(k) + "</button>"; }).join("");
      paintSum();
    };

    /* ---- 계산 · 연결 ---- */
    var val = function (n) { var el = form.elements[n]; if (!el) return ""; if (el.length && !el.tagName) { var c = $$('[name="' + n + '"]:checked', form).map(function (x) { return x.value; }); return c.join(", "); } return el.type === "checkbox" ? (el.checked ? el.value : "") : String(el.value || "").trim(); };
    var setVal = function (n, v, force) { var el = form.elements[n]; if (!el || v == null || v === "") return false;
      if (el.length && !el.tagName) { var r = $$('[name="' + n + '"]', form).filter(function (x) { return x.value === String(v); })[0]; if (!r) return false; r.checked = true; r.dispatchEvent(new Event("change", { bubbles: true })); return true; }
      if (!force && String(el.value).trim()) return false;
      if (el.tagName === "SELECT" && !$$("option", el).some(function (o) { return o.value === String(v); })) return false;
      el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); return true; };
    form.addEventListener("input", function (e) {
      var t = e.target, a = t.getAttribute("data-area");
      if (a) { var base = t.name.replace(/_py$/, ""), other = a === "m" ? form.elements[base + "_py"] : form.elements[base], v = parseFloat(t.value);
        if (other) other.value = isNaN(v) ? "" : (a === "m" ? Math.round(v / PY * 100) / 100 : Math.round(v * PY * 100) / 100); }
      $$("[data-man-for]", form).forEach(function (p) { var v = val(p.getAttribute("data-man-for")); p.textContent = v ? "= " + man(v) : ""; });
      if ($("#yield-out")) { var pr = +val("price"), dep = +val("d_rdep"), mon = +val("d_rmon"), y = $("#yield-out b");
        y.textContent = pr && mon && pr > dep ? (Math.round(mon * 12 / (pr - dep) * 1000) / 10) + "%" : "—"; }
      paintSum();
    });
    form.addEventListener("change", function (e) {
      var t = e.target;
      if (t.name === "type") { render(t.value); history.replaceState(null, "", "?type=" + t.value); go(1); return; }
      if (t.name === "deal" && F) { var keep = { price: val("price"), rent: val("rent") }; $("#price-fields").innerHTML = priceBox(t.value); setVal("price", keep.price); setVal("rent", keep.rent); }
      $$("[data-when]", form).forEach(function (w) { var c = JSON.parse(w.getAttribute("data-when")), k = Object.keys(c)[0]; w.hidden = c[k].indexOf(val("d_" + k)) < 0; });
      form.dispatchEvent(new Event("input"));
    });

    /* ---- 주소 검색 (카카오 우편번호 서비스 — 키 없이 쓰는 공개 스크립트) ---- */
    var pcLoad = null;
    var loadPostcode = function () { if (window.daum && window.daum.Postcode) return Promise.resolve(); if (pcLoad) return pcLoad;
      pcLoad = new Promise(function (ok, no) { var s = document.createElement("script"); s.src = "https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js"; s.onload = ok; s.onerror = function () { pcLoad = null; no(); }; document.head.appendChild(s); }); return pcLoad; };
    var lkState = function (msg) { $$("[data-lk-st]", form).forEach(function (s) { s.textContent = msg; }); };
    box.addEventListener("click", function (e) {
      if (e.target.closest("#addr-btn")) {
        loadPostcode().then(function () {
          openModal('<h2 class="h-md">주소 검색</h2><p class="text-sub body-sm" style="margin:4px 0 12px">도로명 · 지번 · 건물명으로 찾을 수 있습니다.</p><div id="postcode-box" style="height:min(460px,62vh);border:var(--bd) solid var(--line);border-radius:6px;overflow:hidden"></div>');
          new window.daum.Postcode({ width: "100%", height: "100%", oncomplete: function (d) {
            setVal("region", d.roadAddress || d.jibunAddress || d.address, true); setVal("d_jibun", d.jibunAddress || d.autoJibunAddress, true); setVal("d_bcode", d.bcode, true);
            if (d.buildingName) setVal("d_title", d.buildingName);
            lkState("주소를 찾았습니다. 조회 버튼을 눌러 보세요."); closeModal(); toast(ic("check_circle") + " 주소를 넣었습니다.");
          } }).embed($("#postcode-box"));
        }).catch(function () { toast(ic("info") + " 주소 검색을 불러오지 못했습니다. 직접 입력해 주세요."); $("#region").focus(); });
        return;
      }
      var lk = e.target.closest("[data-lk]"), demo = e.target.closest("[data-lk-demo]");
      if (lk && !val("region")) { toast(ic("info") + " 주소를 먼저 넣어 주세요."); $("#region").focus(); return; }
      if (lk || demo) lookupDemo((lk || demo).getAttribute(lk ? "data-lk" : "data-lk-demo"), !!lk);
    });
    /* 필지 · 대장 조회 — 실제 조회(브이월드 · 건축HUB API)는 서버 키를 넣은 뒤 연결한다. 지금은 예시 응답 */
    var DEMO = {
      parcel: { rows: [["지번", "서울특별시 성북구 장위동 000-0"], ["지목", "대"], ["용도지역", "제2종일반주거"], ["면적", "165.3㎡ (50.0평)"], ["개별공시지가", "㎡당 6,200,000원 (2026년 1월 1일)"]], fill: { d_jimok: "대", d_zone: "제2종일반주거", d_land: 165.3 } },
      bldg: { rows: [["주용도", "공동주택 · 제2종 근린생활시설 (예)"], ["연면적", "412.5㎡"], ["규모", "지상 5층 · 지하 1층"], ["사용승인일", "2015-03-28"], ["주차", "자주식 6대"]], fill: { d_used: 2015, d_levels_a: 5, d_levels_b: 1, d_floors: 5, d_gfa: 412.5 } }
    };
    var lookupDemo = function (k, asked) {
      var d = DEMO[k], L = LK[k];
      openModal('<h2 class="h-md">' + L[1] + " " + (asked ? "조회 결과" : "예시 응답") + '</h2><div class="memo body-sm" style="margin:10px 0 14px">' + (asked ? "실제 조회는 브이월드 · 국토교통부 건축HUB API 키를 넣은 뒤 동작합니다. 지금 보이는 값은 <b>예시</b>입니다." : "조회하면 이런 값이 돌아옵니다. 값은 예시입니다.") + '</div><dl class="kv">' + d.rows.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("") + '</dl><div class="hero-cta" style="margin-top:16px"><button class="btn btn-primary" type="button" id="lk-fill">예시 값으로 빈칸 채우기</button><button class="btn" type="button" data-close-modal>닫기</button></div>');
      $("#lk-fill").addEventListener("click", function () { var n = 0; Object.keys(d.fill).forEach(function (f) { if (setVal(f, d.fill[f])) n++; }); closeModal(); toast(ic("check_circle") + " " + n + "칸을 채웠습니다 (예시 값)."); form.dispatchEvent(new Event("change")); });
    };

    /* ---- 광고 글 붙여 넣기 ---- */
    $("#paste-go").addEventListener("click", function () {
      var o = parseListing($("#paste-text").value), got = [], kept = [], miss = [];
      /* 글에서 찾았는지(found)와 칸에 넣었는지(set)를 나눠 센다: 이미 채운 칸은 덮어쓰지 않는다 */
      var put = function (label, found, set) { (found ? (set ? got : kept) : miss).push(label); };
      var has = function (n) { return !!form.elements[n]; };
      if (o.deal && F && F.deals.indexOf(o.deal) > -1) setVal("deal", o.deal);
      put("이름", !!o.title, o.title && setVal("d_title", o.title));
      put("가격", o.price != null, o.price != null && setVal("price", o.price)); if (o.rent) setVal("rent", o.rent);
      if (o.supply && has("d_supply")) put("공급면적", true, setVal("d_supply", o.supply));
      var mainEl = $("[data-main]", form), mainV = o.excl || o.area;
      if (mainEl && mainEl.name !== "d_supply") put("면적", !!mainV, !!mainV && setVal(mainEl.name, mainV));
      if (has("d_floor")) { put("층", o.floor != null, o.floor != null && setVal("d_floor", o.floor)); if (o.floors) setVal("d_floors", o.floors); }
      if (has("d_dir")) put("방향", !!o.dir, !!o.dir && setVal("d_dir", o.dir));
      if (has("d_dong")) { if (o.dong) setVal("d_dong", o.dong); if (o.ho) setVal("d_ho", o.ho); }
      if (has("d_jimok")) put("지목", !!o.jimok, !!o.jimok && setVal("d_jimok", o.jimok));
      form.dispatchEvent(new Event("change"));
      var msg = [];
      if (got.length) msg.push("<b>" + got.length + "칸</b> 채움 · " + esc(got.join(", ")));
      if (kept.length) msg.push("이미 넣은 칸은 그대로 둠: " + esc(kept.join(", ")));
      if (miss.length) msg.push("글에 없음: " + esc(miss.join(", ")));
      $("#paste-msg").innerHTML = got.length || kept.length ? msg.join(" · ") : "찾은 정보가 없습니다. 칸에 직접 넣어 주세요.";
    });

    /* ---- 오른쪽 요약 ---- */
    var collect = function () {
      var rows = [], seen = {};
      $$("[data-dl]", box).forEach(function (el) { var n = el.name; if (!n || seen[n]) return; seen[n] = 1; var v = val(n); if (!v) return;
        if (el.getAttribute("data-area") === "m") v += "㎡ (" + (Math.round(v / PY * 100) / 100) + "평)";
        else if (/^(price|rent|d_prem|d_loan|d_keymoney|d_rdep|d_rmon|d_appr|d_min)$/.test(n)) v = man(v);
        else { var u = el.closest(".unit-in"); if (u) v += $("i", u).textContent.replace(/\s*\/\s*월/, "/월"); }
        rows.push([el.getAttribute("data-dl"), v]); });
      return rows;
    };
    function paintSum() {
      var rows = [["유형", cat ? cat.name : "고르기 전"]];
      if (cat) { if (val("region")) rows.push(["주소", val("region")]); var d = val("deal"); if (d) rows.push([F && F.noPrice ? "의뢰" : "거래", d]);
        collect().slice(0, 9).forEach(function (r) { if (r[0] !== "지번 주소" && r[0] !== "법정동코드") rows.push(r); }); }
      $("#lf-sum-list").innerHTML = rows.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("");
    }

    /* ---- 단계 이동 ---- */
    var cur = 0, steps = $$(".wstep"), bars = $$(".stepper li");
    var go = function (n) {
      if (n > cur) { var need = $$("[required]", steps[cur]).filter(function (el) { return !el.closest("[hidden]"); });
        var miss = need.filter(function (el) { return el.type === "radio" ? !$("[name=" + el.name + "]:checked", steps[cur]) : !String(el.value).trim(); });
        if (miss.length) { validate(steps[cur]); if (miss[0].type === "radio") toast(ic("info") + " 매물 유형을 골라 주세요."); return; } }
      cur = Math.max(0, Math.min(steps.length - 1, n));
      steps.forEach(function (s, i) { s.classList.toggle("on", i === cur); }); bars.forEach(function (b, i) { b.classList.toggle("done", i < cur); b.classList.toggle("on", i === cur); });
      $("#w-prev").hidden = cur === 0; $("#w-next").hidden = cur === steps.length - 1 || cur === 0; $("#w-submit").hidden = cur !== steps.length - 1;
      var top = form.closest(".box").getBoundingClientRect().top + scrollY - 90; if (scrollY > top) scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    };
    $("#w-next").addEventListener("click", function () { go(cur + 1); }); $("#w-prev").addEventListener("click", function () { go(cur - 1); });
    $("#lf-change").addEventListener("click", function () { go(0); });
    $("#type-choices").addEventListener("click", function (e) { var i = e.target.closest("input"); if (i && cat && i.value === cat.id) setTimeout(function () { go(1); }, 0); });
    if (pre && byId(D.categories, pre)) { render(pre); go(1); } else go(0);

    /* ---- 사진 · 특징 ---- */
    var drop = $("#photo-drop"), inp = $("#photos");
    inp.addEventListener("change", function () {
      var bx = $("#photo-thumbs"); bx.innerHTML = "";
      Array.prototype.slice.call(inp.files, 0, 10).forEach(function (f) { if (!/^image\//.test(f.type)) return; var im = document.createElement("img"); im.alt = ""; im.src = URL.createObjectURL(f); bx.appendChild(im); });
    });
    ["dragenter", "dragover"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.add("over"); }); });
    ["dragleave", "drop"].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove("over"); }); });
    $("#kw-chips").addEventListener("click", function (e) {
      var b = e.target.closest(".fchip"); if (!b) return; var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on);
      var list = $("#feature").value.split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean), k = b.textContent;
      list = on ? (list.indexOf(k) < 0 ? list.concat(k) : list) : list.filter(function (x) { return x !== k; }); $("#feature").value = list.join(", ");
    });

    /* ---- AI 설명 (사장님 블로그 프롬프트 구조 — 넣은 정보만 쓴다) ---- */
    $("#ai-desc").addEventListener("click", function () {
      if (!cat) { toast(ic("info") + " 매물 유형부터 골라 주세요."); return; }
      var feats = val("feature").split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
      var region = (val("region").match(/([가-힣]+[동읍면리가])(?=\s|\d|$)/) || [])[1] || (val("region").split(" ").slice(1, 3).join(" ")) || "";
      var areaEl = $("[data-main]", form), area = areaEl && areaEl.value ? areaEl.value + "㎡(" + Math.round(areaEl.value / PY) + "평)" : "";
      var who = { home: "실거주를 찾는 신혼부부 · 가족", biz: "안정적인 임대 수익을 찾는 투자자", land: "개발 · 투자 부지를 찾는 분" }[cat.group];
      if (cat.id === "redev") who = "입주권을 노리는 투자자"; if (cat.id === "auction") who = "시세보다 싸게 사고 싶은 분";
      var title = [region, val("d_title") || cat.name, area, feats.slice(0, 2).join(" "), val("deal")].filter(Boolean).join(" ") + " | " + who + " 추천";
      var sumRows = collect().filter(function (r) { return !/지번|법정동코드|특이 사항/.test(r[0]); }).slice(0, 8);
      var buckets = [["위치", /역세권|대로변|코너|핵심 상권|도로/], ["교통", /교통|역 ?\d|버스|IC/], ["학군", /학세권|초품아|학군|학교/], ["생활 편의", /인프라|편의|마트|상권|커뮤니티|주차/], ["전망", /전망|뷰|남향|채광|층고/]];
      var used = {}, adv = [];
      buckets.forEach(function (b) { var hit = feats.filter(function (f) { return b[1].test(f); }); hit.forEach(function (f) { used[f] = 1; }); if (hit.length) adv.push("▶ " + b[0] + " — " + hit.join(", ")); });
      var etc = feats.filter(function (f) { return !used[f]; }); if (etc.length) adv.push("▶ 기타 — " + etc.join(", "));
      var txt = title + "\n\n" + (feats.length ? josa(feats.slice(0, 3).join(" · "), "을", "를") + " 갖춘 " + cat.name + "입니다." : cat.name + " 매물을 소개합니다.") + "\n끝까지 보시면 더 많은 사진과 정보가 있습니다.\n\n" +
        "■ 매물 정보 요약\n" + (val("region") ? "· 위치: " + val("region") + "\n" : "") + sumRows.map(function (r) { return "· " + r[0] + ": " + r[1]; }).join("\n") + (val("movein") ? "\n· 입주 가능일: " + val("movein") : "") +
        (adv.length ? "\n\n■ 이 매물의 장점\n" + adv.join("\n") : "") + "\n\n■ 이런 분께 추천드립니다\n" + who + "께 추천드립니다.\n\n실매물이며, 직접 확인하실 수 있습니다. 방문 상담은 사전 예약으로 안내해 드립니다.";
      type($("#desc"), txt, 8);
    });

    /* ---- 보내기 전: 상세 묶기 ---- */
    form.addEventListener("submit", function () {
      form.elements.title.value = val("d_title");
      var m = $("[data-main]", form); form.elements.area.value = m ? m.value : "";
      form.elements.detail.value = ["유형: " + (cat ? cat.name : "")].concat(collect().map(function (r) { return r[0] + ": " + r[1]; })).join("\n");
    });
    form.addEventListener("st:sent", function (e) {
      var d = e.detail.data, id = "R" + String(Date.now()).slice(-6), t = byId(D.categories, d.type) || {};
      var mine = store.get("st-my-listings", []);
      mine.unshift({ id: id, type: d.type, deal: d.deal || "매매", title: (d.title || d.region || "") + " " + (t.name || ""), area: d.area ? d.area + "㎡" : "-", price: d.price ? man(d.price).replace(" 원", "") : "협의", region: d.region || "", tags: ["접수됨", "확인 대기"], status: "확인 중", at: Date.now() });
      store.set("st-my-listings", mine);
      openModal('<div style="text-align:center"><div class="done-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h2 class="h-md">매물 접수 완료</h2><p class="text-sub" style="margin:8px 0 18px">접수 번호 <b>' + id + '</b> · 담당자가 내용을 확인한 뒤 연락드립니다. 사진 파일은 그때 따로 받습니다.</p><div class="hero-cta" style="justify-content:center"><a class="btn btn-primary" href="/my?tab=listings">내 매물 보기</a><button class="btn" data-close-modal>닫기</button></div></div>');
      confetti(); box.innerHTML = ""; cat = F = null; $("#photo-thumbs").innerHTML = ""; paintSum(); go(0);
    });
  };

  /* 무료 · 유료 기준 상자 */
  var fpBox = function (p) {
    if (p.services) return p.services.map(function (v) {
      return '<div class="fp-col svc-inc"><h4>' + ic(v.icon) + " " + esc(v.name) + '</h4><p class="text-muted body-sm" style="margin:-2px 0 6px">' + esc(v.sub) + "</p><ul>" + v.items.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
    }).join("");
    return '<div class="fp-col free' + (p.free ? "" : " none") + '"><h4>' + ic(p.free ? "redeem" : "block") + " 무료 제작 기준</h4>" + (p.free ? "<ul>" + p.free.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>" : '<p>무료 제작이 없습니다. 홈페이지는 모두 유료로 만듭니다.</p>') + "</div>" +
      '<div class="fp-col paid"><h4>' + ic("workspace_premium") + " 유료 제작 기준</h4><ul>" + p.paid.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul></div>";
  };
  PAGES.marketing = function () {
    $("#mk-list").innerHTML = D.products.map(function (p, i) {
      if (p.consult) return '<article class="mkrow" data-reveal style="--d:' + i + '"><a class="mk-th" href="/marketing/product?id=' + p.id + '" tabindex="-1" aria-hidden="true"><img src="' + p.img + '" alt="" loading="lazy"></a>' +
        '<div class="mk-main"><div class="mk-h"><h3><a href="/marketing/product?id=' + p.id + '">' + esc(p.name) + '</a></h3><em class="fp ask">마케팅 대행</em></div><p class="sub">' + esc(p.sub) + '</p><div class="fp-box fp3">' + fpBox(p) + "</div></div>" +
        '<div class="mk-side"><div class="prices"><b>상담 요망</b></div><span class="text-muted body-sm">사무소 규모 · 채널 · 횟수에 맞춰 견적</span>' +
        '<a class="btn btn-primary btn-block" href="/marketing/product?id=' + p.id + '">자세히 보기</a><a class="btn btn-block" href="/marketing#quote">상담 신청</a></div></article>';
      return '<article class="mkrow" data-reveal style="--d:' + i + '"><a class="mk-th" href="/marketing/product?id=' + p.id + '" tabindex="-1" aria-hidden="true"><img src="' + p.img + '" alt="" loading="lazy"></a>' +
        '<div class="mk-main"><div class="mk-h"><h3><a href="/marketing/product?id=' + p.id + '">' + esc(p.name) + "</a></h3>" + (p.free ? '<em class="fp">무료 · 유료</em>' : '<em class="fp paid">유료 전용</em>') + '</div><p class="sub">' + esc(p.sub) + '</p><div class="fp-box">' + fpBox(p) + "</div></div>" +
        '<div class="mk-side"><div class="prices">' + (p.list > p.price ? "<s>" + won(p.list) + "</s>" : "") + "<b>" + won(p.price) + "</b>" + (p.unit ? "<em>" + p.unit + "</em>" : "") + '</div><span class="text-muted body-sm">유료 기준 · 작업 ' + esc(p.days) + "</span>" +
        '<a class="btn btn-primary btn-block" href="/marketing/product?id=' + p.id + '">자세히 · 주문</a>' + (p.free ? '<a class="btn btn-block" href="/listing">무료로 받기 (매물 등록)</a>' : '<button class="btn btn-block" type="button" data-open-office>상담 먼저 받기</button>') + "</div></article>";
    }).join("");
  };

  PAGES.product = function () {
    var pid = qs("id"); if (pid === "video" || pid === "cardnews" || pid === "blog") pid = "marketing"; /* 예전 개별 상품 주소 → 부동산 마케팅 */
    var p = byId(D.products, pid) || D.products[0];
    document.title = p.name + " — 쌤태리 홈페이지 · 마케팅";
    var d = pct(p.price, p.list), opt = p.options[0].id, qty = 1;
    $("#pd-crumb").textContent = p.name;
    $("#pd-thumbs").innerHTML = p.gallery.map(function (g, i) { return '<button type="button" data-img="' + D.IMG + g + '.webp' + D.v(g) + '"' + (i === 0 ? ' aria-current="true"' : "") + ' aria-label="사진 ' + (i + 1) + '"><img src="' + D.IMG + g + '.webp' + D.v(g) + '" alt=""></button>'; }).join("");
    var setMain = function (src) { var m = $("#pd-main"); m.innerHTML = '<img src="' + src + '" alt="' + esc(p.name) + ' 대표 그림">'; };
    setMain(D.IMG + p.gallery[0] + ".webp" + D.v(p.gallery[0]));
    $("#pd-thumbs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; $$("#pd-thumbs button").forEach(function (x) { x.removeAttribute("aria-current"); }); b.setAttribute("aria-current", "true"); setMain(b.getAttribute("data-img")); });
    $("#pd-badge").innerHTML = (p.free ? '<em class="fp">무료 · 유료</em>' : '<em class="fp paid">유료 전용</em>') + (p.badge && p.badge !== "무료 · 유료" ? ' <span class="badge point">' + esc(p.badge) + "</span>" : "");
    $("#pd-fp").innerHTML = fpBox(p);
    $("#pd-how").innerHTML = p.how.map(function (h) { return '<div class="box" data-reveal><span class="ms ico-lg" aria-hidden="true">' + h[0] + '</span><h3 style="margin-top:10px">' + esc(h[1]) + '</h3><p class="text-sub body-sm">' + esc(h[2]) + "</p></div>"; }).join("");
    $("#pd-name").textContent = p.name; $("#pd-sub").textContent = p.sub;
    $("#pd-rate").innerHTML = ic("hourglass_top") + " 작업 기간 " + esc(p.days);
    $("#pd-opts").innerHTML = p.options.map(function (o, i) { return '<label class="opt"><input type="radio" name="opt" value="' + o.id + '"' + (i === 0 ? " checked" : "") + '><span><span>' + esc(o.name) + "</span><b>" + (o.add ? "+" + won(o.add) : "기본") + "</b></span></label>"; }).join("");
    $("#pd-points").innerHTML = p.points.map(function (x) { return "<li>" + ic("check_circle") + "<span>" + esc(x) + "</span></li>"; }).join("");
    var paint = function () {
      var o = byId(p.options, opt), unit = p.price + o.add, listU = p.list + o.add;
      $("#pd-price").innerHTML = (d ? '<span class="disc">' + pct(unit, listU) + "%</span>" : "") + "<b>" + won(unit * qty) + "</b>" + (p.unit ? '<span class="text-muted">' + p.unit + "</span>" : "") + (p.list > p.price ? "<s>" + won(listU * qty) + "</s>" : "");
      $("#mbuy-price").textContent = won(unit * qty);
    };
    $("#pd-opts").addEventListener("change", function (e) { opt = e.target.value; paint(); });
    var setQ = function (n) { qty = Math.max(1, Math.min(20, n)); $("#pd-qty").value = qty; paint(); };
    $("#q-minus").addEventListener("click", function () { setQ(qty - 1); }); $("#q-plus").addEventListener("click", function () { setQ(qty + 1); });
    $("#pd-qty").addEventListener("change", function (e) { setQ(parseInt(e.target.value, 10) || 1); });
    var add = function (btn, go) { btn.setAttribute("data-add-product", p.id); addProductFrom(btn, opt, qty); btn.removeAttribute("data-add-product"); if (go) setTimeout(function () { location.href = "/cart"; }, 350); };
    $$("[data-pd-add]").forEach(function (b) { b.addEventListener("click", function () { add(b, false); }); });
    $$("[data-pd-buy]").forEach(function (b) { b.addEventListener("click", function () { add(b, true); }); });
    paint();
    if (p.consult) {
      /* 상담 상품: 옵션 · 수량 · 장바구니 대신 상담 신청 */
      $("#pd-badge").innerHTML = '<em class="fp ask">마케팅 대행</em>';
      $("#pd-rate").innerHTML = ic("hourglass_top") + " 진행 기간 " + esc(p.days);
      $("#pd-price").innerHTML = "<b>상담 요망</b>" + '<span class="text-muted">사무소 규모 · 채널 · 횟수에 맞춰 견적</span>';
      $("#pd-opts").closest(".field").hidden = true; $("#pd-qty").closest(".field").hidden = true;
      $(".pd-info .buy-row").innerHTML = '<a class="btn btn-primary lg" href="/marketing#quote">' + ic("support_agent") + "상담 신청</a>";
      $(".pd-info .fp-box").classList.add("fp3");
      var note = $(".pd-info > p.body-sm.text-muted:last-child"); if (note) note.textContent = "세금계산서 발행 · 가격은 상담 후 견적으로 정합니다.";
      var pts = $("#pd-points"); if (pts) pts.previousElementSibling.textContent = "대행에 들어가는 것";
      $("#pp-flow").innerHTML = '<ol class="ol-steps box"><li><span>상담 신청 후 담당 매니저가 하루 안에 연락드립니다.</span></li><li><span>사무소 · 지역 · 주력 매물을 듣고 채널별 월간 계획과 견적을 드립니다.</span></li><li><span>AI 초안 → 전문가 감수 → 확인 후 게시.</span></li><li><span>매달 문의 · 노출 리포트로 다음 달 계획을 다듬습니다.</span></li></ol>';
      var mb = $(".mbuy"); if (mb) mb.innerHTML = '<span style="display:grid;align-content:center"><small class="text-muted" style="font-size:12px">가격</small><b>상담 요망</b></span><a class="btn btn-primary" href="/marketing#quote">상담 신청</a>';
    }
    /* 상세 탭 */
    var tabs = $$(".pd-tabs [role=tab]");
    tabs.forEach(function (t) { t.addEventListener("click", function () { tabs.forEach(function (x) { x.setAttribute("aria-selected", x === t); }); $$(".pd-pane").forEach(function (pn) { pn.hidden = pn.id !== t.getAttribute("aria-controls"); }); }); });
    $("#pd-related").innerHTML = D.products.filter(function (x) { return x.id !== p.id; }).slice(0, 4).map(R.product).join("");
    /* 홈페이지 제작 예시(샘플 디자인) — 업종 칩으로 거르고, 누르면 크게 */
    if (p.id === "homepage" && D.cases && $("#pd-cases")) {
      var cg = "all", cats = [];
      D.cases.forEach(function (c) { if (cats.indexOf(c.cat) < 0) cats.push(c.cat); });
      $("#case-chips").innerHTML = ['<button class="fchip" type="button" data-cg="all">전체 <span>' + D.cases.length + "</span></button>"].concat(cats.map(function (k) {
        return '<button class="fchip" type="button" data-cg="' + esc(k) + '">' + esc(k) + " <span>" + D.cases.filter(function (c) { return c.cat === k; }).length + "</span></button>";
      })).join("");
      var drawCases = function () {
        $$("#case-chips .fchip").forEach(function (b) { b.setAttribute("aria-pressed", b.getAttribute("data-cg") === cg); });
        $("#case-grid").innerHTML = D.cases.filter(function (c) { return cg === "all" || c.cat === cg; }).map(R.caseCard).join("");
      };
      $("#case-chips").addEventListener("click", function (e) { var b = e.target.closest(".fchip"); if (!b) return; cg = b.getAttribute("data-cg"); drawCases(); });
      drawCases(); $("#pd-cases").hidden = false;
      if (location.hash === "#pd-cases") setTimeout(function () { $("#pd-cases").scrollIntoView(); }, 60);
    }
  };

  /* 부동산 실무도구 화면 주소 (밸류AI캠퍼스 운영 주소). 캠퍼스 주소가 바뀌면 여기와 ai/index.html 의 두 링크를 함께 고친다 */
  var REALTY_URL = "https://value-ai-campus.vercel.app/tools/realty";

  PAGES.ai = function () {   // /ai · /ai/sites/ 가 함께 쓴다: 페이지에 있는 부분만 그린다
    /* 부동산 실무도구 — 목록은 tools-catalog.js (realty-tools 의 도구 표). 도구는 밸류AI캠퍼스 안 실무도구 화면에서 열린다
       (2026-12-21: 캠퍼스 「AI 서비스 › 부동산 실무도구」 /tools/realty#도구id — 홈페이지 단독 주소 · 서비스 묶음 어디서든 같은 곳) */
    var CT = window.ST_TOOLS;
    if ($("#ai-grid") && CT && CT.tools && CT.tools.length) (function () {
      var base = REALTY_URL;
      $$("[data-tools-home]").forEach(function (a) { a.setAttribute("href", base); });
      $$("[data-tools-n]").forEach(function (e) { e.textContent = CT.count; });
      var catName = {}; CT.cats.forEach(function (c) { catName[c.id] = c.name; });
      var g = "all", sit = -1, q = (qs("q") || "").trim(), inp = $("#ai-q"); inp.value = q;
      $("#ai-groups").innerHTML = '<button class="fchip" type="button" data-g="all">전체 ' + CT.count + "</button>" + CT.cats.map(function (c) {
        return '<button class="fchip" type="button" data-g="' + esc(c.id) + '">' + esc(c.name) + " " + CT.tools.filter(function (t) { return t.cat === c.id; }).length + "</button>";
      }).join("");
      $("#ai-sits").innerHTML = CT.sits.map(function (x, i) { return '<button class="sit" type="button" data-s="' + i + '">' + esc(x.name) + "</button>"; }).join("");
      var card = function (t, i) {
        return '<a class="tcard tcard-rt" href="' + base + "#" + encodeURIComponent(t.id) + '" data-reveal style="--d:' + (i || 0) % 8 + '">' +
          '<div class="ti"><img src="/assets/img/tools/' + esc(t.img) + '.webp' + (t.v ? '?v=' + esc(t.v) : '') + '" alt="" loading="lazy" width="72" height="72"><span class="badge">' + esc(catName[t.cat] || "") + "</span></div>" +
          "<h3>" + esc(t.name) + "</h3><p>" + esc(t.desc) + "</p>" +
          '<div class="tfoot"><span>가입 없이 · 무료</span><b>열기 ' + ic("arrow_forward") + "</b></div></a>";
      };
      var draw = function () {
        $$("#ai-groups .fchip").forEach(function (b) { b.setAttribute("aria-pressed", sit < 0 && b.getAttribute("data-g") === g); });
        $$("#ai-sits .sit").forEach(function (b) { b.setAttribute("aria-pressed", +b.getAttribute("data-s") === sit); });
        var words = q.toLowerCase().split(/\s+/).filter(Boolean), list;
        if (sit >= 0) list = CT.sits[sit].ids.map(function (id) { return CT.tools.filter(function (t) { return t.id === id; })[0]; }).filter(Boolean);
        else list = CT.tools.filter(function (t) { return g === "all" || t.cat === g; });
        if (words.length) list = list.filter(function (t) { var hay = (t.name + " " + t.desc + " " + t.kw).toLowerCase(); return words.every(function (w) { return hay.indexOf(w) > -1; }); });
        $("#ai-count").textContent = (sit >= 0 ? "「" + CT.sits[sit].name + "」에 쓰는 도구 " : "도구 ") + list.length + "개" + (words.length ? " · 「" + q + "」 검색" : "");
        $("#ai-grid").innerHTML = list.length ? list.map(card).join("") : '<p class="empty" style="grid-column:1/-1">"' + esc(q) + '"에 맞는 도구가 아직 없습니다. 아래 요청하기로 알려 주세요.</p>';
        icons($("#ai-grid")); motion($("#ai-grid"));
      };
      $("#ai-groups").addEventListener("click", function (e) { var b = e.target.closest(".fchip"); if (b) { g = b.getAttribute("data-g"); sit = -1; draw(); } });
      $("#ai-sits").addEventListener("click", function (e) { var b = e.target.closest(".sit"); if (!b) return; var k = +b.getAttribute("data-s"); sit = sit === k ? -1 : k; draw(); });
      inp.addEventListener("input", function () { q = inp.value.trim(); if (q) sit = -1; draw(); });   /* 찾기는 언제나 24개 전체에서 */
      draw();
    })();
    /* 유용한 사이트 */
    if ($("#sites-list")) $("#sites-list").innerHTML = D.sites.map(function (g) {
      return '<div class="site-g" data-reveal><h3>' + ic(g.icon) + esc(g.name) + "<small>" + esc(g.sub) + '</small></h3><div class="site-grid">' + g.items.map(function (it) {
        var url = it[2] || "https://search.naver.com/search.naver?query=" + encodeURIComponent(it[0]);
        return '<a class="site" href="' + url + '" target="_blank" rel="noopener noreferrer"><span class="si">' + ic(it[2] ? "open_in_new" : "search") + "</span><span><b>" + esc(it[0]) + "</b><small>" + esc(it[1]) + (it[2] ? "" : " · 검색으로 열기") + "</small></span></a>";
      }).join("") + "</div></div>";
    }).join("");
    /* 빅데이터 계기판 막대(예시 값) */
    if (!$("#spark")) return;
    var vals = [62, 48, 71, 55, 88, 66, 74, 59, 93, 70, 64, 81];
    var mx = Math.max.apply(null, vals);
    $("#spark").innerHTML = vals.map(function (v) { return '<i data-h="' + v + '"' + (v === mx ? ' class="max"' : "") + "></i>"; }).join("");
    var grow = function () { $$("#spark i").forEach(function (i) { i.style.height = (i.getAttribute("data-h") / mx * 100) + "%"; }); };
    grow(); /* 움직임 정리: 예시 막대는 바로 보이게 */
  };

  PAGES.tool = function () {
    var t = byId(D.tools, qs("id")) || D.tools[0];
    document.title = t.name + " — 쌤태리 AI 도구";
    $("#t-crumb").textContent = t.name; $("#t-name").textContent = t.name; $("#t-desc").textContent = t.desc; $("#t-img").src = t.img; if ($("#t-ph-img")) $("#t-ph-img").src = t.img;
    $("#t-badge").innerHTML = t.plan === "member" ? '<span class="badge dark">회원 무료</span>' : '<span class="badge ok">무료</span>';
    $("#t-fields").innerHTML = t.fields.map(function (f) {
      if (f.type === "textarea") return '<div class="field"><label for="f-' + f.id + '">' + esc(f.label) + '</label><textarea id="f-' + f.id + '" name="' + f.id + '" rows="5">' + esc(f.value) + "</textarea></div>";
      return '<div class="field"><label for="f-' + f.id + '">' + esc(f.label) + "</label>" + (f.unit ? '<div class="unit-in"><input id="f-' + f.id + '" name="' + f.id + '" type="' + (f.type || "number") + '" value="' + esc(f.value) + '" inputmode="decimal"><i>' + esc(f.unit) + "</i></div>" : '<input id="f-' + f.id + '" name="' + f.id + '" type="' + (f.type || "text") + '" value="' + esc(f.value) + '">') + "</div>";
    }).join("");
    /* 사용 횟수(데모: 기기에 하루 단위 저장) */
    var day = new Date().toISOString().slice(0, 10), U = store.get("st-usage", {}), k = day + ":" + t.id, user = store.get("st-user", null);
    var limit = t.plan === "member" && !user ? 0 : t.uses;
    var paintU = function () { var used = U[k] || 0; $("#t-usage-txt").textContent = limit ? "오늘 " + used + " / " + limit + "회 사용" : "로그인하면 하루 " + t.uses + "회 무료"; $("#t-usage-bar").style.width = limit ? Math.min(100, used / limit * 100) + "%" : "0%"; };
    paintU();
    $("#tool-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if ((U[k] || 0) >= limit) {
        openModal(limit ? '<h2 class="h-md">오늘 사용 횟수를 다 썼습니다</h2><p class="text-sub" style="margin:8px 0 18px">내일 다시 쓸 수 있습니다. 더 필요하면 도구 요청으로 알려 주세요.</p><div class="hero-cta"><a class="btn btn-primary" href="/ai">AI 도구 · 빅데이터</a><button class="btn" type="button" data-close-modal>닫기</button></div>'
          : '<h2 class="h-md">회원 무료 도구입니다</h2><p class="text-sub" style="margin:8px 0 18px">이름만 넣고 시작하면 하루 ' + t.uses + '회 무료로 쓸 수 있습니다.</p><div class="hero-cta"><a class="btn btn-primary" href="/login?next=' + encodeURIComponent(location.pathname + location.search) + '">10초 만에 시작하기</a><button class="btn" type="button" data-close-modal>닫기</button></div>');
        return;
      }
      U[k] = (U[k] || 0) + 1; store.set("st-usage", U); paintU();
      var v = {}; t.fields.forEach(function (f) { var el = $("#f-" + f.id); v[f.id] = f.type === "text" || f.type === "textarea" ? el.value : parseFloat(el.value) || 0; });
      var out = calc(t.calc, v), res = $("#t-result");
      if (window.matchMedia("(max-width: 900px)").matches) res.parentNode.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      $(".scan", res.parentNode).classList.add("on");
      res.innerHTML = '<div class="ph"><img src="' + t.img + '" alt=""><p>넣은 값으로 정리하고 있습니다…</p></div>';
      setTimeout(function () {
        $(".scan", res.parentNode).classList.remove("on");
        res.innerHTML = (out.kpis ? '<div class="res-kpis">' + out.kpis.map(function (x, i) { return '<div class="res-kpi' + (i === out.hl ? " hl" : "") + '"><span>' + esc(x[0]) + (out.sample ? ' <span class="ex-tag">예시</span>' : "") + "</span><b>" + esc(x[1]) + "</b></div>"; }).join("") + "</div>" : "") +
          (out.html || "") + (out.bars ? '<div class="bars">' + out.bars.map(function (b, i) { return '<div class="bar' + (i === 0 ? " top" : "") + '"><span>' + esc(b[0]) + '</span><div class="tr"><i data-w="' + b[1] + '"></i></div><b>' + esc(b[2]) + "</b></div>"; }).join("") + "</div>" : "") +
          '<p class="res-text" id="res-text"></p><p class="dummy-note">※ ' + (out.sample ? "<b>예시 결과</b>입니다. 실제 자료를 조회한 값이 아닙니다. " : "넣으신 값만으로 계산 · 정리한 참고용 결과입니다. ") + "실제 판단 전에는 공적 자료와 전문가 확인이 필요합니다.</p>" +
          '<div class="hero-cta" style="margin-top:16px"><button class="btn" type="button" id="t-save">' + ic("bookmark") + ' 결과 저장</button><a class="btn" href="/listing">' + ic("home") + " 이 조건으로 매물 접수</a></div>";
        icons(res);
        requestAnimationFrame(function () { $$(".bar .tr i", res).forEach(function (i) { i.style.width = i.getAttribute("data-w") + "%"; }); });
        type($("#res-text"), out.text, 12);
        $("#t-save").addEventListener("click", function () { var s = store.get("st-saved", []); s.unshift({ at: Date.now(), tool: t.name, text: out.text.slice(0, 120) }); store.set("st-saved", s.slice(0, 30)); toast(ic("check_circle") + " 마이페이지에 저장했습니다."); });
      }, reduce ? 0 : 1100);
    });
    $("#t-related").innerHTML = D.tools.filter(function (x) { return x.id !== t.id && x.group === t.group; }).concat(D.tools.filter(function (x) { return x.group !== t.group; })).slice(0, 4).map(R.tool).join("");
  };
  /* 예시 계산 — 실제 서비스에서는 서버(API) 계산으로 바꾼다 */
  function calc(kind, v) {
    var m = function (n) { n = Math.round(n); var e = Math.floor(n / 10000), r = n % 10000; return (e ? e + "억 " : "") + (r ? r.toLocaleString("ko-KR") : (e ? "" : "0")) + (r ? "만" : "") + "원"; };
    switch (kind) {
      case "yield": var own = v.price - v.deposit, year = v.rent * 12, cost = v.loan * v.rate / 100, mine = own - v.loan;
        var pc = function (a, b) { return b > 0 ? (a / b * 100).toFixed(2) + "%" : "계산할 수 없음"; }, wide = function (r) { return Math.max(0, Math.min(100, r * 10)); };
        if (own <= 0) return { text: "매매가에서 보증금을 뺀 금액이 0보다 커야 계산할 수 있습니다. 매매가와 보증금을 다시 확인해 주세요." };
        return { kpis: [["연 수익률(대출 없이)", pc(year, own)], ["연 수익률(대출 포함)", pc(year - cost, mine)], ["내 돈으로 넣는 금액", mine > 0 ? m(mine) : "0원"]], hl: 1,
          bars: [["월세 그대로", wide(year / own * 100), pc(year, own)], ["월세 10% 낮으면", wide(year * .9 / own * 100), pc(year * .9, own)], ["한 달 비면", wide(year * 11 / 12 / own * 100), pc(year * 11 / 12, own)]],
          text: "1년 월세는 " + m(year) + "입니다. 매매가에서 보증금을 뺀 " + m(own) + "으로 나누면 " + pc(year, own) + "입니다.\n" + (v.loan > 0 ? "대출 이자 1년 " + m(cost) + "을 빼고, 내 돈 " + m(Math.max(0, mine)) + "으로 나누면 " + pc(year - cost, mine) + "입니다.\n" : "") + "\n빠진 비용\n· 취득세 · 중개보수 · 재산세 · 관리비 · 수리비는 넣지 않았습니다.\n· 임대차계약서와 실제 입금 내역으로 월세를 먼저 확인하세요." };
      case "rights": var total = v.mortgage + v.deposit, safe = v.bid - v.deposit;
        return { kpis: [["인수 가능 보증금", m(v.deposit)], ["실제 부담 예상", m(v.bid + v.deposit)], ["배당 후 남는 몫", m(Math.max(0, v.bid - total))]], hl: 1, text: "확인 목록\n✔ 말소기준권리: 근저당(" + m(v.mortgage) + ")으로 보입니다.\n✔ 선순위 임차인 보증금 " + m(v.deposit) + "은 낙찰자가 떠안을 수 있습니다.\n✔ 예상 낙찰가 " + m(v.bid) + " 기준 실제 부담은 약 " + m(v.bid + v.deposit) + "입니다.\n\n다음 단계: 전입일 · 확정일자 · 배당요구 여부를 서류로 확인하세요. (입찰가 기준 여유 " + m(safe) + ")" };
      case "auction": var min = v.appraisal * Math.pow(1 - v.rate / 100, v.fails);
        return { kpis: [["현재 최저가", m(min)], ["감정가 대비", Math.round(min / v.appraisal * 100) + "%"], ["최저가의 103~112%", m(min * 1.03) + " ~ " + m(min * 1.12)]], hl: 0,
          bars: [["감정가", 100, m(v.appraisal)], ["1회 유찰", Math.round((1 - v.rate / 100) * 100), m(v.appraisal * (1 - v.rate / 100))], ["현재(" + v.fails + "회)", Math.round(min / v.appraisal * 100), m(min)]],
          text: "유찰 " + v.fails + "회로 최저가는 감정가의 " + Math.round(min / v.appraisal * 100) + "%인 " + m(min) + "입니다.\n103~112% 구간은 계산을 보여 주기 위한 예시 폭이며, 실제 낙찰 통계가 아닙니다. 같은 법원 · 같은 유형의 최근 낙찰가율을 직접 확인하세요.\n\n권리분석 체크로 인수 권리를 먼저 확인하세요." };
      case "price": var adj = v.floor >= 10 ? 1.02 : v.floor <= 3 ? 0.95 : 1, mid = v.base * adj;
        return { sample: true, kpis: [["넣은 값 기준 범위(±4%)", m(mid * 0.96) + " ~ " + m(mid * 1.04)], ["㎡당", m(mid / v.area)], ["층 보정(예시)", (adj > 1 ? "+" : "") + Math.round((adj - 1) * 100) + "%"]], hl: 0,
          bars: [["넣은 실거래가", 90, m(v.base)], ["층 보정 뒤", 92, m(mid)]],
          text: "전용 " + v.area + "㎡ · " + v.floor + "층, 넣으신 최근 실거래가 " + m(v.base) + "에 층 보정 " + Math.round((adj - 1) * 100) + "%(예시 값)를 더한 범위는 " + m(mid * 0.96) + " ~ " + m(mid * 1.04) + "입니다.\n\n이 도구는 실거래 자료를 스스로 조회하지 않습니다. 단지별 실제 신고가는 아래 「서울 실거래 시세」에서 확인하세요.",
          html: '<div class="hero-cta" style="margin-bottom:14px"><a class="btn btn-primary" href="/price?type=' + encodeURIComponent("아파트") + '">' + ic("query_stats") + " 서울 실거래 시세 열기</a></div>" };
      case "commercial": var sc = Math.max(20, Math.min(98, Math.round(v.flow / 400 - v.same * 2.5 - v.rent / 40 + 50)));
        return { sample: true, kpis: [["입지 점수(예시 산식)", sc + "점"], ["유동인구 등급", v.flow > 20000 ? "A" : v.flow > 10000 ? "B" : "C"], ["경쟁 강도", v.same > 8 ? "높음" : v.same > 4 ? "보통" : "낮음"]], hl: 0,
          bars: [["유동인구", Math.min(100, v.flow / 300), v.flow.toLocaleString("ko-KR") + "명"], ["동종 업종", Math.min(100, v.same * 8), v.same + "곳"], ["임대료 부담", Math.min(100, v.rent / 6), m(v.rent) + "/월"]],
          text: "하루 유동인구 " + v.flow.toLocaleString("ko-KR") + "명, 반경 300m 동종 업종 " + v.same + "곳, 월 임대료 " + m(v.rent) + "를 넣은 입지 점수는 " + sc + "점입니다. 점수는 세 값을 단순히 더하고 뺀 예시 산식이며, 검증된 상권 지표가 아닙니다.\n\n주말 · 저녁 시간대 유동인구와 업종 변화(폐업률)를 함께 보세요." };
      case "zone": var GUC = { "강남구": "11680", "강동구": "11740", "강북구": "11305", "강서구": "11500", "관악구": "11620", "광진구": "11215", "구로구": "11530", "금천구": "11545", "노원구": "11350", "도봉구": "11320", "동대문구": "11230", "동작구": "11590", "마포구": "11440", "서대문구": "11410", "서초구": "11650", "성동구": "11200", "성북구": "11290", "송파구": "11710", "양천구": "11470", "영등포구": "11560", "용산구": "11170", "은평구": "11380", "종로구": "11110", "중구": "11140", "중랑구": "11260" }, gname = String(v.gu || "").trim().replace(/^서울(특별시)?\s*/, ""), gcode = GUC[gname] || GUC[gname + "구"];   /* price.js 의 자치구 코드와 같다 */
        return { html: '<div class="hero-cta" style="margin-bottom:14px"><a class="btn btn-primary" href="/price?' + (gcode ? "gu=" + gcode + "&" : "") + "type=" + encodeURIComponent("아파트") + '">' + ic("map") + ' 서울 실거래 시세에서 정비사업 단계 보기</a><a class="btn" href="https://cleanup.seoul.go.kr/" target="_blank" rel="noopener noreferrer">' + ic("open_in_new") + " 정비사업 정보몽땅</a></div>",
        text: v.gu + " 정비구역 지도는 아직 준비 중이라 여기서 그려 드리지 못합니다.\n\n지금 볼 수 있는 곳\n· 「서울 실거래 시세」 — 자치구를 고르면 단지마다 정비사업 진행단계가 붙습니다.\n· 서울시 정비사업 정보몽땅 — 구역별 추진 단계의 공식 자료입니다." };
      case "writer": var pts = String(v.point).split(/[,，]/).map(function (s) { return s.trim(); }).filter(Boolean);
        return { text: "블로그 제목 (핵심 키워드를 앞에 · 지역 + 매물 특징 + 수요층)\n" + v.region + " " + v.title + " " + pts.slice(0, 2).join(" ") + " | " + v.who + " 추천\n\n" +
          "도입\n" + v.region + " " + v.title + ", " + josa(pts.join(" · "), "을", "를") + " 갖춘 매물입니다. 끝까지 보시면 더 많은 사진과 정보가 있습니다.\n\n" +
          "본문 순서\n① 매물 정보 요약표 (면적 · 가격 · 위치 · 입주 가능일)\n② 위치 ▶ 교통 ▶ 학군 ▶ 생활 편의 ▶ 전망\n③ " + v.who + "께 추천하는 이유\n④ [사진 5장 이상 넣을 자리] · [네이버 지도 넣을 자리]\n\n" +
          "마무리\n실매물이며, 직접 확인하실 수 있습니다. 블로그 이웃 · 카카오 채널로 새 매물을 받아 보세요.\n\n태그: #" + v.region.replace(/\s/g, "") + " #" + v.title.split(" ")[0] + " " + pts.map(function (p) { return "#" + p.replace(/\s/g, ""); }).join(" ") +
          "\n\n※ 넣은 정보만 썼습니다. 직접 겪은 이야기 · 현장 사진을 더하면 네이버 '좋은 문서' 기준에 더 가까워집니다." };
      case "copy":
      case "news": var t1 = v.topic || "부동산 뉴스", b1 = String(v.body || "").trim();
        return { text: "카드뉴스 (핵심 5문장 · 문장마다 30자 이내)\n- [표지] " + t1.slice(0, 30) + "\n- [1] 무엇이 바뀌나: " + (b1.slice(0, 18) || "핵심 내용") + "…\n- [2] 누구에게 영향이 있나\n- [3] 언제부터인가\n- [4] 확인할 숫자 한 가지\n- [5] 우리 동네에 주는 의미\n- [출처] 매체 · 기사 날짜 · 원문 링크\n\n" +
          "2분 쇼츠 대본 뼈대 (텍스트만)\n도입 — \"" + t1 + ", 2분 만에 정리합니다.\"\n본론 1 — 기사가 말하는 핵심: " + (b1 || "주요 내용") + "\n본론 2 — 왜 중요한가, 누가 영향을 받나\n본론 3 — 현장에서 보는 의미(중개사의 시선)\n마무리 — \"더 궁금한 점은 댓글로 남겨 주세요.\"\n\n※ 기사에 없는 숫자는 넣지 않습니다. 빈 칸은 기사 원문을 보고 채워 주세요." };
      case "table": var rows = String(v.text).split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { var o = parseListing(l), U = "확실하지 않음", py = function (x) { return x ? (Math.round(x / PY * 100) / 100) + "평" : U; };
          return [o.title || U, o.deal ? o.deal + " " + (o.price != null ? man(o.price).replace(" 원", "") : "") + (o.rent ? " / " + o.rent : "") : U, o.supply ? o.supply + "㎡" : U, py(o.supply), (o.excl || o.area) ? (o.excl || o.area) + "㎡" : U, py(o.excl || o.area), o.floors ? o.floors + "층" : U, o.floor ? (/\d$/.test(o.floor) ? o.floor + "층" : o.floor) : U, o.dir || U]; });
        return { html: '<div class="tbl-wrap"><table class="tbl small"><thead><tr><th>단지 · 이름</th><th>가격</th><th>공급</th><th>공급(평)</th><th>전용</th><th>전용(평)</th><th>전체층</th><th>해당층</th><th>방향</th></tr></thead><tbody>' + rows.map(function (r) { return "<tr>" + r.map(function (c) { return "<td" + (c === "확실하지 않음" ? ' class="unk"' : "") + ">" + esc(c) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>",
          kpis: [["정리한 매물", rows.length + "건"], ["면적 환산", "1평 = 3.3058㎡"]], hl: 0, text: "1매물 = 1줄로 정리했습니다. 글에 없는 정보는 '확실하지 않음'으로 남겼습니다(추측해서 채우지 않음)." };
      case "law": var farm = /전|답|과수원/.test(v.jimok), gb = /개발제한/.test(v.zone);
        return { text: "■ 관련 법령\n· 국토의 계획 및 이용에 관한 법률 · 시행령 (용도지역 행위 제한 · 개발행위허가)" + (farm ? "\n· 농지법 · 시행령 (농지 취득 · 이용 · 전용)" : "") + (gb ? "\n· 개발제한구역의 지정 및 관리에 관한 특별조치법" : "") + "\n· 건축법 · 해당 시 · 군 조례\n\n" +
          "■ 먼저 볼 조문\n· 국토계획법 제56조 — 개발행위의 허가\n· 국토계획법 제76조 — 용도지역에서의 건축 제한" + (farm ? "\n· 농지법 제8조 — 농지취득자격증명\n· 농지법 제34조 — 농지의 전용허가" : "") + (gb ? "\n· 개발제한구역법 제12조 — 행위 제한" : "") + "\n\n" +
          "■ 지금 조건\n지목 " + v.jimok + " · " + v.zone + " · 하려는 일: " + v.plan + "\n\n■ 추가 확인 질문\n· 해당 시 · 군 도시계획 조례의 허용 범위는?\n· 도로에 접해 있나요(건축법상 도로)?\n· 지금 쓰임(경작 여부 · 불법 건축물)은?\n\n※ 참고용 정리입니다. 조문 해석과 최종 판단은 변호사 · 행정사 등 전문가 확인이 필요합니다." };
      case "site": return { kpis: [["제안 메뉴", "5개"], ["첫 화면 문구", "1안"]], hl: 0, text: v.office + " 홈페이지 구성안입니다(실제 홈페이지를 만든 것은 아닙니다).\n\n· 첫 화면 문구: \"" + v.region + " 전문 " + v.office + "\"\n· 메뉴: 소개 · 매물 · 지역 정보 · 상담 신청 · 오시는 길\n· 매물 게시판: 사무소 매물을 올리고 고치는 관리 화면\n\n이 구성으로 실제 제작을 원하시면 \"홈페이지 제작\" 상품에서 상담을 신청하세요." };
    }
    return { text: "결과를 준비 중입니다." };
  }

  PAGES.cart = function () {
    /* 온라인 결제(PG)는 아직 없다: 「주문 요청」을 서버로 보내고, 결제는 담당자가 연락해 안내한다.
       전달되지 않으면 주문이 된 것처럼 보여 주지 않는다(notSent). */
    var draw = function () {
      var c = cart.all(), sub = c.reduce(function (s, x) { return s + x.price * x.qty; }, 0), tot = sub;
      $("#cart-empty").hidden = c.length > 0; $("#cart-wrap").hidden = c.length === 0;
      $("#cart-items").innerHTML = c.map(function (x) {
        return '<div class="citem" data-key="' + esc(x.key) + '"><div class="cth"><img src="' + x.img + '" alt=""></div><div><span class="badge">' + ({ product: "제작", course: "교육" }[x.kind] || "") + "</span><h3>" + esc(x.name) + '</h3><p class="co">' + esc(x.optName || "") + "</p></div>" +
          '<div class="cr"><b>' + won(x.price * x.qty) + "</b>" + ('<div class="qty"><button type="button" data-q="-1" aria-label="하나 빼기">' + ic("remove") + '</button><input value="' + x.qty + '" aria-label="수량" readonly><button type="button" data-q="1" aria-label="하나 더">' + ic("add") + "</button></div>") +
          '<button class="ibtn" type="button" data-del aria-label="' + esc(x.name) + ' 빼기">' + ic("delete") + "</button></div></div>";
      }).join("");
      $("#sum").innerHTML = "<div><dt>상품 금액</dt><dd>" + won(sub) + '</dd></div><div class="total"><dt>주문 금액</dt><dd>' + won(tot) + "</dd></div>";
      $("#pay-amt").textContent = won(tot); icons($("#cart-items"));
    };
    $("#cart-items").addEventListener("click", function (e) {
      var row = e.target.closest(".citem"); if (!row) return; var key = row.getAttribute("data-key"), c = cart.all();
      var q = e.target.closest("[data-q]"); if (q) { c.forEach(function (x) { if (x.key === key) x.qty = Math.max(1, Math.min(20, x.qty + parseInt(q.getAttribute("data-q"), 10))); }); cart.save(c); draw(); }
      if (e.target.closest("[data-del]")) { row.classList.add("out"); setTimeout(function () { cart.save(c.filter(function (x) { return x.key !== key; })); draw(); }, 280); }
    });
    $("#pay-form").addEventListener("submit", function (e) {
      e.preventDefault(); var f = $("#pay-form"); if (!validate(f)) return;
      var c = cart.all(); if (!c.length) return;
      var amt = $("#pay-amt").textContent, payName = { card: "카드", bank: "계좌이체", easy: "간편결제" }[($("[name=pay]:checked") || {}).value] || "";
      var data = { kind: "order", name: f.elements.name.value, phone: f.elements.phone.value, email: f.elements.email.value, pay: payName, amount: amt, agree: "on",
        items: c.map(function (x) { return x.name + (x.optName ? " (" + x.optName + ")" : "") + " × " + x.qty + " = " + won(x.price * x.qty); }).join("\n") };
      var btn = $("#pay-btn"), old = btn.innerHTML; btn.disabled = true; btn.textContent = "보내는 중…";
      var gone = $(".send-fail", f); if (gone) gone.remove();
      send(data).then(function (r) {
        btn.disabled = false; btn.innerHTML = old; $("#pay-amt").textContent = amt;
        var list = store.get("st-inquiries", []); list.unshift({ at: Date.now(), kind: "order", data: data, sent: r.ok }); store.set("st-inquiries", list.slice(0, 50));
        if (!r.ok) { notSent(f, data, r.why); return; }
        var no = "ST" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + String(Math.floor(Math.random() * 9000) + 1000);
        var orders = store.get("st-orders", []);
        orders.unshift({ no: no, at: Date.now(), items: c, amount: amt, pay: payName, state: "요청 접수" });
        store.set("st-orders", orders); cart.save([]);
        $("#cart-main").innerHTML = '<div class="box" style="text-align:center;max-width:640px;margin:0 auto"><div class="done-mark"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h1 class="h-lg">주문 요청을 보냈습니다</h1><p class="text-sub" style="margin:10px 0 6px">요청 번호 <b>' + no + "</b> · 주문 금액 " + esc(amt) + '</p><p class="text-sub body-sm">아직 결제되지 않았습니다. 담당자가 남겨 주신 연락처로 연락드려 내용과 결제 방법을 안내합니다.</p><div class="hero-cta" style="justify-content:center;margin-top:18px"><a class="btn btn-primary" href="/my?tab=orders">요청 내역 보기</a><a class="btn" href="/">처음으로</a></div></div>';
        scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
      });
    });
    draw();
  };

  PAGES.campus = function () {
    $("#courses").innerHTML = D.courses.map(function (c, i) {
      return '<div class="pcard" data-reveal style="--d:' + i + '"><div class="thumb" style="background:linear-gradient(160deg,#D9F5F0,var(--soft))"><img src="' + D.IMG + 'campus-ai.webp?v=8bb19974" alt="" loading="lazy"><span class="badge' + (c.best ? " point" : "") + '">' + esc(c.level) + "</span>" + (pct(c.price, c.list) ? '<span class="disc">' + pct(c.price, c.list) + "%</span>" : "") + '</div><div class="body"><h3>' + esc(c.name) + '</h3><p class="sub">' + esc(c.hours) + '</p><p class="body-sm text-sub">' + esc(c.desc) + '</p><div class="prices"><s>' + won(c.list) + "</s><b>" + won(c.price) + '</b></div><button class="btn btn-block" type="button" data-add-course="' + c.id + '" style="margin-top:8px">' + ic("shopping_cart") + " 수강 신청</button></div></div>";
    }).join("");
  };

  PAGES.my = function () {
    /* 이 기기에만 저장한 기록(이름 · 장바구니 · 요청 · 신청서 사본 · 저장한 분석 · 사용 횟수)을 한 번에 지운다. 화면 밝기 설정은 남긴다 */
    var wipe = $("#wipe");
    if (wipe) wipe.addEventListener("click", function () {
      openModal('<h2 class="h-md">이 기기의 기록을 지울까요?</h2><p class="text-sub" style="margin:8px 0 18px">이름, 장바구니, 주문 요청, 보낸 신청서 사본, 저장한 분석, 도구 사용 횟수가 이 브라우저에서 지워집니다. 이미 접수된 신청서는 취소되지 않습니다.</p><div class="hero-cta"><button class="btn btn-primary" type="button" id="wipe-yes">지우기</button><button class="btn" type="button" data-close-modal>그만두기</button></div>');
      $("#wipe-yes").addEventListener("click", function () {
        ["st-user", "st-cart", "st-coupon", "st-orders", "st-inquiries", "st-saved", "st-usage", "st-my-listings", "st-together", "st-price"].forEach(function (k) { try { localStorage.removeItem(k); } catch (e) {} });
        try { sessionStorage.clear(); } catch (e) {}
        location.href = "/";
      });
    });
    var u = store.get("st-user", null);
    if (!u) { $("#my-guest").hidden = false; $("#my-main").hidden = true; return; }
    $("#my-name").textContent = u.name;
    var orders = store.get("st-orders", []), mine = store.get("st-my-listings", []), saved = store.get("st-saved", []), inq = store.get("st-inquiries", []);
    var U = store.get("st-usage", {}), today = new Date().toISOString().slice(0, 10), used = Object.keys(U).filter(function (k) { return k.indexOf(today) === 0; }).reduce(function (s, k) { return s + U[k]; }, 0);
    $("#my-saved-n").textContent = saved.length; $("#my-orders-n").textContent = orders.length; $("#my-listings-n").textContent = mine.length; $("#my-used").textContent = used;
    var ring = $("#my-ring"), lim = 20; ring.setAttribute("data-label", used + "회"); setTimeout(function () { ring.style.setProperty("--p", Math.min(100, used / lim * 100)); }, 200);
    $("#tab-listings-body").innerHTML = mine.length ? '<div class="grid g3">' + mine.map(R.listing).join("") + "</div>" : '<p class="empty">아직 접수한 매물이 없습니다. <a class="more" href="/listing">매물 접수하기</a></p>';
    $("#tab-orders-body").innerHTML = orders.length ? '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>요청 번호</th><th>날짜</th><th>내용</th><th>금액</th><th>상태</th></tr></thead><tbody>' + orders.map(function (o) { return "<tr><td>" + esc(o.no) + "</td><td>" + new Date(o.at).toLocaleDateString("ko-KR") + "</td><td>" + esc(o.items.map(function (x) { return x.name; }).join(", ")) + "</td><td><b>" + esc(o.amount) + "</b></td><td>" + esc(o.state || "예전 체험 기록") + "</td></tr>"; }).join("") + '</tbody></table></div><p class="body-sm text-muted" style="margin-top:10px">결제 전 요청 기록입니다. 이 기기에만 저장되며, 진행 상황은 담당자 연락으로 안내합니다.</p>' : '<p class="empty">주문 요청 내역이 없습니다. <a class="more" href="/marketing">제작 상품 보기</a></p>';
    $("#tab-saved-body").innerHTML = saved.length ? '<ul class="tlist">' + saved.map(function (s) { return "<li>" + ic("bookmark") + "<span><b>" + esc(s.tool) + "</b> · " + esc(s.text) + "…</span></li>"; }).join("") + "</ul>" : '<p class="empty">저장한 AI 분석 결과가 없습니다. <a class="more" href="/ai">AI 도구 쓰기</a></p>';
    $("#tab-inq-body").innerHTML = inq.length ? '<ul class="tlist">' + inq.map(function (s) { return "<li>" + ic("description") + "<span>" + new Date(s.at).toLocaleString("ko-KR") + " · " + esc(KIND_NAME[s.kind] || s.kind) + (s.sent ? " · 접수됨" : " · 전달되지 않음(이 기기에만 저장)") + "</span></li>"; }).join("") + "</ul>" : '<p class="empty">보낸 신청서가 없습니다.</p>';
    var tabs = $$(".side-menu [role=tab]"), show = function (id) { tabs.forEach(function (t) { t.setAttribute("aria-selected", t.getAttribute("aria-controls") === id); }); $$(".my-pane").forEach(function (p) { p.hidden = p.id !== id; }); icons(); motion(); };
    tabs.forEach(function (t) { t.addEventListener("click", function () { show(t.getAttribute("aria-controls")); }); });
    var want = qs("tab"); if (want && $("#tab-" + want)) show("tab-" + want);
    $("#logout").addEventListener("click", function () { store.set("st-user", null); location.href = "/"; });
  };

  // 가입 뒤 갈 곳은 우리 사이트 안과 서울 실거래 시세 사이트만 받는다(다른 사이트로 보내는 가짜 링크를 막는다)
  var PRICE_SITE = "https://seoul-actual-transaction-price-data-silk.vercel.app";   // buyer.js 의 PRICE 와 같은 곳
  function nextUrl() {
    try { var u = new URL(qs("next") || "/my", location.origin); if (u.origin === location.origin || u.origin === PRICE_SITE) return u.href; } catch (e) {}
    return "/my";
  }
  PAGES.login = function () {
    var next = nextUrl(), sub = $(".login-card .text-sub");
    if (sub && next.indexOf(PRICE_SITE + "/") === 0) sub.textContent = "시작하면 서울 실거래 시세 지도가 바로 열립니다";
    /* 체험용: 실제 인증이 없다. 이름(별명)만 이 기기에 저장하고, 비밀번호 · 이메일은 받지 않는다.
       data-sns 버튼은 인증 연결 전까지 같은 체험 입장으로 동작한다(화면에 "연결 전"이라고 적혀 있다). */
    var done = function (name) { name = String(name).trim().slice(0, 20) || "체험 회원"; store.set("st-user", { name: name }); toast(ic("check_circle") + " 반갑습니다, " + esc(name) + "님!"); setTimeout(function () { location.replace(next); }, 700); };
    $$("[data-sns]").forEach(function (b) { b.addEventListener("click", function () { done(b.getAttribute("data-sns") + " 체험 회원"); }); });
    $("#login-form").addEventListener("submit", function (e) { e.preventDefault(); if (!validate(e.target)) return; done($("#l-name").value); });
  };

  function confetti() {
    if (reduce) return; var box = document.createElement("div"); box.className = "confetti"; var cols = ["#4D4DCE", "#FFC53D", "#A39BFF", "#70D6C6", "#FF8073"];
    for (var i = 0; i < 60; i++) { var c = document.createElement("i"); c.style.left = Math.random() * 100 + "%"; c.style.background = cols[i % cols.length]; c.style.animationDelay = Math.random() * .6 + "s"; c.style.animationDuration = 1.8 + Math.random() * 1.4 + "s"; box.appendChild(c); }
    document.body.appendChild(box); setTimeout(function () { box.remove(); }, 3600);
  }

  /* ---------- 시작 ---------- */
  document.documentElement.classList.remove("no-js");
  var page = document.body.getAttribute("data-page");
  try { if (PAGES[page]) PAGES[page](); } catch (err) { if (window.console) console.error(err); }
  icons(); theme(); header(); splitWords(); motion(); glow(); stepsProgress(); cart.paint(false); bindInquiry();
  window.ST = { cart: cart, toast: toast, icons: icons, render: R, data: D };
})();
