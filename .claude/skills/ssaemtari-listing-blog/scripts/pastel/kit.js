// 쌤태리 파스텔 디자인 키트 — 모든 매물 그림이 함께 쓰는 색·글꼴·캐릭터·배지·실행기
// 쓰는 법: const K = require("./kit.js"); K.runJobs(JOBS, 출력폴더, "cover,card");
// 글꼴: 제목 나눔스퀘어 ExtraBold(CUTE) · 본문 나눔스퀘어라운드 · 배지 프리텐다드 + Noto Color Emoji
// 차트 색은 dataviz 검증 팔레트(인디고 #5468E8 · 핑크 #E8608C · 민트 #34B894 · 노랑 #EDA100)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const SKILL = path.join(__dirname, "..", "..");
// 중개사무소 정보(상담 배너·브랜드). profile.json 이 없으면 profile.example.json(빈칸)을 씁니다.
const PROFILE = JSON.parse(fs.readFileSync(fs.existsSync(path.join(SKILL, "profile.json")) ? path.join(SKILL, "profile.json") : path.join(SKILL, "profile.example.json"), "utf8"));
const BRAND = PROFILE.brand;
// 급매 스티커 글꼴(귀염발랄체 부분 글꼴). scripts/get_assets.sh 가 만듭니다. 없으면 프리텐다드로 대신합니다.
const SELLF_PATH = process.env.SELL_FONT || path.join(SKILL, ".cache", "sell.ttf");
const SELLF = fs.existsSync(SELLF_PATH) ? fs.readFileSync(SELLF_PATH).toString("base64") : "";
const P = {
  ink: "#23264A", ink2: "#4D5280", muted: "#8286AB", line: "#E7E9FB", border: "#DADEFB",
  indigo: "#5468E8", indigoD: "#3D4CC4", indigoL: "#E9ECFF", lav: "#B4A9F7",
  pink: "#E8608C", pinkD: "#CC4674", pinkL: "#FFE1EC", yellow: "#EDA100", yellowD: "#D08A00", yellowL: "#FFF1C9",
  sky: "#5AA9F2", skyL: "#DDEEFF", mint: "#34B894", mintL: "#D9F5EC", grayBar: "#DADDF3", grayDot: "#9CA2CB",
};
const FF = `"NanumSquareRound","Pretendard",sans-serif`;
const CUTE = `'NanumSquare','NanumSquareRound',sans-serif`; // 그림 제목 글꼴: 나눔스퀘어(네이버 에디터 글꼴과 통일)

const CSS = `
* { box-sizing:border-box; margin:0; padding:0; }
body { font-family:${FF}; color:${P.ink}; width:1080px; -webkit-font-smoothing:antialiased; }
.wrap { width:1080px; padding:54px 52px 38px; position:relative; overflow:hidden; background:linear-gradient(165deg,#EAEDFF 0%,#F5F0FF 46%,#FFF1F7 100%); }
.blob { position:absolute; border-radius:50%; filter:blur(60px); opacity:.55; pointer-events:none; }
.in { position:relative; }
.eyebrow { display:inline-flex; align-items:center; gap:8px; background:#fff; border:2px solid ${P.border}; color:${P.indigo}; font-weight:800; font-size:21px; padding:9px 18px; border-radius:999px; letter-spacing:-0.02em; }
h1 { font-family:${CUTE}; font-size:56px; font-weight:800; letter-spacing:-0.04em; line-height:1.26; margin-top:18px; color:${P.ink}; }
h1 em { font-style:normal; color:${P.indigo}; }
.sub { font-size:23px; color:#6A6F95; font-weight:700; margin-top:12px; line-height:1.5; letter-spacing:-0.02em; }
.card { background:#fff; border-radius:32px; border:2px solid ${P.border}; box-shadow:0 16px 36px rgba(84,104,232,.13); }
.foot { margin-top:26px; display:flex; justify-content:space-between; align-items:flex-end; gap:22px; }
.foot .src { font-size:15.5px; color:${P.muted}; line-height:1.6; font-weight:700; letter-spacing:-0.01em; }
.brand { display:flex; align-items:center; gap:9px; font-size:19px; font-weight:800; color:${P.indigoD}; white-space:nowrap; }
svg text { font-family:${FF}; }
`;
const blobs = `<div class="blob" style="left:-120px;top:-100px;width:420px;height:420px;background:#C9D0FF"></div><div class="blob" style="right:-140px;top:180px;width:440px;height:440px;background:#FFD2E3"></div><div class="blob" style="left:240px;bottom:-200px;width:520px;height:420px;background:#D9F0FF"></div>`;

// ---- 직접 그린 일러스트 ----
function bld(x, y, w, h, { k = 26, c = ["#8C99FF", "#6673E6", "#BCC4FF"], cols = 2, rows = 3, door = false, lit = [] } = {}) {
  const [front, side, top] = c; const ky = k * 0.55;
  let s = `<polygon points="${x + w},${y - h} ${x + w + k},${y - h - ky} ${x + w + k},${y - ky} ${x + w},${y}" fill="${side}"/>`;
  s += `<polygon points="${x},${y - h} ${x + k},${y - h - ky} ${x + w + k},${y - h - ky} ${x + w},${y - h}" fill="${top}"/>`;
  s += `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${front}"/>`;
  const padX = w * 0.14, padTop = h * 0.09, usable = h * (door ? 0.6 : 0.8), cw = (w - padX * 2) / cols, ch = usable / rows;
  for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
    const on = lit.includes(r * cols + i);
    s += `<rect x="${x + padX + i * cw + cw * 0.14}" y="${y - h + padTop + r * ch + ch * 0.16}" width="${cw * 0.72}" height="${ch * 0.66}" rx="4" fill="${on ? "#FFE8A3" : "#F4F6FF"}"/>`;
  }
  if (door) s += `<rect x="${x + w / 2 - w * 0.14}" y="${y - h * 0.24}" width="${w * 0.28}" height="${h * 0.24}" rx="6" fill="#FFF6DC"/>`;
  return s;
}
const PERI = ["#8C99FF", "#6673E6", "#BCC4FF"], LAVC = ["#B5AAFB", "#9184EC", "#D8D1FF"], SKYC = ["#8DC3FF", "#5E9FEA", "#C5E1FF"], PINKC = ["#FFA9C6", "#EE7FA6", "#FFD0E0"];
function cluster(x, y, s = 1) { // 바닥 가운데 (x,y)
  return `<g transform="translate(${x},${y}) scale(${s})">
    <ellipse cx="10" cy="10" rx="330" ry="34" fill="#5468E8" opacity=".10"/>
    ${bld(-300, 0, 110, 150, { c: LAVC, cols: 3, rows: 3, lit: [1, 5] })}
    ${bld(60, -6, 130, 230, { c: SKYC, cols: 3, rows: 5, lit: [2, 7, 10] })}
    ${bld(-170, 6, 170, 320, { c: PERI, cols: 4, rows: 6, door: true, lit: [3, 9, 12, 18], k: 34 })}
    ${bld(210, 8, 100, 120, { c: PINKC, cols: 2, rows: 2, door: true, lit: [1] })}
  </g>`;
}
function mascot(x, y, s = 1) { // 집 캐릭터, 바닥 가운데 (x,y)
  return `<g transform="translate(${x},${y}) scale(${s})">
    <ellipse cx="0" cy="6" rx="66" ry="10" fill="#5468E8" opacity=".13"/>
    <rect x="30" y="-128" width="18" height="36" rx="6" fill="${P.pinkD}"/>
    <rect x="-54" y="-80" width="108" height="84" rx="20" fill="#fff" stroke="${P.border}" stroke-width="3"/>
    <path d="M-74,-68 L-6,-126 Q0,-131 6,-126 L74,-68 Q80,-58 68,-58 L-68,-58 Q-80,-58 -74,-68 Z" fill="${P.pink}"/>
    <circle cx="-20" cy="-40" r="7" fill="${P.ink}"/><circle cx="20" cy="-40" r="7" fill="${P.ink}"/>
    <circle cx="-17.5" cy="-42.5" r="2.3" fill="#fff"/><circle cx="22.5" cy="-42.5" r="2.3" fill="#fff"/>
    <path d="M-10,-25 Q0,-14 10,-25" fill="none" stroke="${P.ink}" stroke-width="4" stroke-linecap="round"/>
    <circle cx="-36" cy="-27" r="8" fill="#FFB5CD" opacity=".85"/><circle cx="36" cy="-27" r="8" fill="#FFB5CD" opacity=".85"/>
  </g>`;
}
const brandMark = `<svg width="34" height="34" viewBox="-80 -134 160 146">${mascot(0, 0, 1)}</svg>`;
const brandBase = `<div class="brand">${brandMark}${BRAND}</div>`;
function medal(n) {
  const c = { 1: ["#F7C948", "#E0A800"], 2: ["#C5CBDC", "#9FA6BD"], 3: ["#E3AB78", "#C4874C"] }[n];
  if (c) return `<svg width="54" height="62" viewBox="0 0 54 62"><path d="M15,36 L9,60 L21,53 L27,61 L33,53 L45,60 L39,36 Z" fill="${c[1]}"/><circle cx="27" cy="25" r="23" fill="${c[0]}"/><circle cx="27" cy="25" r="17" fill="none" stroke="#fff" stroke-width="2.5" opacity=".75"/><text x="27" y="34.5" text-anchor="middle" font-size="27" font-weight="800" fill="#fff">${n}</text></svg>`;
  return `<svg width="54" height="62" viewBox="0 0 54 62"><circle cx="27" cy="25" r="22" fill="#EEF0FF" stroke="${P.border}" stroke-width="2"/><text x="27" y="34.5" text-anchor="middle" font-size="26" font-weight="800" fill="#6B73B5">${n}</text></svg>`;
}
const ICON = {
  train: `<rect x="15" y="9" width="30" height="34" rx="9" fill="#fff"/><rect x="20" y="15" width="20" height="12" rx="3.5" fill="currentColor"/><circle cx="23" cy="35" r="3" fill="currentColor"/><circle cx="37" cy="35" r="3" fill="currentColor"/><path d="M21,45 L16,52 M39,45 L44,52" stroke="#fff" stroke-width="4" stroke-linecap="round"/>`,
  basket: `<path d="M12,25 H48 L44,48 Q43.5,51 40,51 H20 Q16.5,51 16,48 Z" fill="#fff"/><path d="M21,25 L27,11 M39,25 L33,11" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M24,33 V43 M30,33 V43 M36,33 V43" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>`,
  cross: `<rect x="10" y="10" width="40" height="40" rx="12" fill="#fff"/><path d="M30,19 V41 M19,30 H41" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>`,
  tree: `<circle cx="30" cy="24" r="16" fill="#fff"/><circle cx="19" cy="31" r="10" fill="#fff"/><circle cx="41" cy="31" r="10" fill="#fff"/><rect x="27" y="34" width="6" height="18" rx="3" fill="#fff"/>`,
  tram: `<path d="M22,8 L30,3 L38,8" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M30,3 V13" stroke="#fff" stroke-width="3.5"/><rect x="9" y="13" width="42" height="30" rx="10" fill="#fff"/><rect x="14" y="19" width="13" height="11" rx="3" fill="currentColor"/><rect x="33" y="19" width="13" height="11" rx="3" fill="currentColor"/><circle cx="20" cy="48" r="4" fill="#fff"/><circle cx="40" cy="48" r="4" fill="#fff"/>`,
};
ICON.pin = `<path d="M30,7 C19,7 12,15 12,25 C12,38 30,53 30,53 C30,53 48,38 48,25 C48,15 41,7 30,7 Z" fill="#fff"/><circle cx="30" cy="25" r="7.5" fill="currentColor"/>`;
ICON.home = `<path d="M8,29 L30,10 L52,29" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M15,28 V50 H45 V28 L30,15 Z" fill="#fff"/><rect x="25" y="36" width="10" height="14" rx="3" fill="currentColor"/>`;
ICON.cal = `<rect x="10" y="13" width="40" height="38" rx="9" fill="#fff"/><rect x="10" y="13" width="40" height="11" rx="5" fill="#fff"/><path d="M20,8 V18 M40,8 V18" stroke="#fff" stroke-width="5" stroke-linecap="round"/><rect x="17" y="30" width="8" height="7" rx="2" fill="currentColor"/><rect x="29" y="30" width="8" height="7" rx="2" fill="currentColor"/><rect x="17" y="40" width="8" height="7" rx="2" fill="currentColor"/>`;
const tile = (name, bg) => `<div style="flex:none;width:92px;height:92px;border-radius:26px;background:${bg};display:flex;align-items:center;justify-content:center;box-shadow:0 8px 18px ${bg}55;color:${bg}"><svg width="60" height="60" viewBox="0 0 60 60">${ICON[name]}</svg></div>`;
const eok = (v) => (v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? (v % 10000).toLocaleString() + "만" : ""}` : `${v.toLocaleString()}만`);
const PHONE = `<svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="17" fill="${P.indigo}"/><path d="M11.5,9.5 q2,-1.5 3.6,0.6 l1.6,2.4 q1,1.8 -0.7,3 q-1,0.8 0.9,3 q2,2.2 3.2,1.3 q1.4,-1.5 3.1,-0.4 l2.2,1.7 q1.9,1.7 0.2,3.6 q-3.6,3.4 -10,-3 q-6.4,-6.6 -4.1,-12.2z" fill="#fff"/></svg>`;
const CHECK = (c = P.mint) => `<svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="15" fill="${c}"/><path d="M8.5,15.5 L13,20 L21.5,10.5" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CROSS = (c = "#B9BEDD") => `<svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="15" fill="${c}"/><path d="M10,10 L20,20 M20,10 L10,20" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></svg>`;
const BANG = (c = P.yellow) => `<svg width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="15" fill="${c}"/><path d="M15,8 V17" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><circle cx="15" cy="22" r="2.2" fill="#fff"/></svg>`;
ICON.stairs = `<path d="M10,48 H22 V38 H32 V28 H42 V18 H52" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
ICON.chart = `<rect x="11" y="32" width="9" height="17" rx="3" fill="#fff"/><rect x="25.5" y="22" width="9" height="27" rx="3" fill="#fff"/><rect x="40" y="12" width="9" height="37" rx="3" fill="#fff"/>`;
ICON.key = `<circle cx="22" cy="24" r="11" fill="none" stroke="#fff" stroke-width="6"/><path d="M30,32 L47,49 M40,42 L45,37 M44,46 L49,41" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;
ICON.doc = `<path d="M16,9 H36 L46,19 V51 H16 Z" fill="#fff"/><path d="M22,28 H40 M22,36 H40 M22,44 H33" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>`;
ICON.coin = `<circle cx="30" cy="30" r="20" fill="#fff"/><text x="30" y="38.5" text-anchor="middle" font-size="22" font-weight="800" fill="currentColor" font-family="NanumSquareRound">₩</text>`;
ICON.crane = `<path d="M18,52 V14 M18,14 H48 M18,22 L28,14 M44,14 V26" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none"/><rect x="38" y="26" width="12" height="9" rx="2.5" fill="#fff"/><rect x="11" y="49" width="16" height="5" rx="2" fill="#fff"/>`;
const SELLCSS = `${SELLF ? `@font-face{font-family:'SellPop';src:url(data:font/ttf;base64,${SELLF});}` : ''}
.brandwrap{display:flex;flex-direction:column;align-items:flex-end;gap:15px;flex:none;}
.sell{position:relative;display:inline-flex !important;align-items:center;gap:7px;font-style:normal;font-family:Pretendard,'NanumSquareRound',sans-serif !important;font-weight:900;font-size:23px !important;line-height:1.2;letter-spacing:-0.04em;padding:9px 18px 9px 13px;border-radius:18px;background:#fff;border:2.5px solid #23264A;box-shadow:4px 4px 0 #23264A;transform:rotate(-3deg);white-space:nowrap;margin:0 !important;color:#23264A !important;}
.sell .e{display:inline !important;font-family:'Noto Color Emoji' !important;font-size:22px !important;margin:0 !important;color:inherit !important;line-height:1 !important;}
.sell .t{display:inline !important;font-family:Pretendard,'NanumSquareRound',sans-serif !important;font-size:23px !important;margin:0 !important;font-weight:900 !important;letter-spacing:-0.04em !important;background:linear-gradient(90deg,#FF3D8B,#8A5CFF);-webkit-background-clip:text;background-clip:text;color:transparent !important;}
.sell:after{content:"";position:absolute;right:26px;top:-11px;width:16px;height:16px;background:#fff;border-left:2.5px solid #23264A;border-top:2.5px solid #23264A;transform:rotate(45deg);}`;

// 브랜드 + '매도 문의도 환영' 말풍선 배지 (모든 그림의 브랜드 자리에 들어갑니다)
const brand = `<div class="brandwrap">${brandBase}<i class="sell"><span class="e">📣</span><span class="t">${PROFILE.sellBadge}</span></i></div>`;
const page = (body, extra = "") => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${SELLCSS}${extra}</style></head><body>${body}</body></html>`;
const photo = (dir, f) => "data:image/jpeg;base64," + fs.readFileSync(path.join(dir, f)).toString("base64");
const REG = `${PROFILE.office} · 공인중개사 ${PROFILE.agent} · 등록번호 ${PROFILE.regNo}`;

// JOBS = { 이름: () => html } 를 1080px 폭, 2배 해상도 PNG 로 찍습니다. 높이는 내용에 맞춰 자동.
async function runJobs(JOBS, OUT, ONLY = "") {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1080, height: 1000 }, deviceScaleFactor: 2 });
  const pg = await ctx.newPage();
  for (const [name, fn] of Object.entries(JOBS)) {
    if (ONLY && !ONLY.split(",").includes(name)) continue;
    await pg.setContent(fn(), { waitUntil: "load" });
    await pg.evaluate(() => document.fonts.ready);
    const h = await pg.evaluate(() => Math.ceil(document.body.firstElementChild.getBoundingClientRect().height));
    await pg.setViewportSize({ width: 1080, height: h });
    await pg.screenshot({ path: path.join(OUT, name + ".png"), clip: { x: 0, y: 0, width: 1080, height: h } });
    console.log(name, h);
  }
  await browser.close();
}

module.exports = { PROFILE, BRAND, P, FF, CUTE, CSS, SELLCSS, ICON, tile, mascot, cluster, bld, blobs, brand, brandBase, medal, page, photo, REG, eok, PHONE, CHECK, CROSS, BANG, runJobs, PERI, LAVC, SKYC, PINKC };
