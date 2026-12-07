// 마천2구역 '멈췄던 시계가 다시 도는 골목에서' 12월 네이버 글(대표님 원문) 그대로의 티스토리판 이미지 9장.
// 인포그래픽은 HTML로 그려 긴 변 7,680px(8K)로 뽑고, 실사 사진 3장(AI 생성 4K 원본)은 글자를 얹어 8K로 맞춘다.
// 사용법: FONT_DIR=<woff2> COVER_PHOTO=<골목 사진> CONCEPT_PHOTO=<개념 연출 사진> NEW_PHOTO=<새 단지 연출 사진> \
//         NODE_PATH=$(npm root -g) node make_images_macheon2_v3.js <출력 폴더>   (WIDTH=1080 이면 가로 1080px, ONLY=이름,이름 으로 일부만)
// 연락처가 들어가는 상담 배너는 만들지 않는다. 숫자는 content_macheon2_clock.js(대표님 원문)와 같다.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || '.');
const FONT_DIR = process.env.FONT_DIR;
if (!FONT_DIR) { console.error('FONT_DIR 가 필요합니다'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const LONG = 7680, WIDTH = Number(process.env.WIDTH) || 0;
const photo = v => process.env[v] ? `data:image/${/png$/i.test(process.env[v]) ? 'png' : 'jpeg'};base64,${fs.readFileSync(process.env[v]).toString('base64')}` : '';
const asset = f => `data:image/jpeg;base64,${fs.readFileSync(path.join(__dirname, 'assets', f)).toString('base64')}`;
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

// 1. 대표 이미지 — 실사 골목 사진 + 제목
IMAGES['m2v_01_cover'] = { ext: 'jpg', html: `<div class="card" style="height:720px;padding:0;overflow:hidden;background:#1b2a1d">
  <div style="position:absolute;inset:0;background:url(${photo('COVER_PHOTO')}) center/cover no-repeat"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,24,14,.05) 0%,rgba(12,24,14,.10) 38%,rgba(12,24,14,.72) 64%,rgba(12,24,14,.92) 100%)"></div>
  <div style="position:absolute;left:40px;top:36px"><span class="kicker">마천2구역 · 거여·마천 뉴타운</span></div>
  <div style="position:absolute;right:36px;top:28px">${clock(92)}</div>
  <div style="position:absolute;left:40px;right:40px;bottom:40px;color:#fff">
    <div style="font-size:52px;font-weight:800;line-height:1.18;letter-spacing:-1.2px;text-shadow:0 2px 10px rgba(0,0,0,.35)">멈췄던 시계가<br><span style="color:#b6f0a8">다시 도는 골목에서</span></div>
    <div style="display:flex;gap:10px;align-items:center;margin-top:22px">
      <span style="background:${OR};border-radius:999px;padding:9px 20px;font-size:26px;font-weight:800">매매가 11억대</span>
      <span style="border:2px solid rgba(255,255,255,.9);border-radius:999px;padding:7px 18px;font-size:20px;font-weight:700">초기투자금 9억대</span>
    </div>
    <div style="margin-top:16px;font-size:16px;font-weight:600;color:rgba(255,255,255,.92)">마천역 도보 4분 · 대지지분 9.95평 · 1,729세대 · 2026.12.03 조합 창립총회</div>
  </div>
  <div style="position:absolute;right:20px;bottom:14px;font-size:11px;color:rgba(255,255,255,.7)">AI 생성 이미지 · 실제 매물 사진 아님</div>
</div>` };

// 2. 창립총회 카드
IMAGES['m2v_02_meeting'] = { html: `<div class="card">
  <span class="kicker">2026년 12월 3일</span>
  <div style="display:flex;justify-content:space-between;align-items:flex-start">
    <h1>마천2구역<br><em>조합 창립총회</em></h1>${clock(96)}
  </div>
  <div class="sub">2005년 지정, 2014년 해제. 멈춰 있던 시계가 다시 돌기 시작한 날입니다</div>
  <div class="grid2" style="grid-template-columns:1fr 1fr;margin-top:18px">
    <div class="stat"><div class="l">참석 (서면 포함)</div><div class="v">669명</div><div class="d">토지등소유자 1,029명 가운데</div></div>
    <div class="stat"><div class="l">안건</div><div class="v">11개 모두 가결</div><div class="d">개략적 사업시행계획 포함</div></div>
  </div>
  <div class="panel" style="display:flex;align-items:center;gap:16px">
    <div style="flex:none;width:12px;height:56px;border-radius:6px;background:${GREEN}"></div>
    <div><div style="font-size:17px;font-weight:800">다음 칸: 조합설립인가 (연내 목표)</div><div style="font-size:13.5px;color:${SUB};margin-top:3px">이어서 시공사 선정 (2027년 상반기 목표)</div></div>
  </div>
  ${foot('자료: 하우징헤럴드·디벨로퍼뉴스 보도. 일정은 조합 목표이며 바뀔 수 있습니다.')}
</div>` };

// 3. 사업 단계 (대표님 표 그대로)
{
  const stages = ['구역 지정', '추진위 승인', '창립총회', '조합설립인가', '사업시행인가', '관리처분', '착공·입주'];
  const now = 2;
  const ev = [
    ['2005.12', '거여·마천 재정비촉진지구 지정', '', 'g'],
    ['2012 → 2014', '촉진구역 지정 → 해제', '멈춰 선 시간', 'm'],
    ['2022.12', '신속통합기획 후보지 선정', '', 'g'],
    ['2024.03', '신속통합기획 가이드라인 수립', '', 'g'],
    ['2025.05.15', '재정비촉진구역 지정 고시', '77,338.4㎡ · 1,729세대 · 최고 41층', 'g'],
    ['2026.04.17', '추진위원회 승인', '', 'g'],
    ['2026.12.03', '조합 창립총회 · 11개 안건 가결', '1,029명 중 669명 참석 (서면 포함)', 'now'],
    ['다음', '조합설립인가 → 시공사 선정', '연내 목표 · 2027년 상반기 목표', 'next'],
  ];
  IMAGES['m2v_03_stage'] = { html: `<div class="card">
    <span class="kicker">마천2구역 사업 단계 · 2026.12 기준</span>
    <h1>멈췄던 시계,<br><em>다시 돌기 시작했습니다</em></h1>
    <div class="panel" style="padding-top:44px">
      <div style="position:relative;display:flex;justify-content:space-between;margin:0 6px">
        <div style="position:absolute;left:14px;right:14px;top:13px;height:4px;background:${GRID};border-radius:2px"></div>
        <div style="position:absolute;left:14px;top:13px;height:4px;width:${(now / 6) * 100}%;background:${GREEN};border-radius:2px"></div>
        ${stages.map((x, i) => `<div style="position:relative;width:80px;text-align:center">
          ${i === now ? `<div style="position:absolute;left:50%;top:-32px;transform:translateX(-50%);font-size:11.5px;font-weight:800;color:#fff;background:${OR};border-radius:999px;padding:3px 10px;white-space:nowrap">지금 여기</div>` : ''}
          <div style="margin:0 auto;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;
            ${i < now ? `background:${GREEN};color:#fff` : i === now ? `background:${GREEN};color:#fff;box-shadow:0 0 0 4px #c9ebc7` : `background:#fff;color:${MUTED};border:2px solid ${GRID}`}">${i < now ? '✓' : i === now ? '●' : i + 1}</div>
          <div style="font-size:12.5px;font-weight:${i === now ? 800 : 600};color:${i <= now ? INK : MUTED};margin-top:6px">${x}</div></div>`).join('')}
      </div>
    </div>
    <div class="panel">
      ${ev.map(([d, t, x, k], i) => `<div style="display:flex;gap:14px;align-items:flex-start;${i ? `border-top:1px solid ${GRID};padding-top:10px;` : ''}margin-bottom:10px">
        <div style="flex:none;width:112px"><span style="display:inline-block;font-size:12.5px;font-weight:800;border-radius:999px;padding:3px 9px;${k === 'now' ? `background:${GREEN};color:#fff` : k === 'next' ? `background:${OR};color:#fff` : k === 'm' ? `background:#eef0ed;color:${SUB}` : `background:${LG};color:${DG}`}">${d}</span></div>
        <div><div style="font-size:15px;font-weight:800;color:${k === 'next' ? OR : k === 'm' ? SUB : INK}">${t}</div>${x ? `<div style="font-size:12.5px;color:${MUTED};margin-top:2px">${x}</div>` : ''}</div></div>`).join('')}
    </div>
    ${foot('자료: 서울특별시 고시, 하우징헤럴드·디벨로퍼뉴스·MTN 보도.<br>다음 단계 일정은 조합 목표이며 바뀔 수 있습니다.')}
  </div>` };
}

// 4. 개략 사업시행계획 (창립총회 통과, 보도 기준)
IMAGES['m2v_04_plan'] = { html: `<div class="card">
  <span class="kicker">창립총회 통과 · 개략적 사업시행계획 (보도 기준)</span>
  <h1>추정비례율 <em>107.43%</em>,<br>무슨 뜻일까요?</h1>
  <div class="grid2" style="grid-template-columns:1fr 1fr 1fr;margin-top:16px">
    <div class="stat"><div class="l">총사업비</div><div class="v">약 1조1,136억</div><div class="d">개략 계획</div></div>
    <div class="stat"><div class="l">공사비 (3.3㎡당)</div><div class="v">930만 원</div><div class="d">철거 포함 · 부가세 별도</div></div>
    <div class="stat" style="background:#fff7ef"><div class="l">추정비례율</div><div class="v" style="color:${OR}">107.43%</div><div class="d">관리처분 때 확정</div></div>
  </div>
  <div class="panel">
    <div class="ptitle">권리가액 = 감정가 × 비례율 · 이 매물 추정 감정가로 보면</div>
    ${hbars([
      { name: '추정 감정가', desc: '이 매물', v: 7.429, label: '7억4,290만', color: '#9fcf9f' },
      { name: '권리가액 (×107.43%)', desc: '감정가보다 7.43% 큼', v: 7.981, label: '약 7억9,810만', focus: true },
    ], 10, { labelW: 230, W: 300 })}
    <div class="note" style="margin-top:2px">비례율이 100%를 넘으면 내 집의 감정가보다 조합원 권리가액이 커집니다. 공사비와 분양가에 따라 관리처분 때 다시 정해집니다.</div>
  </div>
  ${foot('자료: 창립총회 개략적 사업시행계획 보도. 감정가·비례율은 추정치입니다.')}
</div>` };

// 5. 매물 카드 (11월 카드 디자인, 숫자는 12월 원문)
IMAGES['m2v_05_card'] = { ext: 'jpg', html: `<div class="card" style="height:720px;padding:0;background:#cbdc7c;overflow:hidden">
  <svg style="position:absolute;left:0;top:0" width="720" height="720" viewBox="0 0 720 720"><polygon points="360,29 71,158 71,619 657,619 657,158" fill="#fff"/></svg>
  <div style="position:absolute;left:28px;top:0;width:200px;height:63px;background:#fff;border-radius:0 0 14px 14px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800;color:#111">마천2구역</div>
  <div style="position:absolute;left:0;right:0;top:66px;text-align:center;font-size:54px;font-weight:800;color:#aed28a;letter-spacing:-1px">다세대</div>
  <div style="position:absolute;left:170px;top:178px;width:401px;height:137px;background:#bdbdbd;border-radius:18px"></div>
  <div style="position:absolute;left:164px;top:171px;width:401px;height:137px;background:#fff;border:1.5px solid #e4e4e4;border-radius:18px;display:flex;align-items:center;justify-content:center;font-size:60px;font-weight:800;color:#111;letter-spacing:-1px;white-space:pre">매매가  11억대</div>
  <div style="position:absolute;left:0;right:0;top:336px;display:flex;align-items:center;justify-content:center;gap:12px;font-size:34px;font-weight:800;color:#111"><span style="font-family:'Noto Color Emoji';font-size:40px">👑</span>초기투자금 9억대</div>
  <div style="position:absolute;left:146px;top:404px;width:212px;height:181px;background:url(${asset('macheon2_rendering.jpg')}) center/cover"></div>
  <div style="position:absolute;left:363px;top:404px;width:210px;height:181px;background:url(${asset('macheon2_location.jpg')}) 40% center/cover"></div>
  <div style="position:absolute;left:79px;top:636px;width:289px;height:66px;background:#111;border-radius:34px"></div>
  <div style="position:absolute;left:73px;top:630px;width:289px;height:66px;background:#fff;border:4px solid #111;border-radius:34px;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800;color:#111">총 1729세대</div>
  <div style="position:absolute;left:366px;top:641px;width:286px;height:47px;background:#b4d89b;border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:27px;font-weight:800;color:#fff;text-shadow:0 3px 0 #4e633a,1px 3px 0 #4e633a">조합 창립총회 완료</div>
</div>` };

// 6. 가이드라인 개념 — 실사 연출 사진 + 범례
IMAGES['m2v_06_concept'] = { ext: 'jpg', html: `<div class="card" style="height:405px;padding:0;overflow:hidden;background:#1b2a1d">
  <div style="position:absolute;inset:0;background:url(${photo('CONCEPT_PHOTO')}) center/cover no-repeat"></div>
  <div style="position:absolute;left:0;top:0;bottom:0;width:330px;background:linear-gradient(90deg,rgba(10,22,12,.78) 0%,rgba(10,22,12,.55) 70%,rgba(10,22,12,0) 100%)"></div>
  <div style="position:absolute;left:24px;top:22px;color:#fff;width:290px">
    <span class="kicker" style="font-size:11px;padding:5px 11px">2024.3 신속통합기획 가이드라인</span>
    <div style="font-size:25px;font-weight:800;line-height:1.25;margin:10px 0 12px">역 앞 골목이<br><span style="color:#b6f0a8">광장과 산책길</span>이 됩니다</div>
    ${[['마천역 2번 출구 선큰 광장', '녹지 4,300㎡'], ['마천역 → 성내천 공공보행통로', '동서 방향 · 폭 15m 이상'], ['텐트형 스카이라인', '마천초 주변은 낮게, 가운데는 높게']].map(([t, d], i) => `<div style="display:flex;gap:9px;margin-bottom:8px">
      <div style="flex:none;width:20px;height:20px;border-radius:50%;background:${GREEN};font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center">${i + 1}</div>
      <div><div style="font-size:13px;font-weight:800">${t}</div><div style="font-size:11px;opacity:.85">${d}</div></div></div>`).join('')}
  </div>
  <div style="position:absolute;left:0;right:0;bottom:0;padding:9px 24px;background:rgba(10,22,12,.82);color:#fff;font-size:12.5px;font-weight:700;display:flex;gap:16px">
    <span>용적률 299.73%</span><span>13개 동</span><span>1,729세대</span><span>최고 41층</span><span>성내천 복원 2028년 예정</span>
  </div>
  <div style="position:absolute;right:12px;top:10px;font-size:10px;color:rgba(255,255,255,.85);background:rgba(0,0,0,.35);padding:2px 7px;border-radius:4px">연출 이미지 · 가이드라인 개념 표현, 실제 설계와 다름</div>
</div>` };

// 7. 이웃 신축과 비교
IMAGES['m2v_07_price'] = { html: `<div class="card">
  <span class="kicker">이웃 단지가 먼저 보여 준 결과 · 84㎡</span>
  <h1>이웃 신축 84㎡와<br><em>이 매물 총투자금</em></h1>
  <div class="panel">
    ${hbars([
      { name: '송파시그니처롯데캐슬', desc: '84㎡ · 2026.9~11 실거래 7건 (중위 21억)', v: 21, v2: 22, label: '21억~22억', color: '#7fbf8a' },
      { name: 'e편한세상송파파크센트럴', desc: '84㎡ · 재개발닷컴 (2026.12)', v: 19.2, label: '19.2억', color: '#7fbf8a' },
      { name: '이 매물 → 84㎡ 입주 시', desc: '총투자금 · 분양가 15억 가정', v: 18.519, label: '18억5,190만', focus: true },
    ], 25, { labelW: 230, W: 280 })}
    <div style="display:flex;align-items:center;gap:12px;margin-top:2px">
      <span style="flex:none;background:${OR};color:#fff;font-weight:800;font-size:14px;border-radius:999px;padding:6px 14px">약 2억4,810만 원 낮음</span>
      <span style="font-size:13px;color:${SUB}">송파시그니처롯데캐슬 84㎡ 실거래 중위 21억 대비</span>
    </div>
  </div>
  ${foot('신축: 국토교통부 실거래(롯데캐슬), 재개발닷컴(e편한세상). 이 매물: 매매가 11.5억 + 예상 분담금 7억190만 원.<br>분양가 15억과 비례율 107.43%는 가정이며, 실제 금액은 관리처분 때 정해집니다.')}
</div>` };

// 8. 마치며 — 새 단지 연출 사진
IMAGES['m2v_08_newcomplex'] = { ext: 'jpg', html: `<div class="card" style="height:405px;padding:0;overflow:hidden;background:#101a2b">
  <div style="position:absolute;inset:0;background:url(${photo('NEW_PHOTO')}) center/cover no-repeat"></div>
  <div style="position:absolute;right:12px;bottom:10px;font-size:10px;color:rgba(255,255,255,.85);background:rgba(0,0,0,.35);padding:2px 7px;border-radius:4px">연출 이미지 · 실제 마천2구역 설계와 다름</div>
</div>` };

(async () => {
  const browser = await chromium.launch();
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const [name, { html, ext = 'png' }] of Object.entries(IMAGES)) {
    if (only.length && !only.includes(name)) continue;
    const tmp = path.join(OUT, `_${name}.html`);
    fs.writeFileSync(tmp, page(html));
    let ctx = await browser.newContext({ viewport: { width: 720, height: 900 } });
    let pg = await ctx.newPage();
    await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready);
    const b = await (await pg.$('.card')).boundingBox();
    await ctx.close();
    const scale = WIDTH ? WIDTH / b.width : LONG / Math.max(b.width, b.height);
    ctx = await browser.newContext({ viewport: { width: 720, height: Math.ceil(b.height) }, deviceScaleFactor: scale });
    pg = await ctx.newPage();
    await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready);
    const file = path.join(OUT, `${name}.${ext}`);
    await (await pg.$('.card')).screenshot({ path: file, ...(ext === 'jpg' ? { type: 'jpeg', quality: 90 } : {}) });
    await ctx.close(); fs.unlinkSync(tmp);
    console.log(name, Math.round(b.width * scale) + 'x' + Math.round(b.height * scale), (fs.statSync(file).size / 1e6).toFixed(1) + 'MB');
  }
  await browser.close();
})();
