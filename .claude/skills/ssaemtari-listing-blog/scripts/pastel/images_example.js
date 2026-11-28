// [예시] 이촌 베론리버빌 501호 그림 10장 (3D 지도 2장은 ../map3d/map_example.js)
// 새 매물: 이 파일을 작업 폴더로 복사해 JOBS 안의 숫자·문구만 바꿔 씁니다. 디자인은 kit.js 가 맡습니다.
// 실행: NODE_PATH=$(npm root -g) node images_example.js <출력폴더> [cover,card,...] [사진폴더]
const fs = require("fs");
const path = require("path");
const SKILL_DIR = process.env.SKILL_DIR || path.join(__dirname, "..", ".."); // 작업 폴더로 복사해 쓸 때는 SKILL_DIR=<스킬 폴더>
const K = require(path.join(SKILL_DIR, "scripts", "pastel", "kit.js"));
const { P, FF, CUTE, CSS, ICON, tile, mascot, cluster, blobs, BRAND, brand, page, REG, PHONE, CHECK, CROSS, BANG, PROFILE } = K;
const OUT = process.argv[2];
const ONLY = process.argv[3] || "";
const PHOTO_DIR = process.argv[4] || path.join(SKILL_DIR, "examples", "ichon-veron-501", "photo");
const photo = (f) => K.photo(PHOTO_DIR, f);
const SRC_ICHON = "베론리버빌: 건축물대장 · 국토부 실거래가 · 매도 자료(2026.10)";

const JOBS = {
  // 1. 표지
  cover: () => page(`<div class="wrap" style="height:1080px;padding:60px 60px 0;">${blobs}<div class="in">
      <span class="eyebrow">이촌 한강변 · 재건축 기대 급매</span>
      <div style="font-family:${CUTE};font-size:86px;font-weight:800;letter-spacing:-0.04em;line-height:1.22;margin-top:32px;">이촌 한강변 추천매물<br>용적률 <span style="color:${P.pinkD};background:linear-gradient(transparent 64%, #FFE08A 64%);padding:0 6px;">500%</span>까지<span style="display:inline-block;color:${P.pinkD};font-size:1.14em;margin-left:6px;transform:rotate(9deg) translateY(-6px);text-shadow:0 6px 16px rgba(232,96,140,.35);">?!</span></div>
      <div style="display:flex;gap:12px;margin-top:30px;flex-wrap:wrap;">
        ${["현대한강과 지구단위계획", "국제업무지구 남쪽 관문", "급매 15억"].map((t, i) => `<span style="background:${["#fff", "#fff", "linear-gradient(135deg,#FF4F8B,#FF7A45)"][i]};border:2px solid ${i === 2 ? "#FF6A85" : P.border};color:${i === 2 ? "#fff" : P.ink2};font-size:24px;font-weight:800;padding:11px 20px;border-radius:999px;letter-spacing:-0.03em;">${t}</span>`).join("")}
      </div>
      <div style="margin-top:16px;font-size:17px;font-weight:700;color:${P.muted};letter-spacing:-0.02em;">* 현대한강·동아그린 통합 재건축 시 준주거지역 상향 기준 (2024.1 이촌아파트지구 지구단위계획)</div>
    </div>
    <svg width="1080" height="470" viewBox="0 0 1080 470" style="position:absolute;left:0;bottom:0;">
      <path d="M0,388 Q270,330 540,370 T1080,354 V470 H0 Z" fill="#fff" opacity=".75"/>
      ${cluster(700, 392, 1.02)}
      ${mascot(210, 408, 1.5)}
      <path d="M0,432 Q90,418 180,432 T360,432 T540,432 T720,432 T900,432 T1080,432 V470 H0 Z" fill="#9CCBFF" opacity=".75"/>
      <path d="M0,448 Q90,436 180,448 T360,448 T540,448 T720,448 T900,448 T1080,448 V470 H0 Z" fill="#6FB2F7" opacity=".7"/>
      <g fill="#F7C948"><circle cx="372" cy="150" r="9"/><circle cx="1006" cy="84" r="7"/></g>
      <g fill="#fff"><path d="M410,236 l6,14 14,6 -14,6 -6,14 -6,-14 -14,-6 14,-6z"/><path d="M968,170 l5,11 11,5 -11,5 -5,11 -5,-11 -11,-5 11,-5z"/></g>
    </svg>
    <div style="position:absolute;right:60px;top:60px;">${brand}</div>
  </div>`),

  // 2. 추천매물 카드
  card: () => {
    const spec = [["train", P.indigo, "용산역", "걸어서 17분"], ["home", P.mint, "전용면적", "22.75평"], ["pin", P.pink, "대지지분", "13.95평"], ["cal", P.yellow, "사용승인", "2002.8"]];
    const eq = (a, op, b, res) => `<div class="eq"><span class="ch">${a}</span><i>${op}</i><span class="ch">${b}</span><i>=</i><span class="ch r">${res}</span></div>`;
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">오늘의 급매 · 이촌 한강변 재건축 기대</span>
      <h1>베론리버빌 <em>501호</em></h1>
      <div class="sub">용산구 이촌동 192-1 · 이촌아파트지구 지구단위계획구역 · 다세대 5층(꼭대기 층) · 방3 욕실2</div>
      <div class="card ph"><div class="img"></div><span class="tag">건물 외관 · 매도 자료 사진</span><span class="gm">급매</span><span class="rib">결정도상 현대한강과 묶임</span><span class="rib r2">실거주 의무 없음</span></div>
      <div class="specs">${spec.map(([ic, bg, k, v]) => `<div class="card sp">${tile(ic, bg)}<small>${k}</small><b>${v}</b></div>`).join("")}</div>
      <div class="card calc">
        <h3>전세를 끼고 사면</h3>
        ${eq("매매가 15억", "−", "전세 5.4억", "9.6억")}
        <div class="tot"><span>필요 자금<small>전세 5.4억 승계 · 세금 미포함</small></span><b>9억 6,000만 원</b><u></u></div>
      </div>
      <div class="cta"><div class="pill">${PHONE}<span>${PROFILE.phone}</span></div>${brand}</div>
      <div class="reg">${REG}<br>${PROFILE.address} ${PROFILE.addressDetail}</div>
      <div class="foot"><div class="src">${SRC_ICHON} · 걷는 시간: 카카오맵<br>방3·욕실2는 매도인 제공 정보 · 취득세·중개보수·등기비는 필요 자금에 넣지 않았습니다</div></div>
    </div></div>`, `.ph { margin-top:26px; padding:14px; border-radius:32px; position:relative; }
      .ph .img { height:470px; border-radius:22px; background:url(${photo("building.jpg")}) center 42% / cover; }
      .ph .tag { position:absolute; left:30px; bottom:30px; background:rgba(35,38,74,.78); color:#fff; font-size:17px; font-weight:800; padding:7px 14px; border-radius:999px; letter-spacing:-0.02em; }
      .ph .rib { position:absolute; right:30px; top:30px; background:${P.pink}; color:#fff; font-size:21px; font-weight:800; padding:10px 20px; border-radius:999px; box-shadow:0 8px 16px rgba(232,96,140,.35); letter-spacing:-0.02em; }
      .ph .gm { position:absolute; left:28px; top:26px; width:124px; height:124px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-family:'SellPop',sans-serif; font-size:44px; color:#fff; background:radial-gradient(circle at 35% 30%,#FF8FB0,#FF4F8B 55%,#FF6A3D); border:5px solid #FFE14D; box-shadow:0 12px 26px rgba(255,79,139,.45); transform:rotate(-10deg); }
      .ph .r2 { top:86px; background:${P.indigo}; box-shadow:0 8px 16px rgba(84,104,232,.35); }
      .specs { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-top:18px; }
      .sp { display:flex; flex-direction:column; align-items:center; text-align:center; padding:22px 10px 20px; border-radius:26px; }
      .sp small { display:block; font-size:19px; font-weight:800; color:${P.muted}; margin-top:14px; letter-spacing:-0.03em; }
      .sp b { display:block; font-size:30px; font-weight:800; letter-spacing:-0.04em; margin-top:4px; }
      .calc { margin-top:18px; padding:28px 32px 26px; border-radius:30px; }
      .calc h3 { font-family:${CUTE}; font-size:30px; font-weight:800; letter-spacing:-0.04em; color:${P.ink}; margin-bottom:8px; }
      .eq { display:flex; align-items:center; gap:10px; margin-top:14px; }
      .eq .ch { background:#F3F4FB; border-radius:16px; padding:13px 18px; font-size:24px; font-weight:800; color:${P.ink2}; letter-spacing:-0.03em; white-space:nowrap; }
      .eq i { font-style:normal; font-size:28px; font-weight:800; color:${P.muted}; }
      .eq .r { background:${P.pinkL}; color:${P.pinkD}; }
      .tot { position:relative; overflow:hidden; margin-top:20px; display:flex; justify-content:space-between; align-items:center; background:linear-gradient(135deg,#86B0FF 0%,#5468E8 100%); color:#fff; border-radius:24px; padding:22px 28px; box-shadow:0 14px 28px rgba(84,104,232,.3); }
      .tot span { font-size:27px; font-weight:800; letter-spacing:-0.03em; position:relative; z-index:1; } .tot span small { display:block; font-size:16.5px; opacity:.92; margin-top:4px; }
      .tot b { font-size:44px; font-weight:800; letter-spacing:-0.04em; position:relative; z-index:1; white-space:nowrap; }
      .tot u { position:absolute; right:-30px; bottom:-60px; width:150px; height:150px; border-radius:36px; background:rgba(255,255,255,.14); transform:rotate(24deg); }
      .dep { margin-top:16px; font-size:21px; font-weight:800; color:${P.ink2}; text-align:center; letter-spacing:-0.03em; } .dep b { color:${P.indigoD}; }
      .cta { margin-top:24px; display:flex; justify-content:space-between; align-items:center; }
      .pill { display:inline-flex; align-items:center; gap:14px; background:#fff; border:3px solid ${P.indigo}; border-radius:999px; padding:12px 28px; box-shadow:0 14px 30px rgba(84,104,232,.22); }
      .pill span { font-size:40px; font-weight:800; color:${P.ink}; letter-spacing:-0.02em; }
      .reg { margin-top:16px; font-size:16.5px; font-weight:700; color:${P.muted}; line-height:1.6; letter-spacing:-0.02em; }
      .foot { margin-top:14px; }`);
  },

  // 3. 사업 단계: 지구단위계획 → 통합 재건축
  timeline: () => {
    const steps = [["done", "지구단위계획"], ["next", "통합 추진"], ["", "정비구역 지정"], ["", "조합설립"], ["", "사업시행인가"], ["", "관리처분"], ["", "착공·입주"]];
    const ev = [["1997·1999", "현대한강·동아그린 준공", "용적률 383~384% · 3종 상한 300%를 넘어 리모델링만 가능했던 단지", "past"],
      ["2023.10", "이촌아파트지구 계획안 열람", "베론리버빌 같은 잔여지를 통합개발 대상에 포함", "past"],
      ["2024.01", "지구단위계획 전환 수정가결", "통합 재건축 시 준주거(500%) · 베론리버빌은 현대한강과 묶인 잔여지", "now"],
      ["2025.11", "용산국제업무지구 기공식", "옛 정비창 부지 · 이촌아파트지구는 남쪽 관문", "past"],
      ["2026.06", "강변·강서 정비계획 변경 수정가결", "39층 · 209가구 · 준주거 상향 — 바로 옆 단지가 먼저 출발", "past"],
      ["2026 하반기", "강변·강서 시공자 선정 절차", "현장설명회에 건설사 4곳 참석(보도)", "past"],
      ["다음 단계", "현대한강 일대 통합 재건축", "정비계획 수립 · 주민 동의로 범위와 일정이 정해집니다", "plan"]];
    const W = 900, x0 = 52, x1 = 848, X = (i) => x0 + ((x1 - x0) * i) / 6, cy = 82;
    let s = `<line x1="${x0}" y1="${cy}" x2="${x1}" y2="${cy}" stroke="${P.line}" stroke-width="10" stroke-linecap="round"/>`;
    s += `<line x1="${x0}" y1="${cy}" x2="${(X(0) + X(1)) / 2}" y2="${cy}" stroke="${P.indigo}" stroke-width="10" stroke-linecap="round"/>`;
    steps.forEach(([st, t], i) => {
      const x = X(i);
      if (st === "done") s += `<circle cx="${x}" cy="${cy}" r="22" fill="${P.mint}" stroke="#fff" stroke-width="5"/><path d="M${x - 9},${cy + 1} L${x - 2},${cy + 8} L${x + 10},${cy - 7}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
      else if (st === "next") s += `<circle cx="${x}" cy="${cy}" r="36" fill="${P.pink}" opacity=".16"/><circle cx="${x}" cy="${cy}" r="24" fill="#fff" stroke="${P.pink}" stroke-width="6"/><circle cx="${x}" cy="${cy}" r="8" fill="${P.pink}"/>`;
      else s += `<circle cx="${x}" cy="${cy}" r="19" fill="#fff" stroke="#CDD2F2" stroke-width="5"/>`;
      s += `<text x="${x}" y="${cy + 66}" text-anchor="middle" font-size="21" font-weight="800" fill="${st ? P.ink : P.muted}" letter-spacing="-0.9">${t}</text>`;
    });
    s += `<rect x="${X(1) - 62}" y="0" width="124" height="38" rx="19" fill="${P.pink}"/><text x="${X(1)}" y="26" text-anchor="middle" font-size="20" font-weight="800" fill="#fff" letter-spacing="-0.5">다음 단계</text>`;
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">이촌아파트지구 재건축 흐름</span>
      <h1>지구단위계획으로 길이 열렸고,<br><em>다음은 통합 재건축</em>입니다</h1>
      <div class="sub">현대한강·동아그린은 기존 용적률이 300%를 넘어 리모델링만 가능했지만, 2024년 지구단위계획 전환으로 재건축 길이 열렸습니다</div>
      <div class="card" style="margin-top:28px;padding:22px 36px 22px;"><div style="font-size:21px;font-weight:800;color:${P.muted};margin-bottom:10px;letter-spacing:-0.03em;">현대한강 일대 통합 재건축 단계 (일반적인 순서)</div><svg width="${W}" height="${cy + 84}" viewBox="0 0 ${W} ${cy + 84}" role="img" aria-label="지구단위계획 전환 다음 단계는 통합 재건축 추진">${s}</svg></div>
      <div class="card evs">${ev.map(([d, t, sub, c]) => `<div class="ev ${c}"><span class="d">${d}</span><div><b>${t}</b>${sub ? `<span>${sub}</span>` : ""}</div></div>`).join("")}</div>
      <div class="foot"><div class="src">이촌아파트지구 지구단위계획: 서울시 2024.1.24 수정가결 · 2024.1.26 보도 · 강변·강서: 서울시 2026.6 발표·보도<br>국제업무지구: 서울시 2025.11 기공 발표 · 통합 재건축의 범위·일정은 아직 정해지지 않았습니다</div>${brand}</div>
    </div></div>`, `.evs { margin-top:18px; padding:10px 30px; border-radius:30px; }
      .ev { display:grid; grid-template-columns:168px 1fr; align-items:center; gap:18px; padding:13px 0; border-top:2px solid ${P.line}; } .ev:first-child { border-top:0; }
      .ev .d { justify-self:start; font-size:19px; font-weight:800; padding:8px 14px; border-radius:999px; background:#F1F3FF; color:${P.muted}; white-space:nowrap; letter-spacing:-0.03em; }
      .ev b { display:block; font-size:24px; font-weight:800; letter-spacing:-0.045em; } .ev div span { display:block; font-size:18px; font-weight:700; color:${P.muted}; margin-top:4px; letter-spacing:-0.03em; }
      .ev.past b { color:${P.ink2}; } .ev.now .d { background:${P.indigo}; color:#fff; } .ev.now b { color:${P.indigoD}; }
      .ev.plan .d { background:${P.pink}; color:#fff; } .ev.plan b { color:${P.pinkD}; }`);
  },

  // 4. 시장 흐름: 도심권 연립·다세대 매매가격지수 (거래 이력 대신)
  market: () => {
    const d = [["2025-10", 92.84], ["2025-11", 93.94], ["2025-12", 95.11], ["2026-01", 96.13], ["2026-02", 96.91], ["2026-03", 97.68], ["2026-04", 98.36], ["2026-05", 99.11], ["2026-06", 100], ["2026-07", 100.85], ["2026-08", 101.64], ["2026-09", 102.68], ["2026-10", 103.65]];
    const W = 900, H = 470, Lm = 70, R = 70, T = 40, B = 56, y0 = 90, y1 = 106;
    const X = (i) => Lm + ((W - Lm - R) * i) / (d.length - 1), Y = (v) => T + (H - T - B) * (1 - (v - y0) / (y1 - y0));
    let s = "";
    for (const v of [90, 94, 98, 102, 106]) s += `<line x1="${Lm}" y1="${Y(v)}" x2="${W - R}" y2="${Y(v)}" stroke="${P.line}" stroke-width="2"/><text x="${Lm - 14}" y="${Y(v) + 7}" text-anchor="end" font-size="19" font-weight="700" fill="${P.muted}">${v}</text>`;
    const pts = d.map(([, v], i) => `${X(i)},${Y(v)}`).join(" ");
    s += `<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8608C" stop-opacity=".28"/><stop offset="1" stop-color="#E8608C" stop-opacity="0"/></linearGradient></defs>`;
    s += `<polygon points="${X(0)},${Y(y0)} ${pts} ${X(d.length - 1)},${Y(y0)}" fill="url(#ga)"/>`;
    s += `<polyline points="${pts}" fill="none" stroke="${P.pink}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
    d.forEach(([, v], i) => { s += `<circle cx="${X(i)}" cy="${Y(v)}" r="${i === d.length - 1 ? 11 : 6}" fill="${i === d.length - 1 ? P.pink : "#fff"}" stroke="${P.pink}" stroke-width="4"/>`; });
    [[0, "2025.10"], [3, "2026.1"], [6, "4월"], [9, "7월"], [12, "10월"]].forEach(([i, t]) => { s += `<text x="${X(i)}" y="${H - B + 34}" text-anchor="middle" font-size="20" font-weight="700" fill="${P.muted}">${t}</text>`; });
    s += `<text x="${X(0) + 6}" y="${Y(92.84) - 20}" font-size="21" font-weight="800" fill="${P.ink2}">92.8</text>`;
    s += `<rect x="${X(12) - 196}" y="${Y(103.65) - 62}" width="190" height="44" rx="22" fill="${P.pink}"/><text x="${X(12) - 101}" y="${Y(103.65) - 32}" text-anchor="middle" font-size="22" font-weight="800" fill="#fff">103.6 · +11.6%</text>`;
    const tile2 = (k, v, sub, c) => `<div class="card mt"><small>${k}</small><b style="color:${c}">${v}</b><span>${sub}</span></div>`;
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">한국부동산원 · 도심권 연립·다세대 매매가격지수</span>
      <h1>도심권 빌라값,<br><em>1년 새 11.6%</em> 올랐습니다</h1>
      <div class="sub">도심권(종로·중구·용산) 연립·다세대 지수는 2025년 10월부터 열두 달 내리 올랐습니다</div>
      <div class="card" style="margin-top:28px;padding:22px 36px 8px;"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="도심권 연립·다세대 매매가격지수 2025년 10월 92.8에서 2026년 10월 103.6">${s}</svg></div>
      <div class="mts">${tile2("도심권 빌라 · 1년", "+11.6%", "2025.10 → 2026.10", P.pinkD)}${tile2("도심권 빌라 · 최근 3개월", "+2.8%", "2026.7 → 2026.10", P.pinkD)}${tile2("용산구 아파트 · 1년", "+7.2%", "2025.10 → 2026.10", P.indigoD)}</div>
      <div class="card gm"><b>급매 15억</b><span>오름세가 이어지는 지금, 3.3㎡당 6,594만 원에 나온 베론리버빌 501호를 먼저 확인해 보세요</span></div>
      <div class="foot"><div class="src">한국부동산원 R-ONE 월간 매매가격지수(2026.11.18 조회) · 기준 2026.6 = 100<br>도심권 = 종로·중구·용산 · 연립·다세대와 아파트는 서로 다른 표입니다</div>${brand}</div>
    </div></div>`, `.mts { display:grid; grid-template-columns:repeat(3,1fr); gap:14px; margin-top:16px; }
      .mt { padding:18px 20px 16px; border-radius:24px; text-align:center; } .mt small { display:block; font-size:17.5px; font-weight:800; color:${P.muted}; letter-spacing:-0.04em; }
      .mt b { display:block; font-size:40px; font-weight:800; letter-spacing:-0.04em; margin-top:4px; } .mt span { display:block; font-size:15.5px; font-weight:700; color:${P.muted}; margin-top:2px; }
      .gm { margin-top:16px; padding:18px 22px; border-radius:24px; display:flex; gap:16px; align-items:center; }
      .gm b { flex:none; font-family:'SellPop','NanumSquareRound',sans-serif; font-size:30px; color:#fff; background:linear-gradient(135deg,#FF4F8B,#FF7A45); padding:10px 18px 8px; border-radius:16px; transform:rotate(-3deg); box-shadow:0 8px 16px rgba(255,79,139,.35); white-space:nowrap; }
      .gm span { font-size:20.5px; font-weight:800; color:${P.ink2}; line-height:1.5; letter-spacing:-0.04em; }`);
  },

  // 5. 토지거래허가 비교
  toheo: () => {
    const rows = [["토지거래허가", "받아야 함", "대상 아님", 0, 1], ["2년 실거주", "의무", "의무 없음", 0, 1], ["전세 끼고 매수", "사실상 어려움", "가능", 0, 1], ["입주 시점", "허가 뒤 직접 입주", "매도인과 협의", 2, 1], ["주택담보대출", "규제지역 LTV 40%", "규제지역 LTV 40%", 2, 2]];
    const ic = (k) => (k === 1 ? CHECK() : k === 0 ? CROSS() : BANG("#9CA2CB"));
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">10·15 대책 토지거래허가 · 2026.12.31까지</span>
      <h1>같은 이촌동,<br><em>다른 규칙</em>이 적용됩니다</h1>
      <div class="sub">허가 대상은 아파트, 그리고 아파트 동이 하나라도 있는 단지의 연립·다세대입니다. 베론리버빌은 아파트 동이 없는 다세대 1개 동입니다</div>
      <div class="card tb">
        <div class="hd"><span></span><b class="a">이촌동 아파트<small>현대한강 · 동아그린 · 강변 등</small></b><b class="v">베론리버빌<small>다세대 1개 동 · 8세대</small></b></div>
        ${rows.map(([k, a, v, ia, iv]) => `<div class="rw"><span class="k">${k}</span><div class="c a">${ic(ia)}<em>${a}</em></div><div class="c v">${ic(iv)}<em>${v}</em></div></div>`).join("")}
      </div>
      <div class="card warn">${BANG()}<span>지정 기간이 끝나기 전 <b>연장·확대</b>가 될 수 있고, 지번마다 다른 허가구역이 겹칠 수 있어 계약 전 <b>토지이음</b>에서 해당 지번을 꼭 확인합니다.</span></div>
      <div class="foot"><div class="src">국토교통부·서울시 10·15 부동산 대책(2025.10.15 발표, 10.20 시행) · 대상 범위 보도 기준<br>대출 한도는 주택 가격 구간·소득·보유 주택 수에 따라 달라집니다</div>${brand}</div>
    </div></div>`, `.tb { margin-top:28px; padding:14px 28px 10px; border-radius:30px; }
      .hd, .rw { display:grid; grid-template-columns:210px 1fr 1fr; gap:14px; align-items:center; }
      .hd { padding:12px 0 16px; } .hd b { display:block; text-align:center; font-size:26px; font-weight:800; letter-spacing:-0.04em; padding:14px 10px; border-radius:20px; }
      .hd b small { display:block; font-size:16px; font-weight:700; margin-top:4px; opacity:.85; letter-spacing:-0.03em; }
      .hd .a { background:#F1F3FF; color:${P.ink2}; } .hd .v { background:linear-gradient(135deg,#FF8DB2,#E8608C); color:#fff; box-shadow:0 12px 24px rgba(232,96,140,.3); }
      .rw { padding:15px 0; border-top:2px solid ${P.line}; } .rw .k { font-size:22px; font-weight:800; color:${P.muted}; letter-spacing:-0.04em; }
      .rw .c { display:flex; align-items:center; gap:12px; padding:0 12px; } .rw .c em { font-style:normal; font-size:24px; font-weight:800; letter-spacing:-0.04em; color:${P.ink2}; } .rw .v em { color:${P.ink}; }
      .warn { margin-top:16px; padding:20px 24px; border-radius:24px; display:flex; gap:14px; align-items:center; } .warn svg { flex:none; } .warn span { font-size:20.5px; font-weight:700; color:${P.ink2}; line-height:1.5; letter-spacing:-0.03em; } .warn b { color:${P.pinkD}; }`);
  },

  // 6. 용적률 178% → 최대 500%
  far: () => {
    const rows = [["베론리버빌", "지금 · 2002 다세대", 178.82, "178.8%", "me"], ["현대한강", "지금 · 1997 아파트", 383, "383%", ""], ["동아그린", "지금 · 1999 아파트", 384, "384%", ""], ["통합 재건축 시", "준주거지역 상한", 500, "최대 500%", "goal"]];
    const FULL = 600, X = (v) => (v / 540) * FULL;
    const bg = { me: "linear-gradient(90deg,#FF8DB2,#E8608C)", goal: "linear-gradient(90deg,#FFD66B,#EDA100)", "": "linear-gradient(90deg,#9AA6FF,#5468E8)" };
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">이촌아파트지구 지구단위계획 · 용적률</span>
      <h1>지금 178%,<br>통합 재건축 땐 <em>최대 500%</em></h1>
      <div class="sub">2024년 1월 지구단위계획: 현대한강·동아그린이 통합 재건축하면 3종 일반주거(상한 300%)가 준주거(상한 500%)로 올라갑니다</div>
      <div class="card ch">
        <div class="ref" style="left:${254 + X(300)}px;"><span>3종 일반주거 상한 300%</span></div>
        ${rows.map(([n, d, v, t, k], i) => `<div class="lr" style="margin-top:${i ? 16 : 0}px"><div class="nm"><b>${n}</b><span>${d}</span></div><div class="tr"><div class="bar" style="width:${X(v)}px;background:${bg[k]};${k ? `box-shadow:0 12px 24px ${k === "me" ? "rgba(232,96,140,.3)" : "rgba(237,161,0,.3)"};` : ""}"></div><em class="${k}">${t}</em></div></div>`).join("")}
        <div class="nt">현대한강·동아그린은 이미 300%를 넘어, 용도지역을 올리지 않으면 재건축이 어려웠습니다</div>
      </div>
      <div class="kp">
        <div class="card k">${tile("pin", P.pink)}<div><small>501호 대지지분</small><b>13.95평</b><span>대지 111.6평을 8세대가 나눔 · 46.11㎡</span></div></div>
        <div class="card k">${tile("chart", P.yellow)}<div><small>용적률 상한</small><b>약 2.8배</b><span>지금 178.82% → 통합 재건축 시 500%</span></div></div>
      </div>
      <div class="foot"><div class="src">베론리버빌: 건축물대장(178.82%) · 현대한강·동아그린 용적률과 상향 조건: 2024.1.26 보도(이촌아파트지구 지구단위계획 개요)<br>통합 재건축·공공기여 조건이며, 실제 용적률은 정비계획에서 정해집니다</div>${brand}</div>
    </div></div>`, `.ch { margin-top:28px; padding:56px 30px 22px; border-radius:30px; position:relative; }
      .ref { position:absolute; top:14px; bottom:58px; border-left:3px solid #C3C9F3; } .ref span { position:absolute; top:0; left:10px; white-space:nowrap; font-size:16.5px; font-weight:800; color:${P.indigoD}; background:${P.indigoL}; padding:4px 11px; border-radius:999px; }
      .lr { display:grid; grid-template-columns:206px 1fr; align-items:center; gap:16px; }
      .lr .nm b { display:block; font-size:25px; font-weight:800; letter-spacing:-0.05em; } .lr .nm span { display:block; font-size:16px; font-weight:700; color:${P.muted}; margin-top:3px; letter-spacing:-0.03em; }
      .lr .tr { display:flex; align-items:center; gap:14px; background:#F3F4FB; border-radius:18px; height:66px; } .lr .bar { height:66px; border-radius:18px; flex:none; }
      .lr em { font-style:normal; font-size:27px; font-weight:800; letter-spacing:-0.04em; color:${P.ink}; white-space:nowrap; } .lr em.goal { color:${P.yellowD}; font-size:30px; } .lr em.me { color:${P.pinkD}; }
      .nt { margin-top:18px; font-size:18.5px; font-weight:700; color:${P.ink2}; letter-spacing:-0.03em; background:#F7F8FE; border-radius:14px; padding:11px 16px; }
      .kp { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:18px; }
      .k { display:flex; gap:18px; align-items:center; padding:22px 22px; border-radius:28px; } .k small { display:block; font-size:18px; font-weight:800; color:${P.muted}; letter-spacing:-0.03em; }
      .k b { display:block; font-size:36px; font-weight:800; letter-spacing:-0.05em; margin-top:2px; white-space:nowrap; } .k span { display:block; font-size:15.5px; font-weight:700; color:${P.muted}; margin-top:4px; letter-spacing:-0.04em; line-height:1.4; }`);
  },

  // 7. 한눈에 보기 (인포그래픽 1)
  dash: () => {
    const C = 2 * Math.PI * 72, a = 5.4 / 15;
    const stat = (k, v, sub) => `<div class="st"><div><b>${k}</b><span>${sub}</span></div><em class="up">${v}<svg width="18" height="18" viewBox="0 0 18 18"><path d="M9,2 L16,13 H2 Z" fill="currentColor"/></svg></em></div>`;
    const chk = [["ok", "결정도상 현대한강과 묶임"], ["ok", "잔여지 통합개발 권장"], ["ok", "토지거래허가 대상 아님"], ["ok", "2년 실거주 의무 없음"], ["ok", "대지지분 13.95평"]];
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">급매 · 베론리버빌 501호 한눈에 보기</span>
      <h1>숫자로 먼저 보는<br><em>이촌 한강변 재건축 기대 빌라</em></h1>
      <div class="kpis">
        <div class="kpi k1"><small>통합 재건축 시 용적률</small><b>최대 500%</b><div class="bar"><i style="width:36%"></i></div><span>지금 178.82% → 준주거 상향(2024.1 지구단위계획)</span><u></u><u class="u2"></u></div>
        <div class="kpi k2"><small>급매 15억 · 전세 끼고 필요 자금</small><b>9.6억</b><div class="bar"><i style="width:64%"></i></div><span>15억 − 전세 5.4억 · 세금 미포함</span><u></u><u class="u2"></u></div>
      </div>
      <div class="row3">
        <div class="card c"><h3>재건축·규제</h3>
          <div class="ck">${chk.map(([t, x]) => `<div class="${t}">${t === "ok" ? CHECK() : BANG()}<span>${x}</span></div>`).join("")}</div>
        </div>
        <div class="card c"><h3>15억 나눠 보기</h3>
          <svg width="250" height="190" viewBox="0 0 250 190" style="display:block;margin:6px auto 0;">
            <g transform="translate(125,95) rotate(-90)">
              <circle r="72" fill="none" stroke="${P.mint}" stroke-width="24" stroke-dasharray="${C * a - 3} ${C - (C * a - 3)}"/>
              <circle r="72" fill="none" stroke="${P.indigo}" stroke-width="24" stroke-dasharray="${C * (1 - a) - 3} ${C - (C * (1 - a) - 3)}" stroke-dashoffset="${-C * a}"/>
            </g>
            <text x="125" y="94" text-anchor="middle" font-size="30" font-weight="800" fill="${P.ink}" letter-spacing="-1.2">15억</text>
            <text x="125" y="116" text-anchor="middle" font-size="13.5" font-weight="700" fill="${P.muted}" letter-spacing="-0.4">세금 별도</text>
          </svg>
          <div class="lg"><span><i style="background:${P.mint}"></i>전세(승계)<b>5.4억</b></span><span><i style="background:${P.indigo}"></i>내 돈<b>9.6억</b></span></div>
        </div>
        <div class="card c"><h3>부동산원 통계</h3>
          ${stat("도심권 빌라 지수", "+11.6%", "2025.10 → 2026.10")}
          ${stat("용산구 아파트 지수", "+7.2%", "2025.10 → 2026.10")}
          ${stat("용산구 아파트 지수", "+0.8%", "최근 3개월 · 7 → 10월")}
        </div>
      </div>
      <div class="card menu">
        ${[["train", P.indigo, "용산역 17분", "걸어서 · 1호선·KTX"], ["pin", P.pink, "국제업무지구", "북쪽 약 400m · 관문"], ["home", P.mint, "한강초 12분", "걸어서 · 초등학교"], ["tree", P.sky, "한강 400m", "한강대교 북단 직선"]].map(([ic, bg, t, d]) => `<div class="m"><div class="ic" style="color:${bg}"><div style="width:62px;height:62px;border-radius:20px;background:${bg};display:flex;align-items:center;justify-content:center;"><svg width="42" height="42" viewBox="0 0 60 60">${ICON[ic]}</svg></div></div><b>${t}</b><span>${d}</span></div>`).join("")}
      </div>
      <div class="foot"><div class="src">${SRC_ICHON} · 지구단위계획: 2024.1.26 보도 · 통계: 한국부동산원 R-ONE(2026.11.18 조회)<br>500%는 현대한강·동아그린 통합 재건축 시 준주거 상한 · 필요 자금은 세금 미포함 · 걷는 시간: 카카오맵</div>${brand}</div>
    </div></div>`, `.kpis { display:grid; grid-template-columns:1fr 1fr; gap:18px; margin-top:28px; }
      .kpi { position:relative; overflow:hidden; border-radius:32px; padding:28px 30px 26px; color:#fff; box-shadow:0 18px 36px rgba(84,104,232,.28); }
      .k1 { background:linear-gradient(135deg,#FF9DBE 0%,#E8608C 100%); box-shadow:0 18px 36px rgba(232,96,140,.3); } .k2 { background:linear-gradient(135deg,#86B0FF 0%,#5468E8 100%); }
      .kpi small { display:block; font-size:20px; font-weight:800; opacity:.95; letter-spacing:-0.03em; }
      .kpi b { display:block; font-size:64px; font-weight:800; letter-spacing:-0.05em; line-height:1.15; margin-top:8px; position:relative; z-index:1; white-space:nowrap; }
      .kpi .bar { height:16px; border-radius:999px; background:rgba(255,255,255,.28); margin-top:12px; position:relative; z-index:1; } .kpi .bar i { display:block; height:100%; border-radius:999px; background:#fff; box-shadow:0 0 14px rgba(255,255,255,.8); }
      .kpi span { display:block; font-size:18.5px; font-weight:700; margin-top:12px; opacity:.96; letter-spacing:-0.04em; position:relative; z-index:1; }
      .kpi u { position:absolute; right:-34px; bottom:-40px; width:150px; height:150px; border-radius:36px; background:rgba(255,255,255,.14); transform:rotate(24deg); } .kpi .u2 { right:70px; bottom:-76px; width:120px; height:120px; background:rgba(255,255,255,.1); }
      .row3 { display:grid; grid-template-columns:1.12fr 1fr 1fr; gap:16px; margin-top:18px; }
      .c { padding:24px 22px 22px; border-radius:28px; } .c h3 { font-size:23px; font-weight:800; letter-spacing:-0.04em; margin-bottom:12px; }
      .ck { display:flex; flex-direction:column; gap:11px; } .ck div { display:flex; align-items:center; gap:10px; } .ck svg { flex:none; width:26px; height:26px; }
      .ck span { font-size:18.5px; font-weight:800; letter-spacing:-0.05em; color:${P.ink}; } .ck .no span { color:${P.ink2}; }
      .lg { display:flex; flex-direction:column; gap:7px; margin-top:8px; } .lg span { display:flex; align-items:center; gap:9px; font-size:19px; font-weight:800; color:${P.ink2}; } .lg i { width:16px; height:16px; border-radius:5px; } .lg b { margin-left:auto; color:${P.ink}; font-size:21px; }
      .st { display:flex; justify-content:space-between; align-items:center; padding:13px 0; border-top:2px solid ${P.line}; } .st:first-of-type { border-top:0; padding-top:4px; }
      .st b { display:block; font-size:19px; font-weight:800; letter-spacing:-0.05em; } .st span { display:block; font-size:15px; font-weight:700; color:${P.muted}; margin-top:3px; letter-spacing:-0.03em; }
      .st em { font-style:normal; font-size:25px; font-weight:800; letter-spacing:-0.04em; display:flex; align-items:center; gap:4px; white-space:nowrap; } .st .up { color:${P.pinkD}; }
      .menu { margin-top:18px; display:grid; grid-template-columns:repeat(4,1fr); padding:24px 10px 22px; border-radius:28px; }
      .m { text-align:center; } .m .ic { width:92px; height:92px; border-radius:28px; background:#F3F4FB; margin:0 auto 12px; display:flex; align-items:center; justify-content:center; }
      .m b { display:block; font-size:24px; font-weight:800; letter-spacing:-0.05em; } .m span { display:block; font-size:17.5px; font-weight:700; color:${P.muted}; margin-top:4px; letter-spacing:-0.03em; }`);
  },

  // 8. 이촌 한강변 3.3㎡당 가격 비교 (인포그래픽 2)
  compare: () => {
    const rows = [
      { n: "베론리버빌 501호", s: "급매 15억 · 전용 75.2㎡", v: 6594, me: true },
      { n: "강변아파트 66㎡", s: "14.4억 · 2026.9 · 재건축 추진", v: 7204 },
      { n: "동아그린 84㎡", s: "21.4억 · 2026.9", v: 8340 },
      { n: "동아그린 48㎡", s: "14.2억 · 1층 · 2026.7", v: 9627 },
      { n: "현대한강 84㎡", s: "25.8억 · 2026.9", v: 10048 },
      { n: "동아그린 59㎡", s: "18.8억 · 2026.7", v: 10431 },
      { n: "동아그린 43㎡", s: "16억 · 2026.6", v: 12295 },
    ].sort((a, b) => a.v - b.v);
    const FULL = 470, X = (v) => (v / 13000) * FULL;
    const man = (v) => (v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? (v % 10000).toLocaleString() + "만" : ""}` : `${v.toLocaleString()}만`);
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">이촌 한강변 · 전용 3.3㎡당 가격</span>
      <h1>바로 옆 아파트와 견주면<br><em>3.3㎡당 6,594만 원</em></h1>
      <div class="sub">전용면적 3.3㎡당 가격 = 거래가 ÷ 전용 평 · 아파트는 2026년 6~9월 국토부 실거래</div>
      <div class="card" style="margin-top:28px;padding:24px 28px 20px;">
        ${rows.map((r, i) => `<div class="cr" style="margin-top:${i ? 12 : 0}px"><div class="nm"><b>${r.n}</b><span>${r.s}</span></div><div class="tr"><div class="bar" style="width:${X(r.v)}px;background:${r.me ? "linear-gradient(90deg,#FF8DB2,#E8608C)" : r.same ? "linear-gradient(90deg,#C5CBFF,#9AA6FF)" : "linear-gradient(90deg,#9AA6FF,#5468E8)"};${r.me ? "box-shadow:0 10px 22px rgba(232,96,140,.32);" : ""}"></div><em>${man(r.v)}</em></div></div>`).join("")}
      </div>
      <div class="foot"><div class="src">국토교통부 실거래가(중개거래, 2026.11.18 조회) · 베론리버빌 호가: 매도 자료(2026.10)<br>아파트와 빌라는 관리 방식 등 조건이 달라 참고용 비교입니다</div>${brand}</div>
    </div></div>`, `.cr { display:grid; grid-template-columns:268px 1fr; align-items:center; gap:14px; }
      .cr .nm b { display:block; font-size:22.5px; font-weight:800; letter-spacing:-0.05em; } .cr .nm span { display:block; font-size:14.5px; font-weight:700; color:${P.muted}; margin-top:2px; letter-spacing:-0.04em; }
      .cr .tr { display:flex; align-items:center; gap:12px; background:#F3F4FB; border-radius:16px; height:56px; } .cr .bar { height:56px; border-radius:16px; flex:none; }
      .cr em { font-style:normal; font-size:23px; font-weight:800; letter-spacing:-0.04em; color:${P.ink}; white-space:nowrap; }`);
  },

  // 9. 핵심 요약 (체크리스트 대신)
  summary: () => {
    const items = [
      ["home", P.mint, "현대한강과 함께 묶임", "지구단위계획 결정도상 잔여지 · 통합개발 권장"],
      ["pin", P.indigo, "국제업무지구 남쪽 관문", "옛 정비창 부지 북쪽 약 400m · 2025.11 기공식"],
      ["key", P.yellow, "실거주 의무 없음", "토지거래허가 대상 아님 · 전세 끼고 매수 가능"],
      ["coin", P.pink, "전세 끼면 9억 6,000만", "급매 15억 − 전세 5.4억 · 세금 미포함"],
      ["doc", P.sky, "넓은 집 · 큰 대지지분", "전용 75.2㎡ 방3·욕실2 · 대지지분 13.95평"],
      ["train", "#9C8CF2", "용산역 17분 · 한강 400m", "신용산역 19분 · 아이파크몰 17분 (걸어서)"],
    ];
    return page(`<div class="wrap">${blobs}<div class="in">
      <span class="eyebrow">급매 · 베론리버빌 501호 핵심 요약</span>
      <h1>급매로 나온 이유 있는 매물,<br><em>핵심만 모았습니다</em></h1>
      <div class="sub">이촌 한강변, 현대한강과 함께 묶인 빌라 한 채를 한 장으로 정리했습니다</div>
      <div class="hero"><div><small>통합 재건축 시 용적률</small><b>최대 500%</b><span>지금 178.82% → 준주거 상향 · 현대한강·동아그린 통합 재건축 시 (2024.1 지구단위계획)</span></div><div class="ring"><i>약</i><em>2.8배</em></div><u></u><u class="u2"></u></div>
      <div class="grid">${items.map(([ic, bg, t, d], i) => `<div class="card it"><div class="top">${tile(ic, bg)}<span class="no">${i + 2}</span></div><b>${t}</b><span>${d}</span></div>`).join("")}</div>
      <div class="foot"><div class="src">지구단위계획: 서울시 2024.1.24 수정가결·결정도, 2024.1.26 보도 · 규제: 10·15 대책 · 걷는 시간: 카카오맵<br>500%는 통합 재건축 시 준주거 상한 · 방3·욕실2는 매도인 제공 정보</div>${brand}</div>
    </div></div>`, `.hero { position:relative; overflow:hidden; margin-top:26px; border-radius:32px; padding:30px 34px 28px; color:#fff; background:linear-gradient(135deg,#FF8DB2 0%,#E8608C 55%,#FF7A45 100%); box-shadow:0 18px 36px rgba(232,96,140,.32); display:flex; align-items:center; justify-content:space-between; gap:20px; }
      .hero small { display:block; font-size:21px; font-weight:800; opacity:.95; letter-spacing:-0.03em; position:relative; z-index:1; }
      .hero b { display:block; font-size:92px; font-weight:800; letter-spacing:-0.05em; line-height:1.1; margin-top:4px; position:relative; z-index:1; text-shadow:0 4px 18px rgba(150,20,70,.25); }
      .hero span { display:block; font-size:18px; font-weight:700; margin-top:8px; opacity:.96; letter-spacing:-0.04em; line-height:1.45; max-width:620px; position:relative; z-index:1; }
      .hero .ring { flex:none; width:150px; height:150px; border-radius:50%; background:#fff; color:${P.pinkD}; display:flex; flex-direction:column; align-items:center; justify-content:center; box-shadow:0 0 0 8px rgba(255,255,255,.35); position:relative; z-index:1; }
      .hero .ring i { font-style:normal; font-size:18px; font-weight:800; color:${P.muted}; } .hero .ring em { font-style:normal; font-size:40px; font-weight:800; letter-spacing:-0.04em; }
      .hero u { position:absolute; right:150px; bottom:-60px; width:160px; height:160px; border-radius:40px; background:rgba(255,255,255,.14); transform:rotate(24deg); } .hero .u2 { right:-40px; top:-60px; bottom:auto; width:130px; height:130px; background:rgba(255,255,255,.1); }
      .grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:18px; }
      .it { padding:22px 24px 22px; border-radius:28px; } .it .top { display:flex; justify-content:space-between; align-items:flex-start; }
      .it .no { font-size:40px; font-weight:800; color:#E3E6FA; letter-spacing:-0.04em; line-height:1; }
      .it b { display:block; font-size:28px; font-weight:800; letter-spacing:-0.05em; margin-top:16px; } .it > span { display:block; font-size:18.5px; font-weight:700; color:#6A6F95; margin-top:8px; line-height:1.5; letter-spacing:-0.04em; }`);
  },

  // 10. 상담 배너: 매수 브리핑 마지막 장(안전한 계약을 위한 다음 단계 · 상담 및 현장 안내 예약) — 거래 이력 제외
  consult: () => {
    const steps = [["doc", P.indigo, "토지이용계획·등기부 확인", "정비구역 · 권리관계 · 임차인 분석"], ["home", P.mint, "프라이빗 현장 투어", "향·조망 · 채광 · 꼭대기 층 컨디션 체크"], ["coin", P.pink, "맞춤형 사전 심사", "은행 감정가 기반 대출 한도 · 취득세·보유세 세무 상담"]];
    return page(`<div class="wrap" style="padding:56px 56px 40px;">${blobs}<div class="in">
      <span class="eyebrow">이촌 베론리버빌 · 상담 및 현장 안내 예약</span>
      <div style="font-family:${CUTE};font-size:60px;font-weight:800;letter-spacing:-0.04em;line-height:1.24;margin-top:20px;">안전한 계약을 위한<br><span style="color:${P.indigo}">다음 단계</span></div>
      <div class="row">
        <div class="steps">${steps.map(([ic, bg, t, d], i) => `<div class="card st"><span class="n">${i + 1}</span>${tile(ic, bg)}<div><b>${t}</b><span>${d}</span></div></div>`).join("")}</div>
        <div class="bk"><small>상담 및 현장 안내 예약</small><b>${PROFILE.agent} 공인중개사</b>
          <div class="ph">${PHONE}<span>${PROFILE.phone}</span></div>
          <div class="ln">사무실 ${PROFILE.officeTel}</div>
          <div class="ln">${PROFILE.address}<br>${PROFILE.addressDetail}</div>
          <svg width="150" height="120" viewBox="-80 -134 160 150" style="position:absolute;right:10px;bottom:6px;opacity:.95">${mascot(0, 0, 0.82)}</svg><u></u>
        </div>
      </div>
      <div class="ft"><div class="reg">${REG}<br>${PROFILE.address} ${PROFILE.addressDetail}</div>${brand}</div>
    </div></div>`, `.row { display:grid; grid-template-columns:1.25fr 1fr; gap:18px; margin-top:28px; align-items:stretch; }
      .steps { display:flex; flex-direction:column; gap:14px; }
      .st { position:relative; display:flex; gap:18px; align-items:center; padding:20px 22px; border-radius:26px; } .st .n { position:absolute; left:-12px; top:-12px; width:40px; height:40px; border-radius:50%; background:${P.ink}; color:#fff; font-size:21px; font-weight:800; display:flex; align-items:center; justify-content:center; box-shadow:0 6px 14px rgba(35,38,74,.3); }
      .st b { display:block; font-size:25px; font-weight:800; letter-spacing:-0.05em; } .st div span { display:block; font-size:17.5px; font-weight:700; color:#6A6F95; margin-top:5px; letter-spacing:-0.04em; line-height:1.4; }
      .bk { position:relative; overflow:hidden; border-radius:30px; padding:28px 26px; color:#fff; background:linear-gradient(150deg,#86B0FF 0%,#5468E8 60%,#4454D2 100%); box-shadow:0 18px 36px rgba(84,104,232,.32); }
      .bk small { display:block; font-size:19px; font-weight:800; opacity:.92; letter-spacing:-0.03em; } .bk b { display:block; font-family:${CUTE}; font-size:34px; font-weight:800; letter-spacing:-0.04em; margin-top:8px; }
      .bk .ph { display:inline-flex; align-items:center; gap:10px; background:#fff; border-radius:999px; padding:9px 18px; margin-top:18px; box-shadow:0 10px 22px rgba(30,40,120,.25); position:relative; z-index:1; } .bk .ph span { font-size:30px; font-weight:800; color:${P.ink}; letter-spacing:-0.02em; } .bk .ph svg { width:30px; height:30px; }
      .bk .ln { font-size:18px; font-weight:700; opacity:.95; margin-top:12px; line-height:1.45; letter-spacing:-0.03em; position:relative; z-index:1; }
      .bk u { position:absolute; right:-40px; top:-50px; width:150px; height:150px; border-radius:40px; background:rgba(255,255,255,.12); transform:rotate(24deg); }
      .ft { margin-top:24px; display:flex; justify-content:space-between; align-items:flex-end; gap:20px; } .reg { font-size:15.5px; font-weight:700; color:${P.muted}; line-height:1.6; letter-spacing:-0.02em; }`);
  },
};

module.exports = { JOBS };
if (require.main === module) K.runJobs(JOBS, OUT, ONLY);
