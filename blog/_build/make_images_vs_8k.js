// '일반 재개발 vs 도심복합개발' 글의 이미지 7장을 8K(긴 변 7,680px)로 다시 만든다.
// 인포그래픽 6장은 받은 원고 그림과 같은 문구·같은 디자인으로 HTML에서 다시 그려 벡터 선명도로 뽑고,
// 표지는 고해상도 사진(COVER_PHOTO)을 배경으로 글자를 다시 얹는다.
// 사용법: FONT_DIR=<Pretendard woff2 폴더> COVER_PHOTO=<사진 파일> NODE_PATH=$(npm root -g) node make_images_vs_8k.js <출력 폴더>
// WIDTH=1080 을 주면 긴 변 8K 대신 가로 1080px로 뽑는다(블로그 원본 크기, 확대 없이 1배로 렌더링).
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const OUT = path.resolve(process.argv[2] || '.');
const FONT_DIR = process.env.FONT_DIR, COVER = process.env.COVER_PHOTO;
if (!FONT_DIR) { console.error('FONT_DIR 가 필요합니다'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const LONG = 7680, WIDTH = Number(process.env.WIDTH) || 0;

const NAVY = '#1e3a5f', TEAL = '#0f766e', ORANGE = '#b45309', INK = '#16202e', SUB = '#5a6372', MUTED = '#8a93a3', LINE = '#e3e7ee', BG = '#f6f7fa';
const RED = '#e05252', REDBG = '#fde4e4', YEL = '#d4a017', YELBG = '#fff6cc';
const font = w => `@font-face{font-family:P;font-weight:${w};src:url(file://${FONT_DIR}/Pretendard-${{ 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold', 800: 'ExtraBold' }[w]}.woff2) format('woff2')}`;
const CSS = [400, 500, 600, 700, 800].map(font).join('\n') + `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:P,sans-serif;color:${INK};-webkit-font-smoothing:antialiased;width:1080px;background:${BG};word-break:keep-all}
.card{width:1080px;padding:56px 56px 44px;background:${BG}}
.kicker{display:inline-block;background:${NAVY};color:#fff;font-weight:700;font-size:22px;padding:10px 18px;border-radius:8px}
h1{font-size:50px;font-weight:800;margin:26px 0 12px;letter-spacing:-1px}
.sub{font-size:24px;color:${SUB};line-height:1.5}
.foot{margin-top:30px;font-size:17px;color:${MUTED};line-height:1.6}
.box{background:#fff;border:1.5px solid ${LINE};border-radius:14px}
`;
const page = inner => `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${CSS}</style></head><body>${inner}</body></html>`;
const IMAGES = {};

// [이미지 2] 같은 노후 동네, 세 가지 길
{
  const cols = [['일반 재개발', NAVY], ['공공 도심복합', TEAL], ['민간 도심복합', ORANGE]];
  const big = (t, c) => `<b style="font-size:30px;font-weight:800;color:${c}">${t}</b>`;
  const sm = t => `<div style="font-size:16px;color:${MUTED};margin-top:4px">${t}</div>`;
  const rows = [
    ['근거 법', ['도시정비법', '공공주택 특별법', '도심복합개발법' + sm('2025.2.7 시행')]],
    ['끌고 가는 주체', ['조합 (주민)', 'LH·SH 등 공공', '신탁·리츠 등<br>민간 전문기관']],
    ['조합 설립', ['추진위 → 조합 필요', '없음', '없음']],
    ['사업 확정 동의', [`조합설립 때<br>${big('3/4', '#2b6cb0')} + 토지면적 1/2`, `예정지구 지정 후 1년 안<br>${big('2/3', TEAL)} + 토지면적 1/2`, `시행자 지정 때<br>${big('2/3', ORANGE)} 이상 (면적 요건 포함)`]],
    ['내 땅은?', ['소유권 유지<br>→ 관리처분으로 새 집 배정', '공공에 넘김(현물선납)<br>→ 새 집 우선공급', '신탁·리츠 구조에 따라<br>정산 방식 결정']],
    ['용적률 카드', ['정비계획 + 법적상한' + sm('초과분 일부는 임대주택'), '법적상한의 최대 1.4배' + sm('역세권 최대 700%'), '성장거점형 서울<br>최대 1,300% <span style="font-size:16px;color:' + MUTED + '">(일반상업)</span>']],
    ['2026년 지금', ['신통기획으로<br>속도전', '일몰 2029년 말까지 연장' + sm('2026.8 국회 통과'), '서울 시범사업지<br>2곳 선정 <span style="font-size:16px;color:' + MUTED + '">(2026.9)</span>']],
  ];
  IMAGES['vs_02_compare'] = `<div class="card">
    <span class="kicker">한눈에 비교</span>
    <h1>같은 노후 동네, 세 가지 길</h1>
    <div class="sub">누가 사업을 끌고 가느냐에 따라 동의율·소유권·속도가 전부 달라집니다</div>
    <div style="display:grid;grid-template-columns:170px 1fr 1fr 1fr;margin-top:30px">
      <div></div>${cols.map(([t, c], i) => `<div style="background:${c};color:#fff;font-size:25px;font-weight:800;text-align:center;padding:22px 0;border-radius:${i === 0 ? '12px 0 0 0' : i === 2 ? '0 12px 0 0' : '0'}">${t}</div>`).join('')}
    </div>
    ${rows.map(([h, cells]) => `<div class="box" style="display:grid;grid-template-columns:170px 1fr 1fr 1fr;margin-top:10px;overflow:hidden">
      <div style="background:#e9eef6;font-size:21px;font-weight:800;color:${NAVY};padding:0 18px;display:flex;align-items:center">${h}</div>
      ${cells.map(c => `<div style="font-size:21px;line-height:1.5;text-align:center;padding:20px 10px;display:flex;flex-direction:column;justify-content:center">${c}</div>`).join('')}
    </div>`).join('')}
    <div class="foot">출처: 도시정비법·서울시 조례(강의자료 「도시정비사업과 사례」), 국토교통부 안내자료, 언론 보도(2021~2026) 종합 · 세부 요건은 지구·유형별로 다를 수 있음</div>
  </div>`;
}

// [이미지 3] 12계단 vs 8계단
{
  const tile = (n, t, color, hl) => `<div style="display:flex;align-items:center;gap:12px;padding:16px 14px;border-radius:12px;min-height:94px;
      background:${hl === 'red' ? REDBG : hl === 'yel' ? YELBG : color === NAVY ? '#e9eef6' : '#e3f1ef'};border:2px solid ${hl === 'red' ? RED : hl === 'yel' ? YEL : 'transparent'}">
      <div style="flex:none;width:40px;height:40px;border-radius:50%;background:${hl === 'red' ? RED : hl === 'yel' ? YEL : color};color:#fff;font-weight:800;font-size:19px;display:flex;align-items:center;justify-content:center">${n}</div>
      <div style="font-size:20px;font-weight:700;line-height:1.3">${t}</div></div>`;
  const re = ['기본계획', '정비구역<br>지정', '추진위<br>승인', '조합설립<br>인가', '시공자<br>선정', '사업시행<br>인가', '분양신청', '관리처분<br>인가', '이주·<br>철거<br>착공', '준공인가', '이전고시', '청산·<br>조합 해산'];
  const ds = ['후보지 선정', '예정지구 지정', '1년 안 주민 동의', '본지구 지정', '통합심의·<br>사업계획 승인', '시공사(참여자)<br>선정', '보상·이주', '착공 → 준공·<br>우선공급'];
  const panel = (title, desc, color, inner, note) => `<div class="box" style="margin-top:30px;border-top:7px solid ${color};padding:28px 26px 22px">
      <div style="display:flex;align-items:baseline;gap:16px;margin-bottom:20px"><b style="font-size:34px;font-weight:800;color:${color}">${title}</b><span style="font-size:20px;color:${SUB}">${desc}</span></div>
      ${inner}<div style="font-size:18px;color:${SUB};margin-top:16px">${note}</div></div>`;
  IMAGES['vs_03_steps'] = `<div class="card">
    <span class="kicker">절차 비교</span>
    <h1>12계단 vs 8계단</h1>
    <div class="sub">도심복합은 추진위·조합 단계가 통째로 빠지고, 인허가를 통합심의로 한 번에 받습니다</div>
    ${panel('일반 재개발', '도시정비법 · 조합이 시행', NAVY,
      `<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:10px">${re.map((t, i) => tile(i + 1, t, NAVY, i === 2 || i === 3 ? 'red' : '')).join('')}</div>`,
      '빨간 칸: 주민이 직접 조합을 꾸리는 구간. 갈등과 지연이 가장 많이 생기는 자리입니다')}
    ${panel('공공 도심복합', '공공주택 특별법 · LH·SH가 시행', TEAL,
      `<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px">${ds.map((t, i) => tile(i + 1, t, TEAL, i === 2 ? 'yel' : '')).join('')}</div>`,
      '노란 칸: 예정지구 지정 후 1년 안에 2/3 동의를 못 받으면 예정지구가 풀립니다')}
    <div class="foot">출처: 도시정비법 제4조~제89조(강의자료 「도시정비사업과 사례」), 국토교통부 도심 공공주택 복합사업 안내 · 재건축진단은 재건축에만 해당해 제외 · 시공사 선정 시점은 지구마다 다름</div>
  </div>`;
}

// [이미지 4] 동의율
{
  const W = 480;
  const rows = [
    ['신통기획 후보지 신청', '재개발 · 서울', 30, '30%', '#2b6cb0', ''],
    ['정비계획 입안 (신통)', '재개발 · 서울', 50, '50%', '#2b6cb0', '+ 토지면적 1/2'],
    ['공공 도심복합 본지구', '예정지구 지정 후 1년 안', 66.7, '2/3', TEAL, '+ 토지면적 1/2'],
    ['재개발 조합설립', '도시정비법 제35조', 75, '3/4', NAVY, '+ 토지면적 1/2'],
  ];
  IMAGES['vs_04_consent'] = `<div class="card">
    <span class="kicker">동의율</span>
    <h1>3/4을 모으느냐, 2/3를 모으느냐</h1>
    <div class="sub">토지등소유자 동의 비율. 문턱 높이도 다르지만, ‘누가 동의서를 걷느냐’도 다릅니다</div>
    <div style="position:relative;margin-top:34px">
      ${rows.map(([n, d, v, l, c, x]) => `<div style="display:flex;align-items:center;margin-bottom:22px">
        <div style="width:300px;flex:none"><b style="display:block;font-size:26px;font-weight:800">${n}</b><span style="font-size:18px;color:${MUTED}">${d}</span></div>
        <div style="position:relative;width:${W}px;height:58px;background:#e8ebf0;border-radius:10px">
          <div style="position:absolute;left:0;top:0;bottom:0;width:${v / 100 * W}px;background:${c};border-radius:10px;display:flex;align-items:center;justify-content:flex-end;padding-right:16px;color:#fff;font-size:28px;font-weight:800">${l}</div>
          <div style="position:absolute;left:${W / 2}px;top:0;bottom:0;border-left:2px solid rgba(255,255,255,.85)"></div>
        </div>
        <div style="margin-left:18px;font-size:19px;font-weight:700;color:${SUB};white-space:nowrap">${x}</div></div>`).join('')}
      <div style="margin-left:300px;width:${W}px;display:flex;justify-content:space-between;font-size:15px;color:${MUTED}"><span>0%</span><span>50%</span><span>100%</span></div>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:26px">
      <div class="box" style="padding:24px 26px"><b style="display:block;font-size:24px;color:${NAVY};margin-bottom:8px">재개발</b><div style="font-size:20px;line-height:1.6">추진위·조합이 동의서를 직접 걷고, 3/4을 넘기면 반대한 소유자도 조합원이 됩니다.</div></div>
      <div class="box" style="padding:24px 26px"><b style="display:block;font-size:24px;color:${TEAL};margin-bottom:8px">공공 도심복합</b><div style="font-size:20px;line-height:1.6">1년 안에 2/3를 못 넘기면 예정지구 해제. 넘기면 미동의자 토지도 수용 대상이 됩니다.</div></div>
    </div>
    <div class="foot">출처: 도시정비법 제35조, 서울시 신속통합기획 기준(강의자료 인용), 국토교통부 도심 공공주택 복합사업 안내 · 흰 세로선 = 50% · 2/3 ≈ 66.7%</div>
  </div>`;
}

// [이미지 5] 사업 기간 (서울시 발표 수치)
{
  const bars = [['기존', '서울 정비사업 평균', 18.5, '#9fb3d1'], ['신통 1.0', '정비구역 지정 5년 → 2년', 13, '#2b6cb0'], ['신통 2.0 목표', '사업시행인가 이후 1년 더 단축', 12, NAVY]];
  const W = 560, MAX = 20;
  IMAGES['vs_05_period'] = `<div class="card">
    <span class="kicker">사업 기간</span>
    <h1>서울 재개발, 18.5년 → 12년 목표</h1>
    <div class="sub">신속통합기획 1.0으로 13년, 2.0으로 12년. 실적이 아니라 목표치입니다</div>
    ${bars.map(([n, d, v, c]) => `<div style="display:flex;align-items:center;margin-top:34px"><div style="width:250px;flex:none"><b style="display:block;font-size:26px;font-weight:800;color:${NAVY}">${n}</b><span style="display:block;font-size:17px;color:${MUTED};margin-top:4px">${d}</span></div>
      <div style="height:62px;border-radius:0 6px 6px 0;width:${v / MAX * W}px;background:${c}"></div><div style="font-size:40px;font-weight:800;margin-left:18px">${v}년</div></div>`).join('')}
    <div style="position:relative;margin:22px 0 0 250px;width:${W}px;height:26px;border-top:1.5px solid ${LINE}">${[0, 5, 10, 15, 20].map(t => `<span style="position:absolute;left:${t / MAX * W}px;top:8px;transform:translateX(-50%);font-size:16px;color:${MUTED}">${t}</span>`).join('')}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:22px;margin-top:30px">
      <div class="box" style="border-left:7px solid ${TEAL};padding:26px 28px;font-size:21px;line-height:1.6;color:${SUB}"><b style="display:block;font-size:23px;color:${INK};margin-bottom:6px">왜 도심복합이 빠르다고 하나?</b>'추진위·조합설립' 구간이 아예 없고, 인허가를 통합심의로 묶기 때문입니다.</div>
      <div class="box" style="border-left:7px solid ${YEL};padding:26px 28px;font-size:21px;line-height:1.6;color:${SUB}"><b style="display:block;font-size:23px;color:${INK};margin-bottom:6px">그래도 착각 금물</b>2021년 첫 후보지 발표 뒤 5년이 지난 지금, 서울 공공 도심복합 지구들은 시공사 협약·보상 단계를 지나는 중입니다.</div>
    </div>
    <div class="foot">출처: 서울시 신속통합기획 2.0 발표(2025.9) · 정비사업 전체 평균 기간 기준 · 도심복합 진행 상황은 2026년 언론 보도 종합</div>
  </div>`;
}

// [이미지 6] 도심복합 연표
{
  const ev = [
    ['2021.2', '2·4 공급대책', '도심 공공주택 복합사업 첫 등장', TEAL], ['2021.6.29', '법 국회 통과', '초기 후보지 우선공급 기준일로 쓰인 날', TEAL],
    ['2021.9', '제도 시행', '3년 한시(일몰) 사업으로 출발', TEAL], ['2024', '1차 일몰 연장', '2024.9 → 2026년 말', TEAL],
    ['2025.2.7', '민간 도심복합법 시행', '신탁·리츠도 시행자로', ORANGE], ['2025.9.7', '9·7 대책 ‘시즌2’', '2030년까지 수도권 5만 가구 착공 목표', TEAL],
    ['2026.4', '시행령 개정', '법적상한 1.4배를 역세권 일반주거·저층주거지로 확대', TEAL], ['2026.8', '2차 일몰 연장', '2029년 말까지 3년 연장 국회 통과', TEAL],
    ['2026.9', '서울 성장거점형 시범 2곳', '강남구 역삼동·광진구 자양동 일대', ORANGE],
  ];
  IMAGES['vs_06_timeline'] = `<div class="card">
    <span class="kicker">도심복합 연표</span>
    <h1>5년 동안 무슨 일이 있었나</h1>
    <div style="display:flex;gap:10px"><span style="background:#dff1ee;color:${TEAL};font-weight:700;font-size:19px;padding:8px 16px;border-radius:999px">공공 도심복합</span><span style="background:#fbe9d8;color:${ORANGE};font-weight:700;font-size:19px;padding:8px 16px;border-radius:999px">민간 도심복합</span></div>
    <div style="position:relative;margin-top:26px">
      <div style="position:absolute;left:197px;top:30px;bottom:30px;border-left:3px solid #d4dbe6"></div>
      ${ev.map(([d, t, x, c]) => `<div style="display:flex;align-items:center;margin-bottom:12px">
        <div style="width:170px;flex:none;text-align:right;font-size:24px;font-weight:800;color:${NAVY}">${d}</div>
        <div style="flex:none;width:56px;display:flex;justify-content:center"><div style="width:26px;height:26px;border-radius:50%;background:#fff;border:3px solid ${c};display:flex;align-items:center;justify-content:center"><div style="width:12px;height:12px;border-radius:50%;background:${c}"></div></div></div>
        <div class="box" style="flex:1;border-left:7px solid ${c};padding:19px 22px;display:flex;align-items:baseline;gap:14px"><b style="font-size:24px;font-weight:800;white-space:nowrap">${t}</b><span style="font-size:19px;color:${SUB}">${x}</span></div></div>`).join('')}
    </div>
    <div class="foot">출처: 국토교통부·서울시 발표 및 언론 보도(2021~2026) 종합 · 법 공포·시행일은 국가법령정보센터에서 최종 확인 권장</div>
  </div>`;
}

// [이미지 7] 매수 전 6가지
{
  const items = [
    ['내 지번의 기준일', '재개발은 권리산정기준일, 공공 도심복합은 지구별 우선공급 기준일. 이 날짜 뒤에 산 집은 새 아파트 대신 현금청산될 수 있습니다.'],
    ['동의율이 어디까지 왔나', '재개발은 조합설립 3/4, 도심복합은 1년 안 2/3. 반대 비대위가 있는지도 같이 봅니다.'],
    ['소유권을 넘기는 구조인가', '공공 도심복합은 땅을 공공에 넘기고 새 집을 우선공급 받는 방식. 재개발은 끝까지 조합원으로 남습니다.'],
    ['분담금은 누가 정하나', '재개발은 공사비·분양가에 따라 비례율이 움직입니다. 도심복합은 공공이 제시하는 우선공급가와 보상가를 따져야 합니다.'],
    ['일몰과 정책 변수', '공공 도심복합은 2029년 말 일몰(연장 기준), 민간 주거중심형은 운영기준 미확정. 제도 일정 자체가 리스크입니다.'],
    ['다른 구역 제도와 겹치나', '재정비촉진지구처럼 이미 다른 정비 제도에 묶인 곳은 도심복합 추진이 막힐 수 있습니다.'],
  ];
  IMAGES['vs_07_check'] = `<div class="card">
    <span class="kicker">투자 전 체크</span>
    <h1>매수 버튼 누르기 전 6가지</h1>
    <div class="sub">재개발이든 도심복합이든, 이 여섯 줄에서 막히면 일단 멈추세요</div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:32px">
      ${items.map(([t, d], i) => `<div class="box" style="display:flex;gap:20px;padding:26px 24px">
        <div style="flex:none;width:56px;height:56px;border-radius:12px;background:${NAVY};color:#f4c542;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center">0${i + 1}</div>
        <div><b style="display:block;font-size:25px;font-weight:800;color:${NAVY};margin-bottom:8px">${t}</b><div style="font-size:19.5px;line-height:1.6;color:${SUB}">${d}</div></div></div>`).join('')}
    </div>
    <div class="foot">개별 지구의 기준일·동의율·보상 조건은 LH·SH 공고, 구청 고시, 정비사업 정보몽땅에서 반드시 확인</div>
  </div>`;
}

// [이미지 1] 표지 (고해상도 사진 위에 글자)
if (COVER) {
  const ext = path.extname(COVER).slice(1).replace('jpg', 'jpeg');
  const data = `data:image/${ext};base64,${fs.readFileSync(COVER).toString('base64')}`;
  IMAGES['vs_01_cover'] = `<div class="card" style="position:relative;height:1080px;padding:0;overflow:hidden;background:#0d1b2e">
    <div style="position:absolute;inset:0;background:url(${data}) center/cover no-repeat"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,22,40,.10) 0%,rgba(10,22,40,.15) 35%,rgba(10,22,40,.78) 62%,rgba(10,22,40,.94) 100%)"></div>
    <div style="position:absolute;left:64px;top:56px"><span class="kicker" style="background:rgba(30,58,95,.92)">재개발 투자 기초</span></div>
    <div style="position:absolute;left:64px;right:64px;bottom:64px;color:#fff">
      <div style="font-size:92px;font-weight:800;letter-spacing:-2px;line-height:1.1;text-shadow:0 2px 12px rgba(0,0,0,.35)">일반 재개발</div>
      <div style="font-size:42px;font-weight:800;color:#f4c542;margin:10px 0 6px">vs</div>
      <div style="font-size:92px;font-weight:800;letter-spacing:-2px;line-height:1.1;color:#8fe3cf">도심복합개발</div>
      <div style="width:110px;height:6px;background:#f4c542;border-radius:3px;margin:34px 0 30px"></div>
      <div style="font-size:31px;font-weight:600;line-height:1.55">조합이 끄느냐, 공공·신탁이 끄느냐<br>내 땅의 운명이 여기서 갈립니다</div>
      <div style="display:flex;gap:14px;margin-top:30px">${['동의율', '소유권', '사업 기간', '사업성'].map(t => `<span style="border:2px solid rgba(255,255,255,.85);border-radius:999px;padding:9px 22px;font-size:23px;font-weight:700">${t}</span>`).join('')}</div>
    </div>
    <div style="position:absolute;right:40px;bottom:26px;font-size:17px;color:rgba(255,255,255,.75)">AI 생성 이미지</div>
  </div>`;
}

(async () => {
  const browser = await chromium.launch();
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  for (const [name, html] of Object.entries(IMAGES)) {
    if (only.length && !only.includes(name)) continue;
    const tmp = path.join(OUT, `_${name}.html`);
    fs.writeFileSync(tmp, page(html));
    // 먼저 1배로 크기를 재고, 긴 변이 7,680px가 되도록 배율을 정한다
    let ctx = await browser.newContext({ viewport: { width: 1080, height: 1200 } });
    let pg = await ctx.newPage();
    await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready);
    const b = await (await pg.$('.card')).boundingBox();
    await ctx.close();
    const scale = WIDTH ? WIDTH / b.width : LONG / Math.max(b.width, b.height);
    ctx = await browser.newContext({ viewport: { width: 1080, height: Math.ceil(b.height) }, deviceScaleFactor: scale });
    pg = await ctx.newPage();
    await pg.goto('file://' + tmp); await pg.evaluate(() => document.fonts.ready);
    const file = path.join(OUT, name + (name === 'vs_01_cover' ? '.jpg' : '.png'));
    await (await pg.$('.card')).screenshot({ path: file, ...(file.endsWith('.jpg') ? { type: 'jpeg', quality: 92 } : {}) });
    await ctx.close();
    fs.unlinkSync(tmp);
    console.log(name, Math.round(b.width * scale) + 'x' + Math.round(b.height * scale), (fs.statSync(file).size / 1e6).toFixed(1) + 'MB');
  }
  await browser.close();
})();
