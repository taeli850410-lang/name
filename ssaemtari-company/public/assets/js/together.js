/* =====================================================================
   함께 쓰는 곳 — 계약 함께 체크
   쓰는 곳: 메인 맨 아래(#together, 한 단계씩) · /checklist (모든 단계와 설명)
   - 체크한 것은 이 기기(localStorage st-together)에만 저장한다. 이름 · 주소 · 금액은 받지 않는다.
   - 보내기 주소: /checklist#rent=a1-a2 처럼 # 뒤에 체크한 번호만 붙인다(# 뒤는 서버로 가지 않는다).
   - 항목 번호(a1 …)는 이미 보낸 링크가 쓰므로 바꾸거나 다시 쓰지 않는다. 새 항목은 새 번호로 붙인다.
   - 기한 · 서류는 법령과 공공기관 안내로 확인했다(2026-12-14). 근거: /checklist 맨 아래 목록. 법이 바뀌면 함께 고친다.
   ===================================================================== */
(function () {
  "use strict";

  /* 카카오톡 오픈채팅방 주소. 비어 있으면 이야기방 카드를 감춘다. 예: "https://open.kakao.com/o/..." */
  var CHAT_URL = "";

  var WHO = { b: "사는 분", s: "파는 분", t: "세 얻는 분", l: "세 놓는 분", a: "중개사" };
  var TYPES = { sale: "매매", rent: "전월세" };
  var ROLES = { sale: ["b", "s", "a"], rent: ["t", "l", "a"] };
  var SITE = {
    iros: ["인터넷등기소", "https://www.iros.go.kr"], eais: ["세움터", "https://www.eais.go.kr"], eum: ["토지이음", "https://www.eum.go.kr"],
    rt: ["국토교통부 실거래가", "https://rt.molit.go.kr"], rtms: ["부동산거래관리시스템", "https://rtms.molit.go.kr"], gov: ["정부24", "https://www.gov.kr"],
    wetax: ["위택스", "https://www.wetax.go.kr"], hometax: ["홈택스", "https://www.hometax.go.kr"], hug: ["주택도시보증공사", "https://www.khug.or.kr"]
  };

  /* 항목: [번호, 할 일, 챙길 사람, 설명, 기한, 바로가기] */
  var LIST = {
    sale: [
      { name: "계약 전", items: [
        ["a1", "등기부등본에서 소유자와 빚 확인하기", "ba", "소유자 이름과 근저당 · 가압류 · 신탁이 있는지 봅니다.", "", "iros"],
        ["a2", "건축물대장 떼어 보기", "ba", "면적과 용도가 실제와 같은지, 위반건축물 표시가 있는지 봅니다.", "", "eais"],
        ["a3", "토지거래허가구역인지 확인하기", "bsa", "허가구역이면 시 · 군 · 구청 허가를 먼저 받아야 합니다. 구역은 자주 바뀌니 계약 직전에 다시 봅니다.", "", "eum"],
        ["a4", "최근 실거래 가격 비교하기", "bs", "같은 단지나 가까운 곳에서 면적과 층이 비슷한 거래를 봅니다.", "", "rt"],
        ["a5", "세금이 얼마쯤인지 알아보기", "bs", "사는 분은 취득세, 파는 분은 양도소득세입니다. 계약하기 전에 세무서나 세무사에게 물어봅니다."],
        ["a6", "이사 날짜와 두고 갈 물건 맞추기", "bs", "잔금일, 이사 날짜, 에어컨 · 붙박이장처럼 두고 갈 물건을 적어 둡니다."]
      ] },
      { name: "계약일", items: [
        ["b1", "신분증으로 계약 상대 확인하기", "bsa", "등기부의 소유자와 같은 사람인지 봅니다. 대리인이 나오면 위임장과 인감증명서를 보고 소유자와 직접 통화합니다."],
        ["b2", "확인 · 설명서와 공제증서 사본 받기", "bsa", "중개사가 집의 상태와 권리를 설명하고 서류로 건네줍니다."],
        ["b3", "계약금은 소유자 이름 통장으로 보내기", "b", "보낸 기록은 거래신고 때 낼 수 있으니 지우지 않습니다."],
        ["b4", "합의한 내용을 특약에 적기", "bsa", "잔금일, 고쳐 줄 곳, 두고 갈 물건, 대출이 안 될 때 어떻게 할지를 글로 남깁니다."],
        ["b5", "부동산 거래신고하기", "abs", "중개사가 계약서를 썼으면 중개사가 신고합니다. 직접 거래했으면 사는 분과 파는 분이 함께 신고합니다.", "계약일부터 30일 안", "rtms"],
        ["b6", "자금조달계획서를 내야 하는지 확인하기", "ba", "지역과 금액에 따라 냅니다. 내야 하면 거래신고 때 함께 준비합니다.", "", "rtms"]
      ] },
      { name: "잔금일", items: [
        ["c1", "잔금 보내기 전 등기부등본 다시 떼어 보기", "ba", "계약한 뒤에 새로 생긴 근저당이나 압류가 없는지 봅니다.", "", "iros"],
        ["c2", "집을 한 번 더 둘러보기", "bs", "누수, 고장, 두고 가기로 한 물건을 계약 때와 견주어 봅니다."],
        ["c3", "등기 넘기는 서류 준비하기", "s", "등기필증, 매도용 인감증명서, 주민등록초본이 기본입니다. 정확한 목록은 등기소나 법무사에게 확인합니다."],
        ["c4", "남은 대출과 근저당 정리하기", "sb", "대출을 갚고 근저당을 지우는 신청까지 들어갔는지 봅니다."],
        ["c5", "관리비 · 공과금 정산하기", "sba", "관리비, 전기 · 수도 · 가스 요금, 선수관리비를 날짜로 나눕니다."],
        ["c6", "열쇠와 비밀번호 주고받기", "sb", "공동현관, 우편함, 주차 등록까지 한 번에 넘깁니다."]
      ] },
      { name: "이사 뒤", items: [
        ["d1", "취득세 신고하고 내기", "b", "등기를 먼저 신청하면 등기 접수하는 날까지 내야 합니다.", "잔금일부터 60일 안", "wetax"],
        ["d2", "소유권 이전 등기 신청하기", "b", "보통 잔금 치르는 날 바로 신청합니다.", "잔금일부터 60일 안", "iros"],
        ["d3", "전입신고하기", "b", "주민센터나 정부24에서 합니다.", "이사한 날부터 14일 안", "gov"],
        ["d4", "양도소득세 신고하기", "s", "비과세에 해당하는지부터 세무서에 확인합니다.", "잔금 받은 달의 말일부터 2달 안", "hometax"],
        ["d5", "계약서와 영수증 모아 두기", "bsa", "수리비와 중개보수 영수증은 나중에 집을 팔 때 쓸 수 있습니다. 중개사는 확인 · 설명서를 3년 동안 보관합니다."]
      ] }
    ],
    rent: [
      { name: "계약 전", items: [
        ["a1", "등기부등본에서 집주인과 빚 확인하기", "ta", "집주인 이름과 근저당 · 압류 · 신탁이 있는지 봅니다.", "", "iros"],
        ["a2", "먼저 들어온 세입자의 보증금 확인하기", "tla", "다가구나 원룸 건물이면 꼭 봅니다. 집주인 동의를 받아 주민센터에서 확정일자 현황을 볼 수 있습니다."],
        ["a3", "집주인의 납세증명서 준비하기", "lt", "집주인은 계약할 때 확정일자 정보와 국세 · 지방세 납세증명서를 보여 줘야 합니다. 열람에 동의하는 것으로 대신할 수 있습니다.", "", "gov"],
        ["a4", "전세보증금 반환보증에 들 수 있는 집인지 알아보기", "tla", "보증금과 빚에 따라 안 되는 집이 있습니다. 조건과 심사 방법이 바뀌니 보증기관에 먼저 물어봅니다.", "", "hug"],
        ["a5", "주변 전월세 가격 비교하기", "tl", "같은 단지나 가까운 곳에서 비슷한 면적의 계약을 봅니다.", "", "rt"],
        ["a6", "고칠 곳과 남길 시설 맞추기", "tl", "도배, 보일러, 에어컨을 누가 고치고 무엇을 두는지 적어 둡니다."]
      ] },
      { name: "계약일", items: [
        ["b1", "신분증으로 집주인 본인 확인하기", "tla", "등기부의 소유자와 같은 사람인지 봅니다. 대리인이 나오면 위임장과 인감증명서를 보고 집주인과 직접 통화합니다."],
        ["b2", "확인 · 설명서와 공제증서 사본 받기", "tla", "중개사가 집의 상태와 권리를 설명하고 서류로 건네줍니다."],
        ["b3", "보증금은 집주인 이름 통장으로 보내기", "t", "보낸 기록을 남겨 둡니다."],
        ["b4", "이사 다음 날까지 새 대출을 받지 않기로 특약에 적기", "tla", "이사와 전입신고를 마친 다음 날부터 보증금이 보호되기 때문입니다."],
        ["b5", "전월세 신고하기", "tl", "보증금 6천만 원이나 월세 30만 원이 넘으면 합니다(일부 군 지역 제외). 계약서를 내면 한 사람만 신고해도 되고, 확정일자도 받은 것으로 봅니다.", "계약일부터 30일 안", "rtms"],
        ["b6", "집주인의 밀린 국세 열람하기", "t", "보증금이 1천만 원을 넘으면 계약한 뒤 집주인 동의 없이 세무서에서 볼 수 있습니다.", "임대차 시작일까지", "gov"]
      ] },
      { name: "잔금일", items: [
        ["c1", "잔금 보내기 전 등기부등본 다시 떼어 보기", "ta", "계약한 뒤에 새로 생긴 근저당이나 압류가 없는지 봅니다.", "", "iros"],
        ["c2", "집 상태와 시설을 사진으로 남기기", "tl", "벽, 바닥, 가전을 날짜가 나오게 찍어 서로 나눠 가집니다."],
        ["c3", "관리비 · 공과금 정산하기", "la", "앞 세입자가 쓴 요금과 섞이지 않게 날짜로 나눕니다."],
        ["c4", "열쇠와 비밀번호 주고받기", "tl", "공동현관, 우편함, 주차 등록까지 한 번에 넘깁니다."],
        ["c5", "전입신고하고 확정일자 받기", "t", "전입신고 기한은 14일이지만, 늦을수록 보증금이 보호받지 못하는 날이 길어집니다.", "이사한 날 바로", "gov"]
      ] },
      { name: "이사 뒤", items: [
        ["d1", "전세보증금 반환보증 신청하기", "t", "기관마다 조건과 서류가 다릅니다.", "계약 기간이 절반 지나기 전", "hug"],
        ["d2", "고장 난 곳은 바로 알리고 기록 남기기", "tl", "사진과 문자로 남기면 누가 고칠지 정하기 쉽습니다."],
        ["d3", "계약을 이어 갈지 알리기", "tl", "이 기간에 서로 말이 없으면 같은 조건으로 이어집니다.", "끝나기 6달 전부터 2달 전까지"],
        ["d4", "장기수선충당금 돌려받기", "tla", "아파트에서 세입자가 관리비로 낸 장기수선충당금은 이사 나갈 때 집주인에게 돌려받습니다. 내역은 관리사무소에서 받습니다."],
        ["d5", "보증금을 받기 전에는 전입을 빼지 않기", "t", "먼저 나가야 하면 법원에 임차권등기를 신청하고, 등기가 된 것을 확인한 뒤에 옮깁니다."]
      ] }
    ]
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var ic = function (n) { return '<span class="ms" aria-hidden="true">' + n + "</span>"; };
  var paintIcons = function (r) { if (window.ST) window.ST.icons(r); };
  var say = function (t) { if (window.ST) window.ST.toast(t); };

  /* ---------- 저장 ---------- */
  var KEY = "st-together";
  var all = function (type) { return LIST[type].reduce(function (a, st) { return a.concat(st.items); }, []); };
  var valid = function (type, ids) { var ok = all(type).map(function (i) { return i[0]; }); return ok.filter(function (id) { return ids.indexOf(id) >= 0; }); };
  var load = function () {
    var s = {}; try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    var type = TYPES[s.type] ? s.type : "rent";
    return { type: type, role: ROLES[type].indexOf(s.role) >= 0 ? s.role : "", sale: valid("sale", [].concat(s.sale || [])), rent: valid("rent", [].concat(s.rent || [])) };
  };
  var S = load();
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- 셈 ---------- */
  var mine = function (i) { return !S.role || i[2].indexOf(S.role) >= 0; };
  var done = function (i) { return S[S.type].indexOf(i[0]) >= 0; };
  var count = function (items) { var m = items.filter(mine); return [m.filter(done).length, m.length]; };

  /* ---------- 그리기 ---------- */
  function row(i, full) {
    var id = "tg-" + S.type + "-" + i[0], site = full && i[5] && SITE[i[5]];
    return '<li class="tg-row"><input type="checkbox" id="' + id + '" data-item="' + i[0] + '"' + (done(i) ? " checked" : "") + '>' +
      '<label for="' + id + '">' + i[1] + (i[4] ? ' <em class="tg-by">' + i[4] + "</em>" : "") + "</label>" +
      '<span class="tg-tags">' + i[2].split("").map(function (w) { return "<span>" + WHO[w] + "</span>"; }).join("") + "</span>" +
      (full ? '<p class="tg-how">' + i[3] + (site ? ' <a href="' + site[1] + '" target="_blank" rel="noopener">' + site[0] + ic("open_in_new") + "</a>" : "") + "</p>" : "") + "</li>";
  }
  function controls(root) {
    $$("[data-type]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-type") === S.type)); });
    $$("[data-role]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-role") === S.role)); });
  }
  function total(root) {
    var c = count(all(S.type)), el = $("[data-total]", root); if (!el) return;
    el.textContent = (S.role ? WHO[S.role] + " 할 일 " : "") + c[1] + "개 가운데 " + c[0] + "개 확인";
    var bar = $("[data-bar]", root); if (bar) bar.style.width = (c[1] ? c[0] / c[1] * 100 : 0) + "%";
  }
  function clicks(root, draw) {
    root.addEventListener("click", function (e) {
      var t = e.target.closest("[data-type]"), r = e.target.closest("[data-role]");
      if (t) { S.type = t.getAttribute("data-type"); if (ROLES[S.type].indexOf(S.role) < 0) S.role = ""; save(); draw(); }
      else if (r) {
        var w = r.getAttribute("data-role"); S.role = S.role === w ? "" : w;
        if (S.role && ROLES[S.type].indexOf(S.role) < 0) S.type = S.type === "sale" ? "rent" : "sale";
        save(); draw();
      } else if (e.target.closest("[data-send]")) send(root);
    });
  }
  function toggle(box) {
    var id = box.getAttribute("data-item"), a = S[S.type].filter(function (x) { return x !== id; });
    if (box.checked) a.push(id); S[S.type] = valid(S.type, a); save();
  }

  /* ---------- 보내기 ---------- */
  function send(root) {
    var url = location.origin + "/checklist#" + S.type + "=" + S[S.type].join("-");
    var text = TYPES[S.type] + " 계약 체크리스트입니다. 같이 확인해요.";
    var out = $("[data-out]", root);
    var show = function () { out.hidden = false; var i = $("input", out); i.value = url; i.focus(); i.select(); };
    var copy = function () {
      if (!navigator.clipboard) { show(); return; }
      navigator.clipboard.writeText(url).then(function () { say(ic("check_circle") + " 링크를 복사했습니다. 카카오톡이나 문자에 붙여 넣으세요."); }, show);
    };
    if (navigator.share && window.matchMedia("(pointer: coarse)").matches) navigator.share({ title: "계약 함께 체크", text: text, url: url }).catch(function (e) { if (e.name !== "AbortError") copy(); });
    else copy();
  }

  /* ---------- 메인 맨 아래: 한 단계씩 ---------- */
  function home(root) {
    var step = 0, firstOpen = function () { var k = 0; LIST[S.type].some(function (st, i) { k = i; var c = count(st.items); return c[0] < c[1]; }); return k; };
    var steps = $("[data-steps]", root), list = $("[data-list]", root);
    var draw = function (keep) {
      if (!keep) step = firstOpen();
      controls(root); total(root);
      steps.innerHTML = LIST[S.type].map(function (st, i) { var c = count(st.items); return '<button type="button" data-step="' + i + '" aria-pressed="' + (i === step) + '"' + (c[1] && c[0] === c[1] ? ' class="is-done"' : "") + ">" + st.name + "<small>" + c[0] + " / " + c[1] + "</small></button>"; }).join("");
      list.innerHTML = LIST[S.type][step].items.filter(mine).map(function (i) { return row(i, false); }).join("");
    };
    clicks(root, function () { draw(false); });
    steps.addEventListener("click", function (e) { var b = e.target.closest("[data-step]"); if (!b) return; step = +b.getAttribute("data-step"); draw(true); $('[data-step="' + step + '"]', steps).focus(); });
    list.addEventListener("change", function (e) { toggle(e.target); var id = e.target.id; draw(true); document.getElementById(id).focus(); });
    addEventListener("pageshow", function (e) { if (e.persisted) { S = load(); draw(false); } });
    draw(false);
    var c = $("[data-chat]", root);
    if (c && CHAT_URL) c.outerHTML = '<a class="btn btn-ghost-w" href="' + CHAT_URL + '" target="_blank" rel="noopener">이야기방 들어가기</a>';
    else if (c) { var card = c.closest(".tg-card"); if (card) card.hidden = true; }   // 주소가 없으면 눌러도 안 되는 「준비 중」 카드를 보이지 않는다
  }

  /* ---------- /checklist: 모든 단계 ---------- */
  function page(root) {
    var list = $("[data-stages]", root), got = $("[data-got]", root), clear = $("[data-clear]", root), undo = null;
    var heads = function () { LIST[S.type].forEach(function (st, i) { var c = count(st.items), h = $('[data-count-of="' + i + '"]', list); if (h) h.textContent = c[0] + " / " + c[1]; }); total(root); clear.disabled = !undo && !S[S.type].length; };
    var draw = function () {
      controls(root);
      list.innerHTML = LIST[S.type].map(function (st, i) {
        var m = st.items.filter(mine); if (!m.length) return "";
        return '<section class="tg-card tg-stage" aria-labelledby="tg-h' + i + '"><div class="tg-top"><h2 id="tg-h' + i + '"><span>' + (i + 1) + "</span>" + st.name + '</h2><b data-count-of="' + i + '"></b></div><ul class="tg-list">' + m.map(function (x) { return row(x, true); }).join("") + "</ul></section>";
      }).join("");
      paintIcons(list); heads();
    };
    var noUndo = function () { if (!undo) return; clearTimeout(undo.t); undo = null; clear.textContent = "모두 지우기"; };
    clicks(root, function () { noUndo(); draw(); });
    list.addEventListener("change", function (e) { noUndo(); toggle(e.target); heads(); });
    clear.addEventListener("click", function () {
      if (undo) { S[S.type] = undo.ids; noUndo(); }
      else { undo = { ids: S[S.type], t: setTimeout(function () { noUndo(); heads(); }, 8000) }; S[S.type] = []; clear.textContent = "되돌리기"; }
      save(); draw();
    });
    $("[data-print]", root).addEventListener("click", function () { window.print(); });

    /* 받은 링크 열기: 내 체크와 다르면 어떻게 할지 묻는다 */
    var open = function () {
      var m = /^#(sale|rent)=([a-z0-9-]*)$/.exec(location.hash); if (!m) return;
      var type = m[1], ids = valid(type, m[2].split("-")), own = S[type];
      history.replaceState(null, "", location.pathname + location.search); /* 새로고침해도 다시 덮어쓰지 않게 */
      noUndo(); S.type = type; S.role = "";
      var extra = own.filter(function (x) { return ids.indexOf(x) < 0; });
      if (!extra.length) { S[type] = ids; save(); got.innerHTML = "<p><b>받은 목록을 열었습니다.</b> 여기서 더 체크한 뒤 다시 보내면 상대방도 볼 수 있습니다.</p>"; }
      else {
        save();
        got.innerHTML = "<p><b>받은 목록이 내 목록과 다릅니다.</b> 받은 목록에는 " + ids.length + "개, 내 목록에는 " + own.length + '개가 체크되어 있습니다.</p><div><button class="btn btn-primary btn-sm" type="button" data-take="both">합치기</button><button class="btn btn-sm" type="button" data-take="new">받은 목록으로 바꾸기</button><button class="btn btn-sm" type="button" data-take="own">내 목록 그대로</button></div>';
        got.onclick = function (e) {
          var b = e.target.closest("[data-take]"); if (!b) return; var k = b.getAttribute("data-take");
          if (k === "both") S[type] = valid(type, own.concat(ids)); else if (k === "new") S[type] = ids;
          S.type = type; save(); got.onclick = null; got.hidden = true; draw();
        };
      }
      got.hidden = false; draw();
    };
    addEventListener("hashchange", open);
    draw(); open();
  }

  $$("[data-together]").forEach(function (r) { (r.getAttribute("data-together") === "page" ? page : home)(r); });
})();
