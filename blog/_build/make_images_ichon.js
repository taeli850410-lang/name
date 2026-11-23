// 이촌동 베론리버빌 글에 넣을 인포그래픽 9장을 만든다 (HTML → Playwright 스크린샷, 가로 1080px PNG).
// 사용법: FONT_DIR=<Pretendard woff2 폴더> NODE_PATH=$(npm root -g) node make_images_ichon.js <출력 폴더>
//   폰트 준비: npm pack pretendard@1.3.9 && tar xzf pretendard-1.3.9.tgz → package/dist/web/static/woff2
// 숫자는 content_ichon_beron.js 와 같은 자료(건축물대장·국토부 실거래·한국부동산원·서울시 발표)에서 가져온다.
// 연락처가 들어가는 상담 배너는 만들지 않는다.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || 'assets');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR) { console.error('FONT_DIR 가 필요합니다'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

const INK = '#1d2433', SUB = '#4a5263', MUTED = '#7a8191', BLUE = '#3b5bdb', PINK = '#e64980', GRID = '#e6e8ee', OTHER = '#b9c0cc';
const font = w => `@font-face{font-family:P;font-weight:${w};src:url(file://${FONT_DIR}/Pretendard-${{ 400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }[w]}.woff2) format('woff2')}`;
const CSS = [400, 600, 700, 800].map(font).join('\n') + `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:P,sans-serif;color:${INK};-webkit-font-smoothing:antialiased;width:720px;background:#fff;word-break:keep-all}
.card{width:720px;padding:40px 40px 26px;background:linear-gradient(160deg,#eef0ff 0%,#f5f3ff 55%,#fdf0f5 100%)}
.kicker{display:inline-block;background:#fff;color:${BLUE};font-weight:700;font-size:14px;padding:7px 14px;border-radius:999px;box-shadow:0 1px 3px rgba(30,40,90,.10)}
h1{font-size:34px;line-height:1.28;font-weight:800;margin:16px 0 8px;letter-spacing:-.6px}
h1 em{font-style:normal;color:${BLUE}}
.sub{font-size:15px;color:${SUB};line-height:1.6}
.panel{background:#fff;border-radius:18px;padding:22px 24px;margin-top:20px;box-shadow:0 2px 12px rgba(40,50,110,.07)}
.ptitle{font-size:15px;font-weight:700;margin-bottom:14px}
.foot{display:flex;justify-content:space-between;align-items:flex-end;gap:18px;margin-top:18px;font-size:11.5px;color:${MUTED};line-height:1.55}
.brand{font-weight:800;color:${BLUE};font-size:14px;white-space:nowrap}
.brand::before{content:'⌂ ';}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
.stat{background:#fff;border-radius:16px;padding:18px 20px;box-shadow:0 2px 12px rgba(40,50,110,.07)}
.stat .l{font-size:13px;color:${SUB};font-weight:600}
.stat .v{font-size:28px;font-weight:800;margin:4px 0 2px;letter-spacing:-.5px}
.stat .d{font-size:12px;color:${MUTED}}
.note{background:#f6f7fb;border-radius:12px;padding:12px 14px;font-size:13px;color:${SUB};line-height:1.6;margin-top:14px}
.warn{display:flex;gap:10px;align-items:flex-start;background:#fff;border-radius:14px;padding:14px 16px;margin-top:14px;font-size:13.5px;line-height:1.6;color:${SUB};box-shadow:0 2px 12px rgba(40,50,110,.07)}
.warn b{color:${PINK}}
.ic{flex:none;width:22px;height:22px;border-radius:50%;background:#f08c00;color:#fff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center}
`;
const foot = src => `<div class="foot"><div>${src}</div><div class="brand">쌤태리 부동산 컨설팅</div></div>`;
const page = inner => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${inner}</body></html>`;

// 가로 막대 (0 기준선, 4px 둥근 끝, 값은 막대 끝에)
function hbars(rows, max, { labelW = 210, barH = 20, gap = 16, ref, W = 400 } = {}) {
  return `<div style="position:relative">` + rows.map(r => `
    <div style="display:flex;align-items:center;margin-bottom:${gap}px">
      <div style="width:${labelW}px;flex:none;padding-right:12px">
        <div style="font-size:14px;font-weight:${r.focus ? 800 : 600};color:${INK}">${r.name}</div>
        ${r.desc ? `<div style="font-size:11.5px;color:${MUTED};margin-top:1px">${r.desc}</div>` : ''}
      </div>
      <div style="position:relative;width:${W}px;height:${barH}px">
        <div style="position:absolute;left:0;top:0;height:${barH}px;width:${(r.v / max) * W}px;background:${r.color || (r.focus ? PINK : OTHER)};border-radius:0 4px 4px 0"></div>
        <div style="position:absolute;top:50%;transform:translateY(-50%);left:${(r.v / max) * W + 8}px;font-size:14px;font-weight:${r.focus ? 800 : 600};white-space:nowrap;color:${INK}">${r.label}</div>
      </div>
    </div>`).join('') +
    (ref ? `<div style="position:absolute;top:-6px;bottom:${gap - 6}px;left:${labelW + (ref.v / max) * W}px;border-left:1.5px solid #5c6475"></div>
      <div style="position:absolute;top:-24px;left:${labelW + (ref.v / max) * W - 60}px;width:120px;text-align:center;font-size:11.5px;font-weight:700;color:#5c6475">${ref.label}</div>` : '') + `</div>`;
}

const IMAGES = {};

// 1. 대표 이미지 (정사각형)
IMAGES['ichon_01_thumb'] = `<div class="card" style="height:720px;display:flex;flex-direction:column">
  <div><span class="kicker">이촌 한강변 · 추천매물</span></div>
  <h1 style="font-size:44px;margin-top:22px">현대한강과 함께,<br><em>용적률 500%</em>까지</h1>
  <div class="sub" style="font-size:17px">베론리버빌 501호 · 다세대 · 5층 중 5층(꼭대기 층)</div>
  <div class="panel" style="display:flex;align-items:baseline;gap:14px;padding:24px 28px;margin-top:26px">
    <div style="font-size:18px;font-weight:700;color:${SUB}">매매가</div>
    <div style="font-size:64px;font-weight:800;letter-spacing:-1.5px;color:${PINK}">15억</div>
    <div style="font-size:20px;font-weight:700;color:${SUB}">급매</div>
  </div>
  <div class="grid2">
    <div class="stat"><div class="l">대지지분</div><div class="v">13.95평</div><div class="d">대지 111.6평 ÷ 8세대</div></div>
    <div class="stat"><div class="l">전용면적</div><div class="v">22.75평</div><div class="d">75.2㎡ · 방 3 · 욕실 2</div></div>
    <div class="stat"><div class="l">필요 자금 (전세 승계)</div><div class="v">9억6,000만</div><div class="d">세금 미포함</div></div>
    <div class="stat"><div class="l">실거주 의무</div><div class="v">없음</div><div class="d">토지거래허가 대상 아님</div></div>
  </div>
  <div style="flex:1"></div>
  ${foot('매물 현황 2026.11.23 기준 · 매물은 실시간 확인이 필요합니다')}
</div>`;

// 2. 용적률
IMAGES['ichon_02_far'] = `<div class="card">
  <span class="kicker">이촌아파트지구 · 2024.1 지구단위계획 전환</span>
  <h1>통합 재건축이면<br><em>용적률 500%</em>까지 열립니다</h1>
  <div class="panel" style="padding-top:40px">
    ${hbars([
      { name: '베론리버빌 (지금)', desc: '추천 매물 · 다세대', v: 178.82, label: '178.82%', focus: true },
      { name: '현대한강', desc: '아파트 · 1997', v: 383, label: '383%' },
      { name: '동아그린', desc: '아파트 · 1999', v: 384, label: '384%' },
      { name: '통합 재건축 시', desc: '준주거지역 상한', v: 500, label: '최대 500%', color: BLUE },
    ], 560, { labelW: 170, ref: { v: 300, label: '3종 일반주거 상한 300%' } })}
    <div class="note" style="margin-top:6px">현대한강·동아그린은 이미 300%를 넘어, 용도지역을 올리는 통합 재건축이 아니면 재건축이 어려웠습니다.</div>
  </div>
  <div class="grid2">
    <div class="stat"><div class="l">501호 대지지분</div><div class="v">13.95평</div><div class="d">대지 111.6평 ÷ 8세대 · 46.11㎡</div></div>
    <div class="stat"><div class="l">용적률 상한</div><div class="v">약 2.8배</div><div class="d">178.82% → 통합 재건축 시 500%</div></div>
  </div>
  ${foot('자료: 건축물대장(베론리버빌), 서울시 이촌아파트지구 지구단위계획(2024.1)과 보도.<br>통합 재건축·공공기여 조건이며, 실제 용적률은 정비계획에서 정해집니다.')}
</div>`;

// 3. 진행 단계
const steps = [
  ['done', '지구단위계획 전환', '2024.1 서울시 수정가결 · 재건축의 첫 문'],
  ['next', '통합 재건축 추진 · 정비계획 수립', '현대한강 일대 · 다음 단계'],
  ['', '조합설립인가', '이후 투기과열지구 조합원 지위 양도 제한'],
  ['', '사업시행인가', ''],
  ['', '관리처분인가', ''],
  ['', '이주 · 착공', ''],
];
IMAGES['ichon_03_steps'] = `<div class="card">
  <span class="kicker">재건축 진행 상황 · 2026.11 기준</span>
  <h1>지금 어디까지<br><em>왔을까요?</em></h1>
  <div class="panel">
    ${steps.map(([st, t, d], i) => `<div style="display:flex;gap:14px;position:relative;padding-bottom:${i < steps.length - 1 ? 16 : 0}px">
      ${i < steps.length - 1 ? `<div style="position:absolute;left:13px;top:28px;bottom:0;border-left:2px solid ${GRID}"></div>` : ''}
      <div style="flex:none;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;
        ${st === 'done' ? `background:${BLUE};color:#fff` : st === 'next' ? `background:#fff;color:${PINK};border:2.5px solid ${PINK}` : `background:#f1f3f7;color:${MUTED}`}">${st === 'done' ? '✓' : i + 1}</div>
      <div style="padding-top:3px">
        <div style="font-size:15.5px;font-weight:${st ? 800 : 600};color:${st ? INK : SUB}">${t}${st === 'next' ? ` <span style="font-size:12px;font-weight:700;color:#fff;background:${PINK};border-radius:999px;padding:2px 8px;margin-left:4px">다음</span>` : ''}</div>
        ${d ? `<div style="font-size:12.5px;color:${MUTED};margin-top:2px">${d}</div>` : ''}
      </div></div>`).join('')}
  </div>
  <div class="panel">
    <div class="ptitle">주변은 먼저 움직이고 있습니다</div>
    <div style="display:flex;gap:12px;margin-bottom:10px"><div style="flex:none;width:8px;border-radius:4px;background:${BLUE}"></div>
      <div><div style="font-size:14.5px;font-weight:700">강변·강서아파트 · 2026.6 정비계획 변경 수정가결</div><div style="font-size:12.5px;color:${MUTED}">최고 39층 · 209세대, 준주거 상향</div></div></div>
    <div style="display:flex;gap:12px"><div style="flex:none;width:8px;border-radius:4px;background:${BLUE}"></div>
      <div><div style="font-size:14.5px;font-weight:700">용산국제업무지구 · 2025.11.27 기공식</div><div style="font-size:12.5px;color:${MUTED}">2028년 도로·공원 등 기반시설 완공 목표</div></div></div>
  </div>
  ${foot('자료: 서울시 발표·보도(2024.1 지구단위계획, 2025.11 기공식, 2026.6 도시계획위원회).<br>목표 일정은 바뀔 수 있습니다.')}
</div>`;

// 4. 입지
const walk = [['서울한강초', '', 12], ['용산역', '1호선 · 경의중앙선 · KTX', 17], ['아이파크몰', '', 17], ['신용산역', '4호선', 19]];
IMAGES['ichon_04_location'] = `<div class="card">
  <span class="kicker">입지 · 베론리버빌에서</span>
  <h1>국제업무지구 남쪽 관문,<br><em>한강대교 북단 400m</em></h1>
  <div class="panel">
    <div class="ptitle">걸어서 (분)</div>
    ${hbars(walk.map(([n, d, m]) => ({ name: n, desc: d, v: m, label: `약 ${m}분`, color: BLUE })), 24, { labelW: 200 })}
  </div>
  <div class="grid2">
    <div class="stat"><div class="l">한강대교 북단</div><div class="v">약 400m</div><div class="d">직선거리</div></div>
    <div class="stat"><div class="l">용산국제업무지구</div><div class="v">북쪽 약 400m</div><div class="d">옛 용산 정비창 부지 · 직선거리</div></div>
  </div>
  ${foot('도보 시간: 카카오맵 도보 길찾기 기준 · 직선거리: 지도 좌표 기준.<br>시간대와 경로에 따라 달라질 수 있습니다.')}
</div>`;

// 5. 3.3㎡당 가격 비교
const price = [
  ['★ 추천 매물', '다세대 2002 · 75.2㎡ · 15억 급매', 6594, true],
  ['강변 (1971)', '66.08㎡ · 14.4억 · 2026.9', 7204],
  ['동아그린 (1999)', '84.82㎡ · 21.4억 · 2026.9', 8340],
  ['동아그린 (1999)', '48.76㎡ · 14.2억 · 2026.7', 9627],
  ['현대한강 (1997)', '84.88㎡ · 25.8억 · 2026.9', 10048],
  ['동아그린 (1999)', '59.58㎡ · 18.8억 · 2026.7', 10431],
  ['동아그린 (1999)', '43.02㎡ · 16억 · 2026.6', 12295],
];
const man = v => v >= 10000 ? `${Math.floor(v / 10000)}억${v % 10000 ? (v % 10000).toLocaleString() + '만' : ''}` : `${v.toLocaleString()}만`;
IMAGES['ichon_05_price'] = `<div class="card">
  <span class="kicker">가격 비교 · 전용 3.3㎡당</span>
  <h1>이촌 한강변 7건 중<br><em>3.3㎡당 가장 낮은 값</em></h1>
  <div class="panel">
    ${hbars(price.map(([n, d, v, f]) => ({ name: n, desc: d, v, label: man(v), focus: f })), 13000, { labelW: 220, barH: 18, gap: 14, W: 280 })}
  </div>
  ${foot('아파트: 국토교통부 실거래(중개거래), 토지거래허가 대상. 추천 매물은 매도 호가.<br>3.3㎡당 가격은 전용면적 기준입니다.')}
</div>`;

// 6. 매매가격지수 (한국부동산원, 도심권 연립·다세대, 2026.6=100)
const idx = [['2025.10', 92.84], ['2025.11', 93.94], ['2025.12', 95.11], ['2026.01', 96.13], ['2026.02', 96.91], ['2026.03', 97.68], ['2026.04', 98.36], ['2026.05', 99.11], ['2026.06', 100.00], ['2026.07', 100.85], ['2026.08', 101.64], ['2026.09', 102.68], ['2026.10', 103.65]];
{
  const W = 600, H = 250, L = 40, R = 70, T = 16, Bm = 30, y0 = 90, y1 = 106;
  const x = i => L + (i / (idx.length - 1)) * (W - L - R), y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - Bm);
  const pts = idx.map(([, v], i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [90, 95, 100, 105];
  const svg = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" font-family="P" >
    <rect x="${x(9)}" y="${T}" width="${x(12) - x(9)}" height="${H - T - Bm}" fill="${PINK}" opacity="0.07"/>
    <text x="${(x(9) + x(12)) / 2}" y="${T + 14}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${PINK}">최근 3개월 +2.8%</text>
    ${ticks.map(t => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${GRID}" stroke-width="1"/><text x="${L - 8}" y="${y(t) + 4}" text-anchor="end" font-size="11.5" fill="${MUTED}">${t}</text>`).join('')}
    ${[0, 3, 6, 9, 12].map(i => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="${MUTED}">${idx[i][0].slice(2).replace('.', '.')}</text>`).join('')}
    <polygon points="${x(0)},${y(y0)} ${pts} ${x(12)},${y(y0)}" fill="${BLUE}" opacity="0.10"/>
    <polyline points="${pts}" fill="none" stroke="${BLUE}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${[0, 9, 12].map(i => `<circle cx="${x(i)}" cy="${y(idx[i][1])}" r="5" fill="${BLUE}" stroke="#fff" stroke-width="2"/>`).join('')}
    <text x="${x(0) + 8}" y="${y(idx[0][1]) + 18}" font-size="12.5" font-weight="700" fill="${INK}">92.84</text>
    <text x="${x(12) + 10}" y="${y(idx[12][1]) + 4}" font-size="13" font-weight="800" fill="${INK}">103.65</text>
  </svg>`;
  IMAGES['ichon_06_index'] = `<div class="card">
    <span class="kicker">한국부동산원 · 도심권 연립·다세대 매매가격지수</span>
    <h1>최근 1년 <em>+11.6%</em>,<br>오름세가 이어지고 있습니다</h1>
    <div class="panel"><div class="ptitle">매매가격지수 (2026.6 = 100) · 2025.10 ~ 2026.10</div>${svg}</div>
    ${foot('도심권 = 종로구 · 중구 · 용산구. 자료: 한국부동산원 R-ONE 월간 매매가격지수(연립/다세대).<br>지수는 지역 전체 흐름이며 개별 매물의 가격 변화와는 다를 수 있습니다.')}
  </div>`;
}

// 7. 주목할 5가지 이유
const reasons = [
  ['현대한강과 묶인 자리', '지구단위계획 결정도상 현대한강과 함께 묶인 잔여지 · 통합개발 권장'],
  ['용적률 178% → 최대 500%', '통합 재건축 시 상한 약 2.8배 · 대지지분 13.95평'],
  ['같은 값에 더 넓게', '동아그린 48㎡보다 8,000만 원 더, 넓이는 약 8평 더'],
  ['국제업무지구 남쪽 관문', '옛 용산 정비창 부지가 북쪽 약 400m'],
  ['실거주 의무 없음', '토지거래허가 대상이 아닌 다세대 · 전세 안고 매수 가능'],
];
IMAGES['ichon_07_reasons'] = `<div class="card">
  <span class="kicker">추천 매물 · 베론리버빌 501호</span>
  <h1>다른 매물보다<br><em>주목할 5가지 이유</em></h1>
  <div class="panel">
    ${reasons.map(([t, d], i) => `<div style="display:flex;gap:14px;align-items:flex-start;${i ? `border-top:1px solid ${GRID};padding-top:14px;` : ''}margin-bottom:14px">
      <div style="flex:none;width:34px;height:34px;border-radius:10px;background:${i === 0 ? PINK : BLUE};color:#fff;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center">${i + 1}</div>
      <div><div style="font-size:17px;font-weight:800">${t}</div><div style="font-size:13.5px;color:${SUB};margin-top:3px;line-height:1.5">${d}</div></div></div>`).join('')}
  </div>
  ${foot('잔여지·통합개발 권장은 이촌아파트지구 지구단위계획 결정도 기준이며, 실제 재건축 범위는 정비계획에서 정해집니다.')}
</div>`;

// 8. 필요 자금
{
  const W = 560, total = 15, jeon = 5.4, need = 9.6, g = 2;
  const wJ = W * jeon / total - g / 2, wN = W * need / total - g / 2;
  IMAGES['ichon_08_money'] = `<div class="card">
    <span class="kicker">필요 자금 · 전세 승계 시</span>
    <h1>15억 매물,<br>처음 필요한 돈은 <em>9억6,000만 원</em></h1>
    <div class="panel">
      <div class="ptitle">매매가 15억 원</div>
      <div style="display:flex;gap:${g}px;width:${W}px;height:34px">
        <div style="width:${wN}px;background:${BLUE};border-radius:4px 0 0 4px"></div>
        <div style="width:${wJ}px;background:${OTHER};border-radius:0 4px 4px 0"></div>
      </div>
      <div style="display:flex;gap:${g}px;width:${W}px;margin-top:8px;font-size:13.5px">
        <div style="width:${wN}px"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${BLUE};margin-right:6px"></span><b>필요 자금 9억6,000만</b></div>
        <div style="width:${wJ}px"><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${OTHER};margin-right:6px"></span><b>전세 승계 5억4,000만</b></div>
      </div>
      <div style="margin-top:18px;border-top:1px solid ${GRID};padding-top:14px;font-size:15px;line-height:2">
        <div style="display:flex;justify-content:space-between"><span>매매가</span><b>15억 원</b></div>
        <div style="display:flex;justify-content:space-between"><span>− 전세 보증금 <span style="color:${MUTED};font-size:12.5px">(같은 층 새 전세 · 2026.8)</span></span><b>5억4,000만 원</b></div>
        <div style="display:flex;justify-content:space-between;font-size:18px;border-top:1px solid ${GRID};margin-top:4px;padding-top:6px"><b>= 필요 자금</b><b style="color:${BLUE}">9억6,000만 원</b></div>
      </div>
      <div class="note">취득세 등 세금과 중개보수는 포함하지 않았습니다. 이촌동 아파트는 토지거래허가로 2년 실거주 의무가 있어 전세를 안고 사기 어렵습니다.</div>
    </div>
    ${foot('전세: 국토교통부 전월세 실거래(2026.8, 5층 전용 75.2㎡ 신규 전세).')}
  </div>`;
}

// 9. 규제 비교
const rules = [
  ['토지거래허가', ['x', '받아야 함'], ['o', '대상 아님']],
  ['2년 실거주', ['x', '의무'], ['o', '의무 없음']],
  ['전세 끼고 매수', ['x', '사실상 어려움'], ['o', '가능']],
  ['입주 시점', ['i', '허가 뒤 직접 입주'], ['o', '매도인과 협의']],
  ['주택담보대출', ['i', '규제지역 LTV 40%'], ['i', '규제지역 LTV 40%']],
];
const mark = k => k === 'o' ? `<span style="display:inline-flex;width:20px;height:20px;border-radius:50%;background:#2f9e44;color:#fff;font-size:12px;font-weight:800;align-items:center;justify-content:center;margin-right:8px">✓</span>`
  : k === 'x' ? `<span style="display:inline-flex;width:20px;height:20px;border-radius:50%;background:#c3c8d2;color:#fff;font-size:12px;font-weight:800;align-items:center;justify-content:center;margin-right:8px">✕</span>`
  : `<span style="display:inline-flex;width:20px;height:20px;border-radius:50%;background:#868ea0;color:#fff;font-size:12px;font-weight:800;align-items:center;justify-content:center;margin-right:8px">!</span>`;
IMAGES['ichon_09_rules'] = `<div class="card">
  <span class="kicker">10·15 대책 토지거래허가 · 2026.12.31까지</span>
  <h1>같은 이촌동,<br><em>다른 규칙</em>이 적용됩니다</h1>
  <div class="sub">허가 대상은 아파트, 그리고 아파트 동이 하나라도 있는 단지의 연립·다세대입니다. 베론리버빌은 아파트 동이 없는 다세대 1개 동입니다.</div>
  <div class="panel" style="padding:18px 20px">
    <div style="display:grid;grid-template-columns:130px 1fr 1fr;gap:0 10px;align-items:center">
      <div></div>
      <div style="background:#f1f3fb;border-radius:12px;padding:10px;text-align:center"><div style="font-weight:800;font-size:15px">이촌동 아파트</div><div style="font-size:11.5px;color:${MUTED}">현대한강 · 동아그린 · 강변 등</div></div>
      <div style="background:${PINK};border-radius:12px;padding:10px;text-align:center;color:#fff"><div style="font-weight:800;font-size:15px">베론리버빌 501호</div><div style="font-size:11.5px;opacity:.9">추천 매물 · 다세대</div></div>
      ${rules.map(([h, a, b]) => `<div style="font-size:13.5px;color:${SUB};padding:13px 0;border-top:1px solid ${GRID}">${h}</div>
        <div style="font-size:14.5px;font-weight:700;padding:13px 0 13px 10px;border-top:1px solid ${GRID};display:flex;align-items:center">${mark(a[0])}${a[1]}</div>
        <div style="font-size:14.5px;font-weight:700;padding:13px 0 13px 10px;border-top:1px solid ${GRID};display:flex;align-items:center">${mark(b[0])}${b[1]}</div>`).join('')}
    </div>
  </div>
  <div class="warn"><div class="ic">!</div><div>지정 기간이 끝나기 전 <b>연장·조정</b>될 수 있고, 지번마다 다른 허가구역이 겹칠 수 있어 계약 전 <b>토지이음</b>에서 해당 지번을 꼭 확인합니다.</div></div>
  ${foot('국토교통부·서울시 10·15 부동산 대책(2025.10.15 발표, 10.20 시행) 기준.<br>대출 한도는 주택 가격 구간·소득·보유 주택 수에 따라 달라집니다.')}
</div>`;

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 720, height: 800 }, deviceScaleFactor: 1.5 });
  const pg = await ctx.newPage();
  const tmp = path.join(OUT, '_tmp.html');
  for (const [name, html] of Object.entries(IMAGES)) {
    fs.writeFileSync(tmp, page(html));
    await pg.goto('file://' + tmp);
    await pg.evaluate(() => document.fonts.ready);
    const el = await pg.$('.card');
    const box = await el.boundingBox();
    await el.screenshot({ path: path.join(OUT, name + '.png') });
    console.log(name, Math.round(box.width * 1.5) + 'x' + Math.round(box.height * 1.5));
  }
  fs.unlinkSync(tmp);
  await browser.close();
})();
