// 3D 장면 + HTML 오버레이 → PNG (three.js 0.149 · VWorld 건물/도로/한강 GeoJSON)
// 필요한 것: scripts/get_assets.sh 로 받은 three.min.js, conv_geo.py 로 만든 geo 폴더
//   GEO_DIR=<geo 폴더> THREE_JS=<three.min.js 경로> 환경변수로 위치를 알려 줍니다.
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const SKILL = path.join(__dirname, "..", "..");
const THREE_PATH = process.env.THREE_JS || path.join(SKILL, ".cache", "three", "package", "build", "three.min.js");
const G = process.env.GEO_DIR || path.join(process.cwd(), "geo");
const THREE_JS = fs.readFileSync(THREE_PATH, "utf8");
const SCENE_JS = fs.readFileSync(path.join(__dirname, "scene.js"), "utf8");
const BUILDINGS = JSON.parse(fs.readFileSync(path.join(G, "buildings.json"), "utf8"));
const WATER = fs.existsSync(path.join(G, "water.json")) ? JSON.parse(fs.readFileSync(path.join(G, "water.json"), "utf8")) : [];
const ROADS = JSON.parse(fs.readFileSync(path.join(G, "roads.json"), "utf8"));

// 큰 길로 굵게 그릴 도로 이름 — 지역마다 MAJOR_ROADS 환경변수(쉼표 구분)로 바꿉니다.
const MAJOR = new Set((process.env.MAJOR_ROADS || "이촌로,강변북로,한강대로,청파로,원효로,서빙고로,새창로,양녕로,노들로,올림픽대로,이촌로.강변북로.연결길").split(","));
function roadLines(pred) {
  const out = [];
  for (const f of ROADS.features) {
    const n = f.properties.road_name || "";
    if (!pred(n, f.properties)) continue;
    const g = f.geometry; const lines = g.type === "LineString" ? [g.coordinates] : g.coordinates;
    for (const line of lines) out.push(line);
  }
  return out;
}
const ROADSET = {
  major: roadLines((n) => MAJOR.has(n) && !/고속/.test(n)),
  minor: roadLines((n) => !MAJOR.has(n)),
  express: roadLines((n, p) => /도시고속국도/.test(p.rd_rank_h || "")),
};


const BASE_CSS = `
* { box-sizing:border-box; margin:0; padding:0; }
body { width:var(--w); height:var(--h); font-family:"Pretendard",sans-serif; -webkit-font-smoothing:antialiased; overflow:hidden; }
#bg { position:absolute; inset:0; }
#c { position:absolute; left:0; top:0; }
#ov { position:absolute; inset:0; pointer-events:none; }
.pin { position:absolute; transform:translate(-50%,-100%); display:flex; flex-direction:column; align-items:center; }
.pin .card { background:rgba(255,255,255,.93); border-radius:16px; padding:12px 18px 11px; box-shadow:0 10px 28px rgba(16,30,24,.22), 0 2px 6px rgba(16,30,24,.12); text-align:center; white-space:nowrap; border:1px solid rgba(255,255,255,.7); }
.pin .card b { display:block; font-size:21px; font-weight:800; color:#15211C; letter-spacing:-0.02em; }
.pin .card span { display:inline-block; margin-top:5px; font-size:14.5px; font-weight:700; padding:3px 10px; border-radius:999px; }
.pin .stem { width:2px; background:linear-gradient(#15211C55,#15211C); }
.pin .dot { width:12px; height:12px; border-radius:50%; background:#15211C; border:3px solid #fff; box-shadow:0 2px 6px rgba(0,0,0,.3); margin-top:-2px; }
.pin.hero .card { background:linear-gradient(145deg,#24563F,#173B2E); border:1px solid rgba(229,196,120,.6); }
.pin.hero .card b { color:#fff; font-size:25px; } .pin.hero .card span { background:#E5C478; color:#173B2E; }
.pin.hero .dot { background:#E5C478; width:16px; height:16px; }
.s-done span { background:#E3EFE7; color:#1E4D3B; } .s-mid span { background:#F1E4C3; color:#7A5512; } .s-early span { background:#EDE7F6; color:#5B3B91; }
.tag { position:absolute; transform:translate(-50%,-50%); font-weight:800; white-space:nowrap; }
.panel { position:absolute; background:rgba(255,255,255,.86); backdrop-filter:blur(10px); border-radius:24px; box-shadow:0 16px 40px rgba(16,30,24,.18); border:1px solid rgba(255,255,255,.8); }
.eyebrow { font-size:19px; font-weight:800; color:#B5862A; letter-spacing:.02em; }
.ttl { font-size:44px; font-weight:900; color:#15211C; letter-spacing:-0.035em; line-height:1.18; margin-top:8px; }
.sub { font-size:19.5px; font-weight:600; color:#4A5852; margin-top:10px; line-height:1.5; letter-spacing:-0.01em; }
.foot { position:absolute; left:0; right:0; bottom:0; padding:16px 40px 18px; display:flex; justify-content:space-between; align-items:center; background:linear-gradient(0deg, rgba(15,30,24,.82), rgba(15,30,24,.0)); color:rgba(255,255,255,.88); font-size:15px; font-weight:600; }
.foot b { color:#E5C478; font-size:17px; font-weight:800; }
`;

async function render(page, name, { w, h, cfg, overlay, css = "", bg, post = "" }) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>:root{--w:${w}px;--h:${h}px}${BASE_CSS}${css}</style></head>
  <body><div id="bg" style="background:${bg}"></div><canvas id="c"></canvas><div id="ov">${overlay}</div>
  <script>${THREE_JS}</script>
  <script>window.CFG=${JSON.stringify(cfg)};</script>
  <script>${SCENE_JS}</script>
  <script>
    for (const el of document.querySelectorAll('[data-a]')) {
      const a = window.ANCH[el.dataset.a]; if (!a) continue;
      const st = el.querySelector('.stem'); if (st) st.style.height = (el.dataset.h || 60) + 'px';
      el.style.left = (a[0] + (+el.dataset.dx || 0)) + 'px'; el.style.top = (a[1] + (+el.dataset.dy || 0)) + 'px';
    }
  </script>${post ? `<script>${post}</script>` : ""}</body></html>`;
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(html, { waitUntil: "load", timeout: 300000 });
  await page.waitForFunction(() => window.DONE === true, null, { timeout: 300000 });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: name, clip: { x: 0, y: 0, width: w, height: h } });
}

module.exports = { render, ROADSET, BUILDINGS, WATER };
