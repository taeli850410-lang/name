// 마천2구역 '멈췄던 시계' 글의 인포그래픽 5장 + 매물 카드 1장 (초록 톤, 가로 1080px PNG). 숫자는 content_macheon2_clock.js 와 같다.
// 사용법: FONT_DIR=<Pretendard woff2 폴더> NODE_PATH=$(npm root -g) node make_images_macheon2_clock.js <출력 폴더>
// ONLY=m2c_09_listing_card 처럼 주면 그 이미지만 다시 뽑는다.
// 연락처가 들어가는 상담 배너는 만들지 않는다.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || '.');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR) { console.error('FONT_DIR 가 필요합니다'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });

const INK = '#1d2b1f', SUB = '#4b5a4d', MUTED = '#7d8a7f', GREEN = '#2f9e44', DG = '#1e6b31', LG = '#e6f4e2', OR = '#e8590c', GRID = '#e3ebe0', OTHER = '#b9c7b5';
const font = w => `@font-face{font-family:P;font-weight:${w};src:url(file://${FONT_DIR}/Pretendard-${{ 400: 'Regular', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }[w]}.woff2) format('woff2')}`;
const CSS = [400, 600, 700, 800].map(font).join('\n') + `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:P,sans-serif;color:${INK};-webkit-font-smoothing:antialiased;width:720px;background:#fff;word-break:keep-all}
.card{width:720px;padding:38px 38px 24px;background:linear-gradient(165deg,#eef8e8 0%,#f6fbef 55%,#fffbea 100%);position:relative}
.kicker{display:inline-block;background:#fff;color:${DG};font-weight:700;font-size:14px;padding:7px 14px;border-radius:999px;box-shadow:0 1px 3px rgba(30,80,30,.12)}
h1{font-size:34px;line-height:1.28;font-weight:800;margin:16px 0 8px;letter-spacing:-.6px}
h1 em{font-style:normal;color:${GREEN}}
.sub{font-size:15px;color:${SUB};line-height:1.6}
.panel{background:#fff;border-radius:18px;padding:22px 24px;margin-top:18px;box-shadow:0 2px 12px rgba(30,80,30,.08)}
.ptitle{font-size:15px;font-weight:700;margin-bottom:14px}
.foot{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;margin-top:16px;font-size:11.5px;color:${MUTED};line-height:1.55}
.brand{text-align:right;white-space:nowrap}
.brand b{display:block;font-weight:800;color:${DG};font-size:13.5px}
.brand span{display:inline-block;margin-top:5px;background:#fff;border:2px solid ${INK};border-radius:999px;padding:3px 11px;font-size:12px;font-weight:800;color:#d6336c}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}
.stat{background:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 2px 12px rgba(30,80,30,.08)}
.stat .l{font-size:13px;color:${SUB};font-weight:600}
.stat .v{font-size:26px;font-weight:800;margin:3px 0 1px;letter-spacing:-.5px}
.stat .d{font-size:12px;color:${MUTED}}
.note{background:#f4f8f1;border-radius:12px;padding:12px 14px;font-size:13px;color:${SUB};line-height:1.6;margin-top:14px}
`;
const foot = src => `<div class="foot"><div>${src}</div><div class="brand"><b>쌤태리 부동산 컨설팅</b><span>매도 문의도 환영!</span></div></div>`;
const page = inner => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${inner}</body></html>`;
const clock = (s = 120) => `<svg width="${s}" height="${s}" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#fff" stroke="${GREEN}" stroke-width="8"/>
  ${[...Array(12)].map((_, i) => { const a = i * Math.PI / 6; return `<line x1="${60 + 40 * Math.sin(a)}" y1="${60 - 40 * Math.cos(a)}" x2="${60 + 46 * Math.sin(a)}" y2="${60 - 46 * Math.cos(a)}" stroke="${DG}" stroke-width="${i % 3 ? 2 : 4}" stroke-linecap="round"/>`; }).join('')}
  <line x1="60" y1="60" x2="60" y2="26" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><line x1="60" y1="60" x2="84" y2="70" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
  <circle cx="60" cy="60" r="6" fill="${OR}"/><path d="M104 40 a50 50 0 0 1 4 26" fill="none" stroke="${OR}" stroke-width="6" stroke-linecap="round"/><path d="M100 64 l8 6 l5 -9" fill="none" stroke="${OR}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function hbars(rows, max, { labelW = 210, barH = 22, gap = 16, W = 300 } = {}) {
  return rows.map(r => `<div style="display:flex;align-items:center;margin-bottom:${gap}px">
    <div style="width:${labelW}px;flex:none;padding-right:12px"><div style="font-size:14.5px;font-weight:${r.focus ? 800 : 600}">${r.name}</div>${r.desc ? `<div style="font-size:11.5px;color:${MUTED};margin-top:1px">${r.desc}</div>` : ''}</div>
    <div style="position:relative;width:${W}px;height:${barH}px">
      <div style="position:absolute;left:0;top:0;height:${barH}px;width:${(r.v / max) * W}px;background:${r.color || (r.focus ? OR : OTHER)};border-radius:0 4px 4px 0"></div>
      ${r.v2 ? `<div style="position:absolute;left:${(r.v / max) * W + 2}px;top:0;height:${barH}px;width:${((r.v2 - r.v) / max) * W - 2}px;background:${r.color || OTHER};opacity:.45;border-radius:0 4px 4px 0"></div>` : ''}
      <div style="position:absolute;top:50%;transform:translateY(-50%);left:${((r.v2 || r.v) / max) * W + 8}px;font-size:15px;font-weight:${r.focus ? 800 : 700};white-space:nowrap">${r.label}</div>
    </div></div>`).join('');
}

const IMAGES = {};

// 1. 대표 이미지
IMAGES['m2c_01_thumb'] = `<div class="card" style="height:720px;display:flex;flex-direction:column">
  <div style="display:flex;justify-content:space-between;align-items:flex-start">
    <div><span class="kicker">송파구 마천동 · 거여·마천 뉴타운</span><br><span class="kicker" style="margin-top:8px;background:${LG}">조합창립총회 마침 · 조합설립인가 추진</span></div>
    ${clock(108)}
  </div>
  <h1 style="font-size:44px;margin-top:20px">마천2구역,<br>멈췄던 시계가<br><em>다시 도는 골목</em></h1>
  <div class="panel" style="display:flex;align-items:baseline;gap:14px;padding:20px 26px;margin-top:14px">
    <div style="font-size:18px;font-weight:700;color:${SUB}">매매가</div>
    <div style="font-size:60px;font-weight:800;letter-spacing:-1.5px;color:${OR}">11.5억</div>
    <div style="font-size:16px;font-weight:700;color:${SUB}">다세대 · 2005년 · 5층 중 2층</div>
  </div>
  <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
    <div class="stat"><div class="l">마천역</div><div class="v">도보 4분</div><div class="d">5호선 · 위례선 출발역</div></div>
    <div class="stat"><div class="l">대지지분</div><div class="v">9.95평</div><div class="d">비슷한 매물 6개 중 2위</div></div>
    <div class="stat"><div class="l">새 단지</div><div class="v">1,729세대</div><div class="d">최고 41층 13개 동</div></div>
  </div>
  <div style="flex:1"></div>
  ${foot('매물 현황 2026년 12월 기준 · 매물은 실시간 확인이 필요합니다')}
</div>`;

// 2. 사업 단계 (네이버 글 '멈췄던 시계, 다시 돌기 시작했습니다'와 같은 구성)
{
  const stages = ['구역 지정', '추진위 승인', '창립총회', '조합설립인가', '사업시행인가', '관리처분', '착공·입주'];
  const now = 2;
  const ev = [
    ['2005~2014', '재정비촉진지구 지정 → 구역 해제', '거여·마천 뉴타운으로 지정됐다가 2014년 해제', MUTED],
    ['2022.12~2024.03', '신속통합기획 후보지 선정 → 기획안 확정', '권리산정기준일 2022.1.28 (보도)', GREEN],
    ['2025.05', '재정비촉진구역 지정 고시', '약 7만7,000㎡ · 13개 동 · 1,729세대 · 최고 41층', GREEN],
    ['2026.04.17', '조합설립추진위원회 승인', '', GREEN],
    ['2026.12.03', '조합 창립총회 · 11개 안건 가결', '토지등소유자 1,029명 중 669명 참석 · 초대 조합장 선출', OR],
    ['다음 단계', '조합설립인가 → 시공사 선정', '연내 인가 신청, 2027년 상반기 시공사 선정 목표 (보도)', MUTED],
  ];
  IMAGES['m2c_02_stage'] = `<div class="card">
    <span class="kicker">마천2구역 · 사업 연혁</span>
    <h1>멈췄던 시계,<br><em>다시 돌기 시작했습니다</em></h1>
    <div class="sub">2005년 지정, 2014년 해제, 그리고 2026년 12월 조합 창립총회까지</div>
    <div class="panel">
      <div class="ptitle">재개발 일곱 단계 중 지금 위치</div>
      <div style="position:relative;display:flex;justify-content:space-between;margin:4px 6px 0">
        <div style="position:absolute;left:14px;right:14px;top:13px;height:4px;background:${GRID};border-radius:2px"></div>
        <div style="position:absolute;left:14px;top:13px;height:4px;width:${(now / 6) * 100}%;background:${GREEN};border-radius:2px"></div>
        ${stages.map((x, i) => `<div style="position:relative;width:80px;text-align:center">
          <div style="margin:0 auto;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;
            ${i < now ? `background:${GREEN};color:#fff` : i === now ? `background:${GREEN};color:#fff;box-shadow:0 0 0 4px #c9ebc7` : `background:#fff;color:${MUTED};border:2px solid ${GRID}`}">${i < now ? '✓' : i === now ? '●' : i + 1}</div>
          <div style="font-size:12.5px;font-weight:${i === now ? 800 : 600};color:${i <= now ? INK : MUTED};margin-top:6px">${x}</div>
          ${i === now ? `<div style="position:absolute;left:50%;top:-30px;transform:translateX(-50%);font-size:11.5px;font-weight:800;color:#fff;background:${OR};border-radius:999px;padding:3px 10px;white-space:nowrap">지금 여기</div>` : ''}</div>`).join('')}
      </div>
    </div>
    <div class="panel">
      ${ev.map(([d, t, x, c], i) => `<div style="display:flex;gap:14px;align-items:flex-start;${i ? `border-top:1px solid ${GRID};padding-top:11px;` : ''}margin-bottom:11px">
        <div style="flex:none;width:118px"><span style="display:inline-block;font-size:12.5px;font-weight:800;border-radius:999px;padding:3px 9px;${c === OR ? `background:${GREEN};color:#fff` : i === ev.length - 1 ? `background:${OR};color:#fff` : `background:${LG};color:${DG}`}">${d}</span></div>
        <div><div style="font-size:15.5px;font-weight:800;color:${i === ev.length - 1 ? OR : INK}">${t}</div>${x ? `<div style="font-size:12.5px;color:${MUTED};margin-top:2px">${x}</div>` : ''}</div></div>`).join('')}
    </div>
    ${foot('자료: 서울특별시고시 제2025-269호, 하우징헤럴드·디벨로퍼뉴스·MTN 보도.<br>다음 단계 일정은 조합 목표이며 바뀔 수 있습니다.')}
  </div>`;
}

// 3. 입지
{
  const rows = [['마천역 (5호선)', '매물에서 걸어서 약 4분 · 위례선 트램 출발역'], ['서울마천초등학교', '구역 안 · 구역 기준 52m'], ['거여역 (5호선)', '구역 기준 걸어서 약 10분 (825m)'], ['마천중앙시장', '약 350m'], ['스타필드시티 위례', '약 1.9km'], ['잠실 · 강남', '대중교통 약 28분 · 33분']];
  IMAGES['m2c_03_location'] = `<div class="card">
    <span class="kicker">입지 · 신속통합기획 계획</span>
    <h1>역 앞 골목이<br><em>광장과 산책길</em>이 됩니다</h1>
    <div class="sub">마천역 출구와 이어지는 광장, 성내천까지 걷는 길을 계획에 담았습니다</div>
    <div class="panel">
      ${rows.map(([a, b], i) => `<div style="display:flex;gap:14px;align-items:center;${i ? `border-top:1px solid ${GRID};` : ''}padding:11px 0">
        <div style="flex:none;width:30px;height:30px;border-radius:50%;background:${i < 2 ? GREEN : LG};color:${i < 2 ? '#fff' : DG};font-weight:800;font-size:13px;display:flex;align-items:center;justify-content:center">${i + 1}</div>
        <div style="flex:none;width:170px;font-size:15.5px;font-weight:800">${a}</div><div style="font-size:14px;color:${SUB}">${b}</div></div>`).join('')}
    </div>
    <div class="grid2" style="grid-template-columns:1fr 1fr 1fr">
      <div class="stat"><div class="l">새 단지</div><div class="v">1,729세대</div><div class="d">2025.5 서울시 고시</div></div>
      <div class="stat"><div class="l">높이</div><div class="v">최고 41층</div><div class="d">13개 동</div></div>
      <div class="stat"><div class="l">구역 안 시설</div><div class="v">역 · 학교</div><div class="d">마천역 · 마천초</div></div>
    </div>
    ${foot('구역 기준 거리: 재개발닷컴(2026.12 조회) · 매물 기준: 카카오맵 도보 길찾기.<br>위례선 트램은 공정률 97%, 개통은 2027년으로 연기(2026.10.28 보도).')}
  </div>`;
}

// 4. 주목할 이유
{
  const reasons = [['대지지분 2위', '9.95평, 구역 안 비슷한 매물 6개 중 두 번째로 넓습니다'], ['같은 값대보다 땅이 넓다', '11.2억 매물보다 3,000만 원 비싸지만 대지지분 1.33평 더, 대지 평당 호가 약 11% 낮음'], ['12억 매물보다 유리', '2015년식 12억 매물보다 대지지분·전용 넓고 프리미엄 1.4억 넘게 낮음'], ['가격과 연식의 균형', '가장 싼 매물은 1984년식, 추천매물은 21년 늦은 2005년식']];
  IMAGES['m2c_04_reasons'] = `<div class="card">
    <span class="kicker">추천매물 · 마천역 도보 4분</span>
    <h1>추천매물이<br><em>눈에 띄는 4가지 이유</em></h1>
    <div class="panel">
      ${reasons.map(([t, d], i) => `<div style="display:flex;gap:14px;align-items:flex-start;${i ? `border-top:1px solid ${GRID};padding-top:14px;` : ''}margin-bottom:14px">
        <div style="flex:none;width:34px;height:34px;border-radius:10px;background:${i === 0 ? OR : GREEN};color:#fff;font-weight:800;font-size:16px;display:flex;align-items:center;justify-content:center">${i + 1}</div>
        <div><div style="font-size:17px;font-weight:800">${t}</div><div style="font-size:13.5px;color:${SUB};margin-top:3px;line-height:1.5">${d}</div></div></div>`).join('')}
    </div>
    <div class="note">정리하면, 가장 싼 매물이라기보다 대지지분·가격·면적이 고르게 괜찮은 <b style="color:${DG}">'균형형' 매물</b>입니다.</div>
    ${foot('중개사무소 매물 비교 자료(2026년 11월) 기준 · 감정가는 추정치')}
  </div>`;
}

// 5. 새 아파트 시세 비교 (네이버 글의 가격 그림과 같은 구성: 신축 2곳 + 추천매물 84㎡ 입주 시)
IMAGES['m2c_05_price'] = `<div class="card">
  <span class="kicker">같은 84㎡라면 · 옆 신축과 비교</span>
  <h1>새 아파트까지 드는 돈,<br><em>옆 신축과 나란히</em></h1>
  <div class="sub">먼저 재개발을 마친 거여·마천 신축 84㎡ 실거래와 추천매물의 총투자금</div>
  <div class="panel">
    ${hbars([
      { name: '송파시그니처롯데캐슬', desc: '84㎡ · 2026.10~11 실거래 6건', v: 21, v2: 22, label: '21억~22억', color: '#7fbf8a' },
      { name: 'e편한세상송파파크센트럴', desc: '84㎡ · 2026.10 실거래', v: 19.2, label: '19.2억', color: '#7fbf8a' },
      { name: '추천매물 → 84㎡ 입주 시', desc: '총투자금 · 가정 계산', v: 18.49, label: '약 18.5억', focus: true },
    ], 25, { labelW: 220, W: 290 })}
    <div style="display:flex;align-items:center;gap:12px;margin-top:2px">
      <span style="flex:none;background:${OR};color:#fff;font-weight:800;font-size:14px;border-radius:999px;padding:6px 14px">약 2.5억~3.5억 차이</span>
      <span style="font-size:13px;color:${SUB}">송파시그니처롯데캐슬 84㎡ 실거래 대비 · 총투자금 기준</span>
    </div>
  </div>
  <div class="grid2">
    <div class="stat" style="display:flex;gap:14px;align-items:center"><div style="flex:none;width:46px;height:46px;border-radius:12px;background:${GREEN};color:#fff;display:flex;align-items:center;justify-content:center"><svg width="26" height="26" viewBox="0 0 26 26"><rect x="3" y="14" width="5" height="9" rx="1.5" fill="#fff"/><rect x="10.5" y="8" width="5" height="15" rx="1.5" fill="#fff"/><rect x="18" y="3" width="5" height="20" rx="1.5" fill="#fff"/></svg></div>
      <div><div class="l">송파시그니처롯데캐슬 84㎡ 실거래</div><div class="v">21억~22억</div><div class="d">2026년 10~11월 · 국토교통부</div></div></div>
    <div class="stat" style="display:flex;gap:14px;align-items:center"><div style="flex:none;width:46px;height:46px;border-radius:12px;background:${OR};color:#fff;display:flex;align-items:center;justify-content:center"><svg width="26" height="26" viewBox="0 0 26 26"><path d="M3 12 L13 3 L23 12" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="6.5" y="11.5" width="13" height="11" rx="1.5" fill="#fff"/><rect x="11" y="16" width="4" height="6.5" fill="${OR}"/></svg></div>
      <div><div class="l">추천매물 84㎡ 총투자금 (가정)</div><div class="v">18억4,935만</div><div class="d">조합원 분양가 14억 가정</div></div></div>
  </div>
  ${foot('추천매물: 매매가 11.5억 − 추정 감정가 7억65만 원 = 프리미엄 4억4,935만 원 + 84㎡ 조합원 분양가 14억(가정).<br>분양가가 1억 오르면 총투자금도 1억 오릅니다. 신축은 국토교통부 실거래(중개거래).')}
</div>`;

// 9. 매물 카드 (11월 네이버 원고의 '매매가 11.5억 · 프리미엄 4.4억' 카드를 같은 디자인으로 다시 그림)
{
  const img = f => `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'assets', f)).toString('base64')}`;
  IMAGES['m2c_09_listing_card'] = `<div class="card" style="height:720px;padding:0;background:#cbdc7c;overflow:hidden">
    <svg style="position:absolute;left:0;top:0" width="720" height="720" viewBox="0 0 720 720"><polygon points="360,29 71,158 71,619 657,619 657,158" fill="#fff"/></svg>
    <div style="position:absolute;left:28px;top:0;width:200px;height:63px;background:#fff;border-radius:0 0 14px 14px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800;color:#111">마천2구역</div>
    <div style="position:absolute;left:0;right:0;top:66px;text-align:center;font-size:54px;font-weight:800;color:#aed28a;letter-spacing:-1px">다세대</div>
    <div style="position:absolute;left:170px;top:178px;width:401px;height:137px;background:#bdbdbd;border-radius:18px"></div>
    <div style="position:absolute;left:164px;top:171px;width:401px;height:137px;background:#fff;border:1.5px solid #e4e4e4;border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:800;color:#111;letter-spacing:-1px;white-space:pre">매매가  11.5억</div>
    <div style="position:absolute;left:0;right:0;top:336px;display:flex;align-items:center;justify-content:center;gap:12px;font-size:34px;font-weight:800;color:#111"><span style="font-family:'Noto Color Emoji';font-size:40px">👑</span>프리미엄 4.4억</div>
    <div style="position:absolute;left:146px;top:404px;width:212px;height:181px;background:url(${img('macheon2_rendering.jpg')}) center/cover"></div>
    <div style="position:absolute;left:363px;top:404px;width:210px;height:181px;background:url(${img('macheon2_location.jpg')}) center/cover"></div>
    <div style="position:absolute;left:79px;top:636px;width:289px;height:66px;background:#111;border-radius:34px"></div>
    <div style="position:absolute;left:73px;top:630px;width:289px;height:66px;background:#fff;border:4px solid #111;border-radius:34px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800;color:#111">총 1729세대</div>
    <div style="position:absolute;left:366px;top:641px;width:286px;height:47px;background:#b4d89b;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:29px;font-weight:800;color:#fff;text-shadow:0 3px 0 #4e633a,1px 3px 0 #4e633a">조합설립인가 진행중</div>
  </div>`;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 720, height: 800 }, deviceScaleFactor: 1.5 });
  const pg = await ctx.newPage();
  const tmp = path.join(OUT, '_tmp.html');
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const [name, html] of Object.entries(IMAGES)) {
    if (only.length && !only.includes(name)) continue;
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
