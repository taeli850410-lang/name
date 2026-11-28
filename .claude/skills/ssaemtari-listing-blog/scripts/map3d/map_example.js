// [예시] 이촌 베론리버빌 3D 파스텔 지도 2장: 주변 정비 지도(map_zone) · 생활 환경 지도(map_life)
// 1단계 three.js 장면만 그려 PNG + 라벨 좌표(ANCH) → 2단계 ImageMagick 색 보정 → 3단계 HTML 라벨·아래 띠 합성
// 새 매물: 이 파일을 복사해 LST(매물 좌표)·bbox·카메라·anchors(경도,위도)·라벨 문구·groups(강조 단지 이름)를 바꿉니다.
// 실행: GEO_DIR=<geo폴더> NODE_PATH=$(npm root -g) node map_example.js <출력폴더> [map_zone,map_life]
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const SKILL_DIR = process.env.SKILL_DIR || path.join(__dirname, "..", ".."); // 작업 폴더로 복사해 쓸 때는 SKILL_DIR=<스킬 폴더>
const { render, ROADSET, BUILDINGS, WATER } = require(path.join(SKILL_DIR, "scripts", "map3d", "render3d.js"));
const K = require(path.join(SKILL_DIR, "scripts", "pastel", "kit.js"));
const L = K;
const { P, ICON, CUTE, brand, SELLCSS } = K;
const OUT = process.argv[2];
const ONLY = process.argv[3] || "";
fs.mkdirSync(OUT, { recursive: true });
const TMP = path.join(OUT, "_3d"); fs.mkdirSync(TMP, { recursive: true });

const LST = [126.96011, 37.52322];
const BASE = {
  width: 1080, height: 1080, dpr: 2, origin: LST, bbox: [126.9530, 37.5165, 126.9690, 37.5315], exposure: 0.9,
  light: { sky: 0xd0d6ff, ground: 0xa98fea, hemi: 0.95, sun: 0xfff3e6, sunI: 0.95, sunPos: [-1300, 900, 500], shadowSize: 1300 },
  fog: { color: 0xe3e7ff, near: 2600, far: 5200 },
  groundColor: 0xbfcef6, bColor: 0xbfcbf7, tallColor: 0x7f8dec,
  water: { polys: WATER, color: 0x79bdff },
  roads: [{ lines: ROADSET.minor, width: 6, color: 0xf4f5ff }, { lines: ROADSET.major, width: 14, color: 0xffffff, y: 0.12 }, { lines: ROADSET.express, width: 16, color: 0xffffff, y: 0.14 }],
  listing: { name: "베론리버빌", color: 0xff4f8b },
  groups: [
    { key: "kb", names: ["강변아파트", "강서아파트"], color: 0xffd23f, emissive: 0x9a6400, ei: 0.25 },
    { key: "hh", names: ["현대한강아파트"], color: 0x5fd3b0, emissive: 0x1f7a5c, ei: 0.15 },
    { key: "dg", names: ["그린아파트", "동아그린아파트"], color: 0xa98bff, emissive: 0x4b3a9a, ei: 0.15 },
  ],
  buildings: BUILDINGS,
};
const MAPH = 1080, H = 1480;

const CSS = `* { box-sizing:border-box; margin:0; padding:0; }
  body { width:1080px; height:${H}px; font-family:"NanumSquareRound","Pretendard",sans-serif; -webkit-font-smoothing:antialiased; position:relative; overflow:hidden; background:#E3E7FF; }
  .map { position:absolute; left:0; top:0; width:1080px; height:${MAPH}px; background-size:1080px 1080px; }
  .vign { position:absolute; left:0; top:0; width:1080px; height:${MAPH}px; background:radial-gradient(120% 90% at 55% 55%, rgba(255,255,255,0) 66%, rgba(150,140,235,.26) 100%); }
  .pin { position:absolute; transform:translate(-50%,-100%); display:flex; flex-direction:column; align-items:center; }
  .pin .card { background:#fff; border-radius:18px; padding:11px 17px 10px; box-shadow:0 10px 24px rgba(61,76,196,.25); text-align:center; white-space:nowrap; border:2px solid #DADEFB; }
  .pin .card b { display:block; font-size:22px; font-weight:800; color:#23264A; letter-spacing:-0.04em; }
  .pin .card span { display:inline-block; margin-top:5px; font-size:15.5px; font-weight:800; padding:4px 11px; border-radius:999px; letter-spacing:-0.03em; }
  .pin .stem { width:3px; background:linear-gradient(#5468E844,#5468E8); }
  .pin .dot { width:13px; height:13px; border-radius:50%; background:#5468E8; border:3px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,.3); margin-top:-2px; }
  .pin.hero .card { border-radius:22px; border:0; background:linear-gradient(145deg,#FF7AA6,#E8608C); box-shadow:0 14px 30px rgba(232,96,140,.45); padding:12px 20px 11px; }
  .pin.hero .card b { color:#fff; font-size:27px; } .pin.hero .card span { background:#FFF1C9; color:#CC4674; }
  .pin.dn { transform:translate(-50%,0); flex-direction:column-reverse; } .pin.dn .dot { margin-top:0; margin-bottom:-2px; } .pin.dn .stem { background:linear-gradient(#5468E8,#5468E844); }
  .pin.hero .stem { background:linear-gradient(#E8608C44,#E8608C); } .pin.hero .dot { background:#FF4F8B; width:17px; height:17px; }
  .c-y span { background:#FFF1C9; color:#9A6400; } .c-y .dot { background:#EDA100; } .c-y .card { border-color:#FFE08A; }
  .c-m span { background:#D9F5EC; color:#1F7A5C; } .c-m .dot { background:#34B894; } .c-m .card { border-color:#A8E6D3; }
  .c-p span { background:#ECE6FF; color:#5B3B91; } .c-p .dot { background:#8E6CF0; } .c-p .card { border-color:#D2C6FF; }
  .c-b span { background:#E9ECFF; color:#3D4CC4; }
  .tag { position:absolute; transform:translate(-50%,-50%); white-space:nowrap; font-weight:800; }
  .bd { position:absolute; width:0; height:0; }
  .bd .halo { position:absolute; left:-30px; top:-30px; width:60px; height:60px; border-radius:50%; background:rgba(110,96,235,.28); border:3px solid rgba(110,96,235,.55); }
  .bd i { position:absolute; left:-21px; top:-56px; width:42px; height:46px; background:#FFE14D; border:3px solid #fff; border-radius:11px 11px 11px 3px; font-style:normal; font-size:26px; font-weight:800; color:#3D4CC4; display:flex; align-items:center; justify-content:center; box-shadow:0 6px 14px rgba(61,76,196,.35); }
  .bd em { position:absolute; left:0; top:22px; transform:translateX(-50%); font-style:normal; white-space:nowrap; background:#fff; border-radius:14px; padding:7px 14px; font-size:19.5px; font-weight:800; color:#5468E8; box-shadow:0 8px 18px rgba(61,76,196,.25); letter-spacing:-0.03em; }
  .bd em b { color:#23264A; margin-right:7px; }
  .bd.r em { left:38px; top:-20px; transform:none; } .bd.l em { left:auto; right:38px; top:-20px; transform:none; }
  .panel { position:absolute; left:36px; top:36px; padding:22px 26px; border-radius:30px; border:2px solid #DADEFB; background:rgba(255,255,255,.95); box-shadow:0 16px 36px rgba(84,104,232,.2); }
  .chip { display:inline-block; background:#E9ECFF; color:#5468E8; font-weight:800; font-size:18px; padding:6px 14px; border-radius:999px; }
  .ttl { font-family:${CUTE}; color:#23264A; font-size:37px; font-weight:800; letter-spacing:-0.04em; margin-top:10px; line-height:1.22; }
  .sub { color:#6A6F95; font-weight:700; font-size:18px; margin-top:9px; line-height:1.5; letter-spacing:-0.02em; }
  .lg { display:flex; gap:14px; margin-top:12px; flex-wrap:wrap; } .lg span { display:inline-flex; align-items:center; gap:7px; font-size:16.5px; font-weight:800; color:#4D5280; } .lg i { width:16px; height:16px; border-radius:5px; }
  .strip { position:absolute; left:0; top:${MAPH}px; width:1080px; height:${H - MAPH}px; background:linear-gradient(180deg,#EEF0FF,#FFF1F7); padding:28px 40px 0; display:grid; grid-template-columns:repeat(3,1fr); gap:16px; align-content:start; }
  .strip .it { background:#fff; border:2px solid #DADEFB; border-radius:26px; padding:20px 16px 18px; text-align:center; box-shadow:0 12px 26px rgba(84,104,232,.12); }
  .strip .ic { width:70px; height:70px; border-radius:22px; margin:0 auto 11px; display:flex; align-items:center; justify-content:center; }
  .strip b { display:block; font-size:22.5px; font-weight:800; color:#23264A; letter-spacing:-0.05em; } .strip span { display:block; font-size:16px; font-weight:700; color:#8286AB; margin-top:6px; letter-spacing:-0.04em; line-height:1.4; }
  .strip .ft { grid-column:1 / 4; display:flex; justify-content:space-between; align-items:flex-end; gap:20px; margin-top:6px; } .strip .ft > span { font-size:14.5px; color:#8286AB; font-weight:700; line-height:1.5; margin:0; text-align:left; }
  .brand { display:flex; align-items:center; gap:9px; font-size:19px; font-weight:800; color:#3D4CC4; white-space:nowrap; }`;

const at = (A, k, dx = 0, dy = 0) => { const a = A[k]; if (!a) throw new Error("no anchor " + k); return `left:${(a[0] + dx).toFixed(1)}px;top:${(a[1] + dy).toFixed(1)}px;`; };
const pin = (A, k, title, chip, cls, h, dx = 0) => `<div class="pin ${cls}" style="${at(A, k, dx)}"><div class="card"><b>${title}</b>${chip ? `<span>${chip}</span>` : ""}</div><div class="stem" style="height:${h}px"></div><div class="dot"></div></div>`;
const COLS = { "c-m": "#34B894", "c-p": "#8E6CF0", "c-y": "#EDA100", "c-b": "#5468E8" };
const callout = (A, k, title, chip, cls, dx, dy) => {
  const a = A[k]; if (!a) throw new Error("no anchor " + k);
  const [x, y] = a, cx = x + dx, cy = y + dy, col = COLS[cls] || "#5468E8";
  return `<svg style="position:absolute;left:0;top:0;width:1080px;height:${MAPH}px;overflow:visible;pointer-events:none"><line x1="${x}" y1="${y}" x2="${cx}" y2="${cy}" stroke="${col}" stroke-width="3" stroke-linecap="round"/></svg>`
    + `<div style="position:absolute;left:${x}px;top:${y}px;width:15px;height:15px;margin:-7.5px 0 0 -7.5px;border-radius:50%;background:${col};border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3);"></div>`
    + `<div class="pin ${cls}" style="left:${cx}px;top:${cy}px;transform:translate(-50%,${dy < 0 ? "-100%" : "0"});"><div class="card"><b>${title}</b>${chip ? `<span>${chip}</span>` : ""}</div></div>`;
};
const badge = (A, k, n, name, dist, cls = "") => `<div class="bd ${cls}" style="${at(A, k)}"><span class="halo"></span><i>${n}</i><em><b>${name}</b>${dist}</em></div>`;
const strip = (items, foot) => `<div class="strip">${items.map(([ic, bg, t, d]) => `<div class="it"><div class="ic" style="background:${bg};color:${bg}"><svg width="44" height="44" viewBox="0 0 60 60">${ICON[ic]}</svg></div><b>${t}</b><span>${d}</span></div>`).join("")}<div class="ft"><span>${foot}</span>${brand}</div></div>`;

const JOBS = {
  map_zone: {
    cam: { fov: 36, pos: [150, 640, -860], target: [-210, 0, 40] },
    anchors: { lst: { ll: LST, y: 17 }, kb: { ll: [126.95925, 37.52358], y: 20 }, hh: { ll: [126.9576, 37.5234], y: 64 }, dg: { ll: [126.95805, 37.52405], y: 60 },
      ibd: { ll: [126.9600, 37.5272], y: 4 }, river: { ll: [126.9545, 37.5185], y: 0 }, bridge: { ll: [126.95996, 37.5196], y: 0 } },
    overlay: (A) => `
      ${callout(A, "hh", "현대한강", "383% → 통합 재건축 시 500%", "c-m", 175, -150)}
      ${callout(A, "dg", "동아그린", "384% → 통합 재건축 시 500%", "c-p", 110, 150)}
      ${callout(A, "kb", "강변·강서", "39층 · 209가구 계획", "c-y", -60, 95)}
      ${pin(A, "lst", "베론리버빌", "이 글의 매물 · 결정도상 현대한강과 묶임", "hero", 150)}
      <div class="tag" style="left:540px;top:1012px;"><div style="background:rgba(255,255,255,.94);border:2px solid #DADEFB;border-radius:18px;padding:10px 18px;text-align:center;box-shadow:0 10px 22px rgba(61,76,196,.2);"><div style="font-size:21px;color:#23264A;letter-spacing:-0.04em;">↓ 용산국제업무지구(옛 정비창) 방향</div><div style="font-size:15.5px;color:#5468E8;margin-top:4px;">매물 북쪽 약 400m · 이 일대가 남쪽 관문</div></div></div>
      <div class="tag" style="${at(A, "river", 190, -10)}color:#2F7FD0;font-size:30px;text-shadow:0 0 8px #fff,0 0 14px #fff;">한강</div>
      <div class="panel" style="width:580px;">
        <span class="chip">이촌아파트지구 지구단위계획 지도</span>
        <div class="ttl">현대한강과 묶인 자리,<br>용적률 500%까지</div>
        <div class="sub">결정도: 베론리버빌은 현대한강과 함께 묶인 잔여지(통합개발 권장)<br>현대한강·동아그린 통합 재건축 시 준주거(500%) 상향</div>
        <div class="lg"><span><i style="background:#FF4F8B"></i>매물</span><span><i style="background:#5FD3B0"></i>현대한강</span><span><i style="background:#A98BFF"></i>동아그린</span><span><i style="background:#FFD23F"></i>강변·강서</span></div>
      </div>
      ${strip([["chart", P.pink, "용적률 최대 500%", "현대한강·동아그린 통합 재건축 시<br>3종 300% → 준주거 500%"], ["home", P.mint, "현대한강과 함께 묶임", "지구단위계획 결정도 기준<br>잔여지 통합개발 권장 · 높이 40m"], ["pin", P.indigo, "국제업무지구 남쪽 관문", "2025.11 기공식<br>한강대교에서 들어가는 첫 입구"]],
        "건물·도로·한강: VWorld · 지구단위계획: 서울시 2024.1.24 수정가결·결정도, 2024.1.26 보도 · 강변·강서: 2026.6 서울시 발표<br>500%는 통합 재건축·공공기여 조건의 상한이며, 범위·용적률은 정비계획에서 정해집니다")}`,

  },
  map_life: {
    cam: { fov: 34, pos: [1250, 1450, 1250], target: [260, 0, -260] },
    anchors: { lst: { ll: LST, y: 17 }, stn: { ll: [126.96482, 37.53008], y: 4 }, sy: { ll: [126.96827, 37.52963], y: 4 }, ip: { ll: [126.9641, 37.5287], y: 30 },
      sch: { ll: [126.96507, 37.52525], y: 16 }, br: { ll: [126.95996, 37.5196], y: 0 }, river: { ll: [126.9520, 37.5205], y: 0 } },
    overlay: (A) => `
      ${badge(A, "stn", 1, "용산역", "걸어서 17분", "r")}
      ${badge(A, "sy", 2, "신용산역", "걸어서 19분", "l")}
      ${badge(A, "ip", 3, "아이파크몰", "걸어서 17분", "l")}
      ${badge(A, "sch", 4, "서울한강초", "걸어서 12분", "r")}
      ${pin(A, "lst", "베론리버빌", "이 글의 매물", "hero", 92)}
      <div class="panel" style="width:500px;">
        <span class="chip">베론리버빌 생활 환경 지도</span>
        <div class="ttl">걸어서 닿는 곳,<br>번호로 보기</div>
        <div class="sub">걷는 시간은 카카오맵 도보 길찾기 기준<br>출발: 이촌로 114 (베론리버빌)</div>
      </div>
      ${strip([["train", P.indigo, "용산역 17분 · 신용산역 19분", "1호선·경의중앙선·KTX · 4호선<br>카카오맵 도보 기준"], ["basket", P.pink, "아이파크몰 17분", "용산역과 붙은 대형 쇼핑몰<br>마트·영화관·식당가"], ["tree", P.mint, "한강까지 직선 약 400m", "이촌한강공원(서부이촌 구간)<br>직선 약 500m"]],
        "건물·도로·한강: VWorld · 걷는 시간: 카카오맵 도보(2026.11.18 조회, 출발 이촌로 114)<br>직선거리는 좌표 기준이며 실제 걷는 길은 더 깁니다")}`,
  },
};

(async () => {
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("console", (m) => console.log("[page]", m.text()));
  for (const [name, job] of Object.entries(JOBS)) {
    if (ONLY && !ONLY.split(",").includes(name)) continue;
    const raw = path.join(TMP, name + "_raw.png"), graded = path.join(TMP, name + "_grade.png");
    const cfg = { ...BASE, cam: job.cam, anchors: job.anchors };
    await render(page, raw, { w: 1080, h: 1080, cfg, overlay: "", bg: "#E3E7FF" });
    const A = await page.evaluate(() => window.ANCH);
    console.log(name, JSON.stringify(Object.fromEntries(Object.entries(A).map(([k, v]) => [k, v.map(Math.round)]))));
    execFileSync("convert", [raw, "-modulate", "100,180,100", "-level", "5%,100%,0.95", graded]);
    const bg = "data:image/png;base64," + fs.readFileSync(graded).toString("base64");
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>${L.CSS.replace(/body \{[^}]*\}/, "")}${CSS}${SELLCSS}</style></head><body><div class="map" style="background-image:url(${bg})"></div><div class="vign"></div>${job.overlay(A)}</body></html>`;
    await page.setViewportSize({ width: 1080, height: H });
    await page.setContent(html, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(OUT, name + ".png"), clip: { x: 0, y: 0, width: 1080, height: H } });
    console.log("wrote", name);
  }
  await browser.close();
})();
