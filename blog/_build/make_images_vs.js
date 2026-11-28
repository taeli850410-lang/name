// '일반 재개발 vs 도심복합개발' 글의 [이미지 5] 사업 기간 그림을 서울시 발표 수치로 다시 만든다.
// (원래 그림의 '21년 → 18.5년 → 12년'은 서울시 발표 '18.5년 → 13년(신통 1.0) → 12년(신통 2.0)'과 달라 교체)
// 나머지 6장은 받은 원고의 그림을 그대로 쓴다. 같은 디자인(남색 라벨 · 흰 카드)에 맞춰 가로 2160px로 만든다.
// 사용법: FONT_DIR=<Pretendard woff2 폴더> NODE_PATH=$(npm root -g) node make_images_vs.js <출력 폴더>
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || '.');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR) { console.error('FONT_DIR 가 필요합니다'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

const NAVY = '#1e3a5f', INK = '#16202e', SUB = '#5a6372', MUTED = '#8a93a3', LINE = '#e3e7ee';
const font = w => `@font-face{font-family:P;font-weight:${w};src:url(file://${FONT_DIR}/Pretendard-${{ 400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }[w]}.woff2) format('woff2')}`;

const bars = [
  { name: '기존', note: '서울 정비사업 평균', v: 18.5, color: '#9fb3d1' },
  { name: '신통 1.0', note: '정비구역 지정 5년 → 2년', v: 13, color: '#2b6cb0' },
  { name: '신통 2.0 목표', note: '사업시행인가 이후 1년 더 단축', v: 12, color: NAVY },
];
const W = 560, MAX = 20;
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
${[400, 600, 700, 800].map(font).join('\n')}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:P,sans-serif;color:${INK};-webkit-font-smoothing:antialiased;width:1080px;background:#f6f7fa;word-break:keep-all}
.card{width:1080px;padding:56px 56px 44px;background:#f6f7fa}
.kicker{display:inline-block;background:${NAVY};color:#fff;font-weight:700;font-size:22px;padding:10px 18px;border-radius:8px}
h1{font-size:50px;font-weight:800;margin:26px 0 12px;letter-spacing:-1px}
.sub{font-size:24px;color:${SUB}}
.row{display:flex;align-items:center;margin-top:34px}
.lab{width:250px;flex:none}
.lab b{display:block;font-size:26px;font-weight:800;color:${NAVY}}
.lab span{display:block;font-size:17px;color:${MUTED};margin-top:4px}
.bar{height:62px;border-radius:0 6px 6px 0}
.val{font-size:40px;font-weight:800;margin-left:18px;white-space:nowrap}
.axis{display:flex;margin:22px 0 0 250px;width:${W}px;justify-content:space-between;font-size:16px;color:${MUTED};border-top:1.5px solid ${LINE};padding-top:8px}
.cards{display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:40px}
.c{background:#fff;border:1.5px solid ${LINE};border-radius:14px;padding:26px 28px;font-size:21px;line-height:1.6;color:${SUB}}
.c b{display:block;font-size:23px;color:${INK};margin-bottom:6px}
.foot{margin-top:30px;font-size:17px;color:${MUTED};line-height:1.6}
</style></head><body><div class="card">
  <span class="kicker">사업 기간</span>
  <h1>서울 재개발, 18.5년 → 12년 목표</h1>
  <div class="sub">신속통합기획 1.0으로 13년, 2.0으로 12년. 실적이 아니라 목표치입니다</div>
  ${bars.map(b => `<div class="row"><div class="lab"><b>${b.name}</b><span>${b.note}</span></div>
    <div class="bar" style="width:${(b.v / MAX) * W}px;background:${b.color}"></div><div class="val">${b.v}년</div></div>`).join('')}
  <div class="axis">${[0, 5, 10, 15, 20].map(t => `<span>${t}</span>`).join('')}</div>
  <div class="cards">
    <div class="c" style="border-left:7px solid #0f766e"><b>왜 도심복합이 빠르다고 하나?</b>'추진위·조합설립' 구간이 아예 없고, 인허가를 통합심의로 묶기 때문입니다.</div>
    <div class="c" style="border-left:7px solid #d4a017"><b>그래도 착각 금물</b>2021년 첫 후보지 발표 뒤 5년이 지난 지금, 서울 공공 도심복합 지구들은 시공사 협약·보상 단계를 지나는 중입니다.</div>
  </div>
  <div class="foot">출처: 서울시 신속통합기획 2.0 발표(2025.9) · 정비사업 전체 평균 기간 기준 · 도심복합 진행 상황은 2026년 언론 보도 종합</div>
</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const pg = await (await browser.newContext({ viewport: { width: 1080, height: 900 }, deviceScaleFactor: 2 })).newPage();
  const tmp = path.join(OUT, '_tmp.html');
  fs.writeFileSync(tmp, html);
  await pg.goto('file://' + tmp);
  await pg.evaluate(() => document.fonts.ready);
  const el = await pg.$('.card');
  await el.screenshot({ path: path.join(OUT, 'vs_05_period.png') });
  const box = await el.boundingBox();
  console.log('vs_05_period', Math.round(box.width * 2) + 'x' + Math.round(box.height * 2));
  fs.unlinkSync(tmp);
  await browser.close();
})();
