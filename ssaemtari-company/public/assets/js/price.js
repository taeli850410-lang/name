/* 서울 실거래 시세 (/price)
   /api/seoul-price 에서 자치구 · 유형별 단지 시세(kind=trade), 전세(kind=rent), 정비사업(kind=cleanup)을 받아 그린다.
   금액 단위는 서버와 같이 '만원'. */
(function () {
  "use strict";
  var GU = [
    ["11680", "강남구"], ["11740", "강동구"], ["11305", "강북구"], ["11500", "강서구"], ["11620", "관악구"],
    ["11215", "광진구"], ["11530", "구로구"], ["11545", "금천구"], ["11350", "노원구"], ["11320", "도봉구"],
    ["11230", "동대문구"], ["11590", "동작구"], ["11440", "마포구"], ["11410", "서대문구"], ["11650", "서초구"],
    ["11200", "성동구"], ["11290", "성북구"], ["11710", "송파구"], ["11470", "양천구"], ["11560", "영등포구"],
    ["11170", "용산구"], ["11380", "은평구"], ["11110", "종로구"], ["11140", "중구"], ["11260", "중랑구"],
  ];
  var GU_NAME = {}; GU.forEach(function (g) { GU_NAME[g[0]] = g[1]; });
  var TYPES = ["아파트", "오피스텔", "연립다세대", "단독다가구"];
  var ENDED = /조합해산|조합청산|청산|이전고시|준공/;
  var PAGE = 50;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var icons = function (el) { if (window.ST && window.ST.icons) window.ST.icons(el); };

  /* ---------- 상태 ---------- */
  var params = new URLSearchParams(location.search);
  var saved = {}; try { saved = JSON.parse(localStorage.getItem("st-price") || "{}"); } catch (e) {}
  var state = {
    gu: GU_NAME[params.get("gu")] ? params.get("gu") : (GU_NAME[saved.gu] ? saved.gu : "11650"),
    type: TYPES.indexOf(params.get("type")) >= 0 ? params.get("type") : (TYPES.indexOf(saved.type) >= 0 ? saved.type : "아파트"),
    sort: "price", q: "", only: false, shown: PAGE,
  };
  var cache = {}; // "trade|11650|아파트" → Promise
  var cur = { trade: null, rent: null, cleanup: null, stageIdx: null, token: 0, sample: false };
  var PRICE_MAP = "https://seoul-actual-transaction-price-data-silk.vercel.app/";   // 실제 자료가 붙어 있는 시세 지도(buyer.js 의 PRICE 와 같은 곳)

  /* ---------- 예시 자료 ----------
     서버에 서울시 인증키가 없을 때(NO_KEY)만 쓴다. 화면이 어떻게 보이는지 보여 주려는 꾸민 숫자이고,
     실제 단지 · 지번 · 거래가 아니다. 이름은 「예시 단지 A」, 동은 「예시동」, 지번은 비워 실제처럼 보이지 않게 한다.
     화면 맨 위 안내 줄과 표 · 상세의 「예시」 꼬리표를 지우지 말 것. */
  function sampleTrade(type) {
    var now = new Date(), months = [], i;
    for (i = 11; i >= 0; i--) { var d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push(String(d.getFullYear()) + String(d.getMonth() + 1).padStart(2, "0")); }
    var unit = { "아파트": 1, "오피스텔": 0.32, "연립다세대": 0.4, "단독다가구": 0.9 }[type] || 1;
    var seeds = [[84, 150000, 2.4, 18], [59, 118000, -1.1, 14], [114, 201000, 0.8, 9], [84, 132000, 3.6, 22], [74, 99000, null, 2], [59, 87000, -2.9, 11], [101, 164000, 1.5, 7], [84, 109000, 0, 16]];
    var items = seeds.map(function (sd, n) {
      var price = Math.round(sd[1] * unit / 100) * 100, cnt = sd[3], half = Math.round(cnt / 2);
      var series = months.map(function (m, k) { var c = (n + k) % 4 === 0 ? 0 : 1 + ((n * 3 + k) % 3); return [m, c ? Math.round(price * (0.97 + 0.005 * k) / 100) * 100 : null, c]; });
      var last = months[11 - (n % 3)] + String(10 + n).padStart(2, "0");
      return { id: "ex-" + n, name: "예시 단지 " + "ABCDEFGH"[n], dong: "예시동", jibun: "", bon: "", bu: "", lot: "ex-" + n, year: String(1998 + n * 3), area: sd[0], price: price, ppp: Math.round(price / (sd[0] / 3.3058)),
        chg: sd[2], nr: sd[2] == null ? 1 : half, np: sd[2] == null ? 0 : cnt - half, n: cnt, total: cnt + (n % 3) * 4, last: last, series: series,
        areas: [{ b: sd[0], med: price, n: cnt, last: last }, { b: sd[0] - 25 > 20 ? sd[0] - 25 : sd[0] + 25, med: Math.round(price * 0.78 / 100) * 100, n: (n % 3) * 4 || 3, last: months[10] + "15" }],
        trades: [0, 1, 2].map(function (k) { return { d: months[11 - k - (n % 2)] + String(8 + k * 7).padStart(2, "0"), a: sd[0], f: 5 + ((n + k) * 3) % 15, p: Math.round(price * (1 - 0.01 * k) / 100) * 100, x: k === 2 && n % 4 === 0 }; }) };
    });
    var used = items.reduce(function (a, it) { return a + it.total; }, 0), sorted = items.map(function (it) { return it.price; }).sort(function (a, b) { return a - b; });
    return { sample: true, items: items, complexes: items.length, used: used, cancelled: 0, medianPrice: (sorted[3] + sorted[4]) / 2, from: months[0] + "01", to: months[11] + "28" };
  }
  var EX = ' <span class="ex-tag">예시</span>';

  /* ---------- 숫자 ---------- */
  function won(v) {
    if (v == null || !isFinite(v)) return "–";
    if (v >= 10000) { var e = v / 10000; return (e >= 10 ? e.toFixed(1) : e.toFixed(2)).replace(/\.?0+$/, "") + "억"; }
    return Math.round(v).toLocaleString("ko-KR") + "만";
  }
  function chg(v, n1, n2) {
    if (v == null) return '<span class="pr-na" title="최근 6개월이나 그 전 6개월에 거래가 없어 비교하지 않음">–</span>';
    var t = (n1 != null ? "최근 6개월 " + n1 + "건 · 그 전 6개월 " + n2 + "건" : "");
    if (v > 0) return '<span class="pr-up" title="' + t + '">▲ ' + v.toFixed(1) + "%</span>";
    if (v < 0) return '<span class="pr-down" title="' + t + '">▼ ' + Math.abs(v).toFixed(1) + "%</span>";
    return '<span class="pr-flat" title="' + t + '">0.0%</span>';
  }
  function day(d) { return d ? d.slice(2, 4) + "." + d.slice(4, 6) + "." + d.slice(6, 8) : "–"; }
  function ym(m) { return m.slice(2, 4) + "." + m.slice(4, 6); }

  /* ---------- 서버 ---------- */
  function api(kind, gu, type) {
    var k = kind + "|" + gu + "|" + (type || "");
    if (!cache[k]) {
      var url = "/api/seoul-price?kind=" + kind + "&gu=" + gu + (type ? "&type=" + encodeURIComponent(type) : "");
      var ctrl = new AbortController(); var timer = setTimeout(function () { ctrl.abort(); }, 75000);
      cache[k] = fetch(url, { signal: ctrl.signal }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          clearTimeout(timer);
          if (!r.ok) { var err = new Error(j.error || ("HTTP " + r.status)); err.code = j.code; throw err; }
          return j;
        });
      }).catch(function (err) { clearTimeout(timer); delete cache[k]; if (err.name === "AbortError") err = new Error("응답이 너무 늦습니다"); throw err; });
    }
    return cache[k];
  }

  /* ---------- 정비사업 ↔ 단지 (대표지번 = 단지 지번) ---------- */
  function rankStage(c) { return (ENDED.test(c.stage) ? 2 : 0) + (c.pause ? 1 : 0); }
  function buildStageIdx(items) {
    var exact = {}, bon = {};
    (items || []).forEach(function (c) {
      if (!c.dong || !c.bon) return;
      var k1 = c.dong + "|" + c.bon + "|" + c.bu;
      if (!exact[k1] || rankStage(c) < rankStage(exact[k1])) exact[k1] = c;
      if (c.bu === "0") { var k2 = c.dong + "|" + c.bon; if (!bon[k2] || rankStage(c) < rankStage(bon[k2])) bon[k2] = c; }
    });
    return { exact: exact, bon: bon };
  }
  function stageOf(it) {
    if (!cur.stageIdx) return null;
    var e = cur.stageIdx.exact[it.dong + "|" + it.bon + "|" + it.bu];
    if (e) return { c: e, approx: false };
    var b = cur.stageIdx.bon[it.dong + "|" + it.bon];
    return b ? { c: b, approx: true } : null;
  }
  function stageTag(s) {
    if (!s) return "";
    var cls = "pr-stage" + (s.approx ? " is-approx" : "") + (s.c.pause ? " is-pause" : "");
    var title = s.c.kind + " · " + s.c.name + (s.approx ? " (본번만 일치)" : "") + (s.c.pause ? " · 일시중단" : "");
    return '<span class="' + cls + '" title="' + esc(title) + '">' + esc(s.c.stage || s.c.kind) + "</span>";
  }

  /* ---------- 전세 ---------- */
  function jeonseOf(it) {
    var lots = cur.rent && cur.rent.lots; if (!lots) return null;
    var lot = lots[it.lot]; if (!lot) return null;
    var v = lot[it.area] || lot[it.area - 1] || lot[it.area + 1];
    return v ? { med: v[0], n: v[1], ratio: v[0] / it.price } : null;
  }
  function ratioCell(it) {
    if (state.type !== "아파트" && state.type !== "오피스텔") return "–";
    if (!cur.rent) return '<span class="pr-na">…</span>';
    var j = jeonseOf(it);
    return j ? Math.round(j.ratio * 100) + "%" : '<span class="pr-na">–</span>';
  }

  /* ---------- 그리기 ---------- */
  function renderControls() {
    $("#pr-gu").innerHTML = GU.map(function (g) {
      return '<button type="button" class="pr-chip" role="radio" data-gu="' + g[0] + '" aria-checked="' + (g[0] === state.gu) + '">' + g[1] + "</button>";
    }).join("");
    $("#pr-types").innerHTML = TYPES.map(function (t) {
      return '<button type="button" class="pr-chip" role="radio" data-type="' + t + '" aria-checked="' + (t === state.type) + '">' + t + "</button>";
    }).join("");
  }
  function setStatus(html) { var el = $("#pr-status"); el.innerHTML = html || ""; icons(el); }

  function filtered() {
    var t = cur.trade; if (!t) return [];
    var q = state.q.trim().toLowerCase();
    var list = t.items.filter(function (it) {
      if (q && (it.name + " " + it.dong).toLowerCase().indexOf(q) < 0) return false;
      if (state.only) { var s = stageOf(it); if (!s || ENDED.test(s.c.stage)) return false; }
      return true;
    });
    var by = {
      price: function (a, b) { return b.price - a.price; },
      ppp: function (a, b) { return b.ppp - a.ppp; },
      n: function (a, b) { return b.total - a.total || b.price - a.price; },
      up: function (a, b) { return (b.chg == null ? -1e9 : b.chg) - (a.chg == null ? -1e9 : a.chg); },
      down: function (a, b) { return (a.chg == null ? 1e9 : a.chg) - (b.chg == null ? 1e9 : b.chg); },
      last: function (a, b) { return a.last < b.last ? 1 : a.last > b.last ? -1 : b.price - a.price; },
      year: function (a, b) { return (Number(b.year) || 0) - (Number(a.year) || 0) || b.price - a.price; },
    }[state.sort];
    return list.slice().sort(by);
  }

  function renderSummary() {
    var t = cur.trade, el = $("#pr-summary");
    if (!t) { el.innerHTML = ""; return; }
    var c = cur.cleanup;
    var active = c ? c.items.filter(function (x) { return !ENDED.test(x.stage); }).length : null;
    var matched = c ? t.items.filter(function (it) { var s = stageOf(it); return s && !ENDED.test(s.c.stage); }).length : null;
    el.innerHTML =
      kpi((state.type === "아파트" ? "단지" : "건물") + " 수", t.complexes.toLocaleString("ko-KR") + "곳", "최근 12개월 거래가 있는 곳") +
      kpi("12개월 거래", t.used.toLocaleString("ko-KR") + "건", cur.sample ? "꾸민 예시 숫자" : "해제(취소) " + t.cancelled.toLocaleString("ko-KR") + "건 제외") +
      kpi("시세 중간값", won(t.medianPrice), "단지별 대표면적 시세의 가운데 값") +
      kpi("정비사업 사업장", cur.sample ? "–" : c ? active + "곳" : (cur.cleanupErr ? "–" : "…"), cur.sample ? "예시 화면에서는 붙이지 않습니다" : c ? "진행 중 · 지번 일치 단지 " + matched + "곳" : (cur.cleanupErr ? "정보몽땅을 읽지 못했습니다" : "정보몽땅 읽는 중"));
  }
  function kpi(label, value, small) { return '<div class="pr-kpi"><span>' + label + (cur.sample ? EX : "") + "</span><b>" + value + "</b><small>" + small + "</small></div>"; }

  function renderList() {
    var el = $("#pr-list"), more = $("#pr-more");
    if (!cur.trade) { el.innerHTML = ""; more.hidden = true; return; }
    var list = filtered();
    if (!list.length) {
      el.innerHTML = '<div class="pr-empty">' + (cur.trade.items.length ? "조건에 맞는 단지가 없습니다." : "최근 12개월 동안 신고된 " + esc(state.type) + " 거래가 없습니다.") + "</div>";
      more.hidden = true; return;
    }
    var rows = list.slice(0, state.shown).map(function (it, i) {
      var low = it.n < 3 ? ' <span class="pr-low">표본 ' + it.n + "건</span>" : "";
      return '<tr tabindex="0" data-id="' + esc(it.id) + '">' +
        '<td class="pr-rank">' + (i + 1) + "</td>" +
        '<td class="pr-name"><b>' + esc(it.name || "(이름 없음)") + (cur.sample ? EX : "") + "</b><small>" + esc(it.dong) + " " + esc(it.jibun) + (it.year ? " · " + esc(it.year) + "년" : "") + "</small></td>" +
        '<td data-label="대표" data-m="row">' + it.area + "㎡</td>" +
        '<td class="pr-price">' + won(it.price) + low + "</td>" +
        '<td data-label="평당">' + won(it.ppp) + "</td>" +
        '<td data-label="6개월">' + chg(it.chg, it.nr, it.np) + "</td>" +
        '<td data-label="거래">' + it.n + (it.total > it.n ? '<small class="pr-low">/' + it.total + "</small>" : "") + "건</td>" +
        '<td data-label="최근">' + day(it.last) + "</td>" +
        '<td data-label="전세가율">' + ratioCell(it) + "</td>" +
        "<td>" + (stageTag(stageOf(it)) || '<span class="pr-na" data-m="hide">–</span>') + "</td>" +
        "</tr>";
    }).join("");
    el.innerHTML = '<table class="pr-table"><thead><tr><th>#</th><th>단지 · 건물</th><th>대표면적</th><th>시세<br><small>12개월 중간값</small></th><th>평당가<br><small>전용</small></th><th>6개월 등락</th><th>거래<br><small>대표/전체</small></th><th>최근 거래</th><th>전세가율</th><th>정비사업</th></tr></thead><tbody>' + rows + "</tbody></table>";
    more.hidden = list.length <= state.shown;
    $("span:last-child", more).textContent = "더 보기 (" + Math.min(PAGE, list.length - state.shown) + "곳 더 · 전체 " + list.length + "곳)";
  }

  /* ---------- 불러오기 ---------- */
  function load() {
    var token = ++cur.token, gu = state.gu, type = state.type;
    cur.trade = null; cur.rent = null; cur.cleanup = null; cur.stageIdx = null; cur.cleanupErr = false; cur.sample = false; state.shown = PAGE;
    renderSummary(); renderList();
    try { localStorage.setItem("st-price", JSON.stringify({ gu: gu, type: type })); } catch (e) {}
    var u = new URL(location.href); u.searchParams.set("gu", gu); u.searchParams.set("type", type); history.replaceState(null, "", u);
    setStatus('<div class="pr-wait"><span class="pr-spin" aria-hidden="true"></span><span>' + GU_NAME[gu] + " " + type + " 실거래를 서울시에서 받는 중… 처음 여는 구는 10~30초 걸릴 수 있습니다.</span></div>");

    api("cleanup", gu).then(function (c) {
      if (token !== cur.token) return;
      cur.cleanup = c; cur.stageIdx = buildStageIdx(c.items); renderSummary(); renderList();
    }).catch(function () { if (token !== cur.token) return; cur.cleanupErr = true; renderSummary(); });

    api("trade", gu, type).then(function (t) {
      if (token !== cur.token) return;
      cur.trade = t;
      setStatus('<span class="text-muted">' + GU_NAME[gu] + " · " + type + " · 계약일 " + day(t.from) + " ~ " + day(t.to) + " · 매일 갱신되는 신고 자료(이번 달 · 지난달은 아직 덜 들어옴)</span>");
      renderSummary(); renderList();
      if (type === "아파트" || type === "오피스텔") {
        api("rent", gu, type).then(function (r) { if (token !== cur.token) return; cur.rent = r; renderList(); })
          .catch(function () { if (token !== cur.token) return; cur.rent = { lots: {} }; renderList(); });
      }
    }).catch(function (err) {
      if (token !== cur.token) return;
      if (err.code === "NO_KEY") {
        /* 서울시 자료에 아직 연결되지 않은 서버: 방문자에게 관리자용 말을 보여 주지 않고, 꾸민 예시로 화면을 보여 준다 */
        cur.sample = true; cur.trade = sampleTrade(type); cur.rent = { lots: {} }; cur.cleanupErr = true;
        setStatus('<div class="pr-sample" role="note"><span class="ms" aria-hidden="true">info</span><span><b>예시 화면입니다 — 실제 시세가 아닙니다.</b> 지금은 서울시 실거래 자료에 연결되어 있지 않아, 화면이 어떻게 보이는지 꾸민 숫자로 보여 드립니다. 단지 이름 · 가격 · 거래 건수는 모두 예시입니다.</span><a class="btn btn-sm btn-primary" href="' + PRICE_MAP + '" target="_blank" rel="noopener">실제 시세 지도 열기<span class="ms" aria-hidden="true">open_in_new</span></a></div>');
        renderSummary(); renderList(); return;
      }
      var msg = "자료를 받지 못했습니다. 잠시 뒤 다시 시도해 주세요." + (err.message ? " (" + esc(err.message) + ")" : "");
      setStatus('<div class="pr-err"><span class="ms" aria-hidden="true">warning</span><span>' + msg + '</span><button class="btn btn-sm" type="button" id="pr-retry"><span class="ms" aria-hidden="true">refresh</span>다시 시도</button></div>');
    });
  }

  /* ---------- 단지 상세 ---------- */
  var sheet = $("#pr-sheet"), lastRow = null;
  function chart(series) {
    var pts = series.filter(function (s) { return s[1] != null; });
    if (pts.length < 2) return '<p class="pr-note">월별로 나눠 보기에는 거래가 적습니다.</p>';
    var W = 520, H = 210, L = 54, R = 12, T = 14, B = 46;
    var vals = pts.map(function (s) { return s[1]; });
    var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
    var pad = Math.max((hi - lo) * 0.15, hi * 0.02); lo -= pad; hi += pad;
    var maxN = Math.max.apply(null, series.map(function (s) { return s[2]; })) || 1;
    var x = function (i) { return L + (W - L - R) * (i / (series.length - 1)); };
    var y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    var grid = [0, 0.5, 1].map(function (f) { var v = lo + (hi - lo) * f; return '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="ax" x="' + (L - 6) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + won(v) + "</text>"; }).join("");
    var bars = series.map(function (s, i) { var h = 22 * (s[2] / maxN); return s[2] ? '<rect class="bar" x="' + (x(i) - 5) + '" y="' + (H - B + 26 - h) + '" width="10" height="' + h + '"><title>' + ym(s[0]) + " " + s[2] + "건</title></rect>" : ""; }).join("");
    var d = "", started = false;
    series.forEach(function (s, i) { if (s[1] == null) return; d += (started ? "L" : "M") + x(i).toFixed(1) + " " + y(s[1]).toFixed(1); started = true; });
    var dots = series.map(function (s, i) { return s[1] == null ? "" : '<circle class="pt" r="4" cx="' + x(i) + '" cy="' + y(s[1]) + '"><title>' + ym(s[0]) + " " + won(s[1]) + " (" + s[2] + "건)</title></circle>"; }).join("");
    var labels = [0, Math.floor((series.length - 1) / 2), series.length - 1].map(function (i) { return '<text class="ax" x="' + x(i) + '" y="' + (H - 4) + '" text-anchor="middle">' + ym(series[i][0]) + "</text>"; }).join("");
    return '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="월별 거래가 중간값과 거래 건수">' + grid + bars + '<path class="ln" d="' + d + '"/>' + dots + labels + "</svg>";
  }
  function openSheet(id, row) {
    var it = cur.trade && cur.trade.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    lastRow = row;
    var s = stageOf(it), j = jeonseOf(it), guName = GU_NAME[state.gu];
    var addr = cur.sample ? "꾸민 예시 자료 — 실제 단지 · 주소 · 거래가 아닙니다" : "서울 " + guName + " " + it.dong + " " + it.jibun;
    var html = '<div><h2 id="pr-sheet-title">' + esc(it.name || "(이름 없음)") + (cur.sample ? EX : "") + '</h2><p class="pr-sub">' + esc(addr) + (it.year && !cur.sample ? " · " + esc(it.year) + "년 준공" : "") + " · " + esc(state.type) + "</p></div>";
    html += '<div class="pr-kpis">' +
      kpi("시세 · 대표 " + it.area + "㎡", won(it.price), "12개월 " + it.n + "건 중간값" + (it.n < 3 ? " · 표본 적음" : "")) +
      kpi("6개월 등락", chg(it.chg), "최근 6개월 " + it.nr + "건 · 그 전 " + it.np + "건") +
      kpi("평당가(전용)", won(it.ppp), "시세 ÷ (" + it.area + "㎡ ÷ 3.3058)") +
      kpi("전세가율", (state.type === "아파트" || state.type === "오피스텔") ? (j ? Math.round(j.ratio * 100) + "%" : (cur.rent ? "–" : "…")) : "–", j ? "전세 중간값 " + won(j.med) + " · " + j.n + "건" : "같은 면적 전세 거래 없음") +
      "</div>";
    if (s) {
      html += '<div class="pr-box"><h3>정비사업 ' + stageTag(s) + "</h3><p><b>" + esc(s.c.name) + "</b><br>" + esc(s.c.kind) + " · 대표지번 " + esc(s.c.jibun) + (s.c.pause ? " · 정보몽땅 운영 일시중단" : "") + "</p>" +
        (s.approx ? '<p class="pr-note">대표지번의 본번만 단지 지번과 같습니다. 같은 사업장인지 확인하세요.</p>' : "") +
        '<p class="pr-note">진행단계는 정보몽땅에 올라온 내용 기준입니다.</p></div>';
    }
    if (it.series) html += '<div class="pr-box pr-chart"><h3>월별 거래가 중간값 · 대표 ' + it.area + "㎡</h3>" + chart(it.series) + '<p class="pr-note">막대는 그 달 거래 건수. 이번 달 · 지난달은 신고 기한(30일) 때문에 아직 덜 들어왔습니다.</p></div>';
    if (it.areas && it.areas.length > 1) {
      html += '<div class="pr-box"><h3>면적별 시세 (12개월)</h3><table class="pr-mini"><thead><tr><th>전용</th><th>시세(중간값)</th><th>거래</th><th>최근 거래</th></tr></thead><tbody>' +
        it.areas.map(function (a) { return "<tr><td>" + a.b + "㎡" + (a.b === it.area ? " · 대표" : "") + "</td><td>" + won(a.med) + "</td><td>" + a.n + "건</td><td>" + day(a.last) + "</td></tr>"; }).join("") + "</tbody></table></div>";
    }
    html += '<div class="pr-box"><h3>최근 거래</h3><table class="pr-mini"><thead><tr><th>계약일</th><th>전용</th><th>층</th><th>금액</th></tr></thead><tbody>' +
      it.trades.map(function (t) { return "<tr><td>" + day(t.d) + (t.x ? ' <span class="pr-low">직거래</span>' : "") + "</td><td>" + t.a + "㎡</td><td>" + (t.f == null ? "–" : t.f) + "</td><td>" + won(t.p) + "</td></tr>"; }).join("") +
      "</tbody></table>" + (it.total > it.trades.length ? '<p class="pr-note">12개월 거래 ' + it.total + "건 중 최근 " + it.trades.length + "건</p>" : "") + "</div>";
    if (cur.sample) html += '<div class="pr-links"><a class="btn btn-sm btn-primary" target="_blank" rel="noopener" href="' + PRICE_MAP + '"><span class="ms" aria-hidden="true">open_in_new</span>실제 시세 지도 열기</a><a class="btn btn-sm" href="/consulting/"><span class="ms" aria-hidden="true">sms</span>상담 안내 보기</a></div>';
    else html += '<div class="pr-links">' +
      '<a class="btn btn-sm" target="_blank" rel="noopener" href="https://map.kakao.com/?q=' + encodeURIComponent(addr) + '"><span class="ms" aria-hidden="true">map</span>카카오맵</a>' +
      '<a class="btn btn-sm" target="_blank" rel="noopener" href="https://map.naver.com/p/search/' + encodeURIComponent(addr) + '"><span class="ms" aria-hidden="true">location_on</span>네이버 지도</a>' +
      (s ? '<a class="btn btn-sm" target="_blank" rel="noopener" href="https://cleanup.seoul.go.kr/cleanup/bsnssttus/lscrMainIndx.do"><span class="ms" aria-hidden="true">open_in_new</span>정보몽땅</a>' : "") +
      '<a class="btn btn-sm btn-primary" href="/consulting/"><span class="ms" aria-hidden="true">sms</span>이 단지 상담하기</a>' +
      "</div>";
    html += cur.sample ? '<p class="pr-note">이 화면의 이름 · 금액 · 날짜 · 건수는 모두 꾸민 예시입니다. 실제 자료가 연결되면 서울 열린데이터광장 실거래가 · 전월세가 정보로 바뀝니다.</p>' : '<p class="pr-note">출처: 서울 열린데이터광장 부동산 실거래가 · 전월세가 정보(공공누리 제1유형)' + (s ? ", 정비사업 정보몽땅" : "") + ". 해제(취소)된 거래는 뺐습니다. 참고 자료이며 거래 전에는 등기부 · 대장 · 현장 확인이 필요합니다.</p>";
    $("#pr-sheet-body").innerHTML = html;
    icons(sheet);
    if (sheet.showModal) sheet.showModal(); else sheet.setAttribute("open", "");
  }
  function closeSheet() { if (sheet.close) sheet.close(); else sheet.removeAttribute("open"); }
  sheet.addEventListener("close", function () { if (lastRow && document.body.contains(lastRow)) lastRow.focus(); });
  sheet.addEventListener("click", function (e) { if (e.target === sheet || e.target.closest("[data-close-sheet]")) closeSheet(); });

  /* ---------- 이벤트 ---------- */
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-gu]"); if (g) { if (g.dataset.gu !== state.gu) { state.gu = g.dataset.gu; renderControls(); load(); } return; }
    var t = e.target.closest("[data-type]"); if (t) { if (t.dataset.type !== state.type) { state.type = t.dataset.type; renderControls(); load(); } return; }
    if (e.target.closest("#pr-retry")) { load(); return; }
    if (e.target.closest("#pr-more")) { state.shown += PAGE; renderList(); return; }
    var row = e.target.closest(".pr-table tbody tr"); if (row) openSheet(row.dataset.id, row);
  });
  document.addEventListener("keydown", function (e) {
    var row = e.target.closest && e.target.closest(".pr-table tbody tr");
    if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openSheet(row.dataset.id, row); }
    var chip = e.target.closest && e.target.closest('[role="radio"]');
    if (chip && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      var sib = e.key === "ArrowRight" ? chip.nextElementSibling : chip.previousElementSibling;
      if (sib) { sib.focus(); sib.click(); e.preventDefault(); }
    }
  });
  var qTimer;
  $("#pr-q").addEventListener("input", function (e) { clearTimeout(qTimer); qTimer = setTimeout(function () { state.q = e.target.value; state.shown = PAGE; renderList(); }, 150); });
  $("#pr-sort").addEventListener("change", function (e) { state.sort = e.target.value; state.shown = PAGE; renderList(); });
  $("#pr-only").addEventListener("change", function (e) { state.only = e.target.checked; state.shown = PAGE; renderList(); });

  renderControls();
  load();
})();
