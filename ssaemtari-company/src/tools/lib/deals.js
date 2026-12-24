'use strict';
/* 실거래 — 국토교통부 실거래가 공개 API (공공데이터포털, apis.data.go.kr/1613000/RTMSDataSvc…)
   커넥터 ho_finder 의 get_recent_deals_by_code · get_recent_deals 와 같은 모양으로 돌려준다.
   키: DATA_GO_KR_SERVICE_KEY. 한 번 묻는 단위는 「시군구 5자리 × 계약 연월」이라, 달마다 나눠 묻고 합친다. */
const { env, err, fetchText, remember, pool, ownId } = require('./http');

const BASE = 'https://apis.data.go.kr/1613000/';
/* 단독 · 다가구 전월세와 토지 전월세는 커넥터가 주지 않는다 → 페이지가 그렇게 알고 짜여 있어 여기서도 주지 않는다 */
const SVC = {
  '아파트': { '매매': 'RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev', '전월세': 'RTMSDataSvcAptRent/getRTMSDataSvcAptRent' },
  /* 연립다세대 매매는 포털 안내 주소가 RHTrade2 로 바뀌었고 예전 주소(RHTrade)도 살아 있다. 키가 열린 쪽을 찾아 쓴다 */
  '연립다세대': { '매매': ['RTMSDataSvcRHTrade2/getRTMSDataSvcRHTrade2', 'RTMSDataSvcRHTrade/getRTMSDataSvcRHTrade'], '전월세': 'RTMSDataSvcRHRent/getRTMSDataSvcRHRent' },
  '단독다가구': { '매매': 'RTMSDataSvcSHTrade/getRTMSDataSvcSHTrade', '전월세': null },
  '오피스텔': { '매매': 'RTMSDataSvcOffiTrade/getRTMSDataSvcOffiTrade', '전월세': 'RTMSDataSvcOffiRent/getRTMSDataSvcOffiRent' },
  '토지': { '매매': 'RTMSDataSvcLandTrade/getRTMSDataSvcLandTrade', '전월세': null },
};
const TYPES = Object.keys(SVC);
const PAGE = 1000, MAX_PAGES = 12, MAX_DEALS = 9000, PY = 3.3058;

/* 공공데이터포털 키는 「인코딩」 · 「디코딩」 두 가지로 준다. 어느 쪽을 넣어도 되게 한다. */
function serviceKey() {
  const k = env('DATA_GO_KR_SERVICE_KEY');
  if (!k) throw err('no_key', '실거래 · 건축물대장 자료가 아직 연결돼 있지 않아요.', { status: 503 });
  return /%[0-9A-Fa-f]{2}/.test(k) ? k : encodeURIComponent(k);
}

/* ---------- 응답 읽기 (XML · JSON 둘 다) ---------- */
const unesc = (s) => String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const tag = (xml, name) => { const m = xml.match(new RegExp('<' + name + '>([\\s\\S]*?)</' + name + '>')); return m ? unesc(m[1]).trim() : null; };
/* 포털 오류 코드(returnReasonCode · resultCode). 오류 문구의 영문 칸은 시기마다 자리가 바뀌어 코드만 믿는다 */
const REASON = {
  '01': '공공데이터포털 서버 오류', '02': '공공데이터포털 자료 오류', '04': '공공데이터포털 연결 오류', '05': '공공데이터포털이 제때 답하지 않았어요',
  '10': '조회 조건이 잘못됐어요', '11': '조회 조건이 빠졌어요', '12': '없는 API 주소',
  '20': '이 API 의 활용신청이 안 돼 있어요', '22': '오늘 쓸 수 있는 호출 수를 넘었어요', '23': '요청이 한꺼번에 몰렸어요', '29': '이 서버 주소가 포털에서 막혀 있어요',
  '30': '등록되지 않은 키예요(이 API 의 활용신청을 했는지, 발급 직후라면 한두 시간 지났는지)', '31': '키 활용기간이 끝났어요', '32': '등록되지 않은 IP 예요', '99': '알 수 없는 오류',
};
function gatewayError(code, msg, label) {
  const c = String(code == null ? '' : code).trim().padStart(2, '0'), why = REASON[c] || msg || '오류';
  let e;
  if (c === '22') e = err('rate_limited', label + ': ' + why + '. 내일 다시 되거나, 공공데이터포털에서 한도를 늘려 주세요.', { status: 429 });
  else if (c === '23') e = err('rate_limited', label + ': ' + why + '. 조금 뒤 다시 눌러 주세요.', { status: 429, retryable: true, retryAfterMs: 2000 });
  else if (c === '20' || c === '29' || c === '30' || c === '31' || c === '32') e = err('upstream_key', label + ': ' + why + '. 공공데이터포털 마이페이지에서 확인해 주세요.', { status: 502 });
  else if (c === '01' || c === '02' || c === '04' || c === '05' || c === '99') e = err('server_unavailable', label + ': ' + why + '. 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: true });
  else e = err('tool_error', label + ': ' + why + (msg && msg !== why ? ' (' + msg + ')' : ''), { status: 502 });
  e.reason = c;
  return e;
}
/* 본문을 읽을 수 없을 때는 HTTP 상태로 짐작한다 (포털은 키 문제를 401 · 403 으로 돌려준다) */
function unreadable(status, label) {
  let e;
  if (status === 401 || status === 403) e = err('upstream_key', label + ': 공공데이터포털이 이 키를 받아 주지 않았어요(' + status + '). 이 API 의 활용신청이 승인됐는지 확인해 주세요.', { status: 502 });
  else if (status === 429) e = err('rate_limited', label + ': 요청이 몰렸어요. 조금 뒤 다시 눌러 주세요.', { status: 429, retryable: true });
  else if (status >= 500) e = err('server_unavailable', label + ': 공공데이터포털이 잠시 응답하지 않아요(' + status + ').', { status: 502, retryable: true });
  else e = err('tool_error', label + ': 응답을 읽지 못했어요.', { status: 502 });
  e.reason = String(status || '');
  return e;
}
/* → { items: [{…}], total } */
const NODATA = (code) => /^0*3$/.test(String(code).trim());          /* 03 = 자료 없음 → 0건으로 본다 */
function parseBody(text, label, status) {
  const t = String(text || '').trim();
  if (!t) { if (status && status !== 200) throw unreadable(status, label); throw err('server_unavailable', label + ': 빈 응답이 왔어요. 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: true }); }
  if (t[0] === '{') {
    let j; try { j = JSON.parse(t); } catch (e) { throw unreadable(status, label); }
    const g = j.OpenAPI_ServiceResponse && j.OpenAPI_ServiceResponse.cmmMsgHeader;
    if (g) throw gatewayError(g.returnReasonCode, g.returnAuthMsg || g.errMsg, label);
    const r = j.response || j, h = r.header || {}, b = r.body || {};
    if (h.resultCode != null && !/^0+$/.test(String(h.resultCode))) { if (NODATA(h.resultCode)) return { items: [], total: 0 }; throw gatewayError(h.resultCode, h.resultMsg, label); }
    if (!r.header && !r.body) throw unreadable(status, label);
    /* 0건이면 items 가 "" · null · {} 로, 1건이면 item 이 배열이 아니라 객체로 온다 */
    let it = b.items;
    if (it && typeof it === 'object' && !Array.isArray(it)) it = it.item;
    if (it == null || it === '') it = [];
    if (!Array.isArray(it)) it = [it];
    return { items: it, total: +b.totalCount || it.length };
  }
  if (/<OpenAPI_ServiceResponse>/.test(t)) throw gatewayError(tag(t, 'returnReasonCode'), tag(t, 'returnAuthMsg') || tag(t, 'errMsg'), label);
  const rc = tag(t, 'resultCode');
  if (rc != null && !/^0+$/.test(rc)) { if (NODATA(rc)) return { items: [], total: 0 }; throw gatewayError(rc, tag(t, 'resultMsg'), label); }
  if (rc == null && !/<items?[\s>/]/.test(t)) throw unreadable(status, label);
  const items = [];
  const re = /<item>([\s\S]*?)<\/item>/g; let m;
  while ((m = re.exec(t))) {
    const o = {}; const f = /<([A-Za-z0-9_가-힣]+)>([\s\S]*?)<\/\1>/g; let x;
    while ((x = f.exec(m[1]))) o[x[1]] = unesc(x[2]).trim();
    items.push(o);
  }
  return { items, total: +(tag(t, 'totalCount') || items.length) };
}

/* ---------- 한 달치 받기 ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* 한 번 부르고 읽기. 「초당 요청 수 초과」(23)면 잠깐 쉬었다가 두 번까지 다시 */
async function request(url, label) {
  for (let i = 0; ; i++) {
    const r = await fetchText(url, { label, timeoutMs: 15000 });
    try { return parseBody(r.text, label, r.status); }
    catch (e) { if (e && e.reason === '23' && i < 2) { await sleep(1100 + 500 * i); continue; } throw e; }
  }
}
async function fetchPath(path, lawd, ym, label) {
  const key = serviceKey();
  const all = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const p = await request(BASE + path + '?serviceKey=' + key + '&LAWD_CD=' + lawd + '&DEAL_YMD=' + ym + '&pageNo=' + page + '&numOfRows=' + PAGE, label);
    all.push(...p.items);
    if (!p.items.length || all.length >= p.total) return { items: all, capped: false };
  }
  return { items: all, capped: true };
}
/* 주소 후보가 둘이면 이 키가 열린 쪽을 찾아 기억한다. 「그 주소에서만」 날 수 있는 거절(없는 주소 · 활용신청 없음)일 때만 다음 후보로 넘어간다 */
const opened = new Map();
async function fetchMonth(paths, lawd, ym, label) {
  const list = Array.isArray(paths) ? paths : [paths], id = ownId() + '|' + list.join('|');
  let first = null;
  for (const path of opened.has(id) ? [opened.get(id)] : list) {
    try { const r = await fetchPath(path, lawd, ym, label); opened.set(id, path); return r; }
    catch (e) { first = first || e; if (!e || !['12', '20', '30', '403', '404'].includes(e.reason)) throw e; }
  }
  throw first;
}
/* 배포 뒤 점검용: 이 종류의 API 가 이 키로 열려 있는지 지난달 자료 1건만 물어본다 */
async function probe(type, trade, lawd) {
  const paths = [].concat(SVC[type][trade]), label = '실거래(' + type + ' ' + trade + ')', ym = prevYm(window(1).nowYm);
  let first = null;
  for (const path of paths) {
    try { const p = await request(BASE + path + '?serviceKey=' + serviceKey() + '&LAWD_CD=' + lawd + '&DEAL_YMD=' + ym + '&pageNo=1&numOfRows=1', label); return { total: p.total, ym, service: path.split('/')[0] }; }
    catch (e) { first = first || e; if (!e || !['12', '20', '30', '403', '404'].includes(e.reason)) throw e; }
  }
  throw first;
}
function monthCached(type, trade, lawd, ym, nowYm) {
  const path = SVC[type][trade], label = '실거래(' + type + ' ' + trade + ')';
  const recent = ym >= prevYm(nowYm);                 /* 이번 달 · 지난달은 신고가 계속 들어온다 */
  return remember('rtms|' + [].concat(path).join('|') + '|' + lawd + '|' + ym, (recent ? 30 : 360) * 60 * 1000, () => fetchMonth(path, lawd, ym, label));
}

/* ---------- 날짜 (한국 시간) ---------- */
function todayKst() { const d = new Date(Date.now() + 9 * 3600 * 1000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() }; }
const pad = (n) => String(n).padStart(2, '0');
const prevYm = (ym) => { let y = +ym.slice(0, 4), m = +ym.slice(4) - 1; if (m < 1) { m = 12; y--; } return y + pad(m); };
/* 최근 N개월 = 오늘에서 N달 전 같은 날부터. 그 날이 걸친 달까지 받아 온 뒤 계약일로 거른다 */
function window(months) {
  const t = todayKst(); const nowYm = t.y + pad(t.m);
  const yms = [nowYm]; for (let i = 0; i < months; i++) yms.push(prevYm(yms[yms.length - 1]));
  const s = new Date(Date.UTC(t.y, t.m - 1 - months, 1));
  const last = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + 1, 0)).getUTCDate();
  const from = s.getUTCFullYear() + '-' + pad(s.getUTCMonth() + 1) + '-' + pad(Math.min(t.d, last));
  return { yms, from, nowYm };
}

/* ---------- 한 건을 커넥터 모양으로 ---------- */
const pick = (it, ...names) => { for (const n of names) { const v = it[n]; if (v != null && String(v).trim() !== '') return String(v).trim(); } return null; };
const num = (v) => { if (v == null) return null; const n = parseFloat(String(v).replace(/[,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const eok = (man) => +(man / 1e4).toFixed(2) + '억';
function normalize(it, type, trade) {
  const y = pick(it, 'dealYear', '년'), m = pick(it, 'dealMonth', '월'), d = pick(it, 'dealDay', '일');
  const jibun = pick(it, 'jibun', '지번');
  const o = {
    type, tradeType: trade,
    buildingName: pick(it, 'aptNm', 'mhouseNm', 'offiNm', '아파트', '연립다세대', '단지'),
    contractDate: y && m && d ? y + '-' + pad(+m) + '-' + pad(+d) : null,
    floor: num(pick(it, 'floor', '층')),
    exclusiveArea: num(pick(it, 'excluUseAr', '전용면적')),
    landShareArea: trade === '매매' ? num(pick(it, 'landAr', '대지권면적')) : null,
    aptDong: pick(it, 'aptDong', '동'),
    registryDate: pick(it, 'rgstDate', '등기일자'),
    dealType: pick(it, 'dealingGbn', '거래유형'),
    buildYear: pick(it, 'buildYear', '건축년도'),
    canceled: /^o$/i.test(pick(it, 'cdealType', '해제여부') || '') || !!pick(it, 'cdealDay', '해제사유발생일'),
    estimatedHo: null,
    jibun, jibunMasked: !!jibun && /\*/.test(jibun),
    umdNm: pick(it, 'umdNm', '법정동'),
    priceMan: null,
  };
  if (trade === '매매') {
    o.priceMan = num(pick(it, 'dealAmount', '거래금액'));
    o.priceLabel = o.priceMan != null ? eok(o.priceMan) : null;
  } else {
    const dep = num(pick(it, 'deposit', '보증금액', '보증금')), mon = num(pick(it, 'monthlyRent', '월세금액', '월세'));
    o.depositMan = dep; o.monthlyRentMan = mon > 0 ? mon : null; o.rentKind = mon > 0 ? '월세' : '전세';
    o.priceLabel = dep == null ? null : mon > 0 ? '보증 ' + eok(dep) + '/월 ' + mon + '만' : '전세 ' + eok(dep);
    o.contractTerm = pick(it, 'contractTerm', '계약기간');
    o.contractKind = pick(it, 'contractType', '계약구분');
    o.renewalRightUsed = pick(it, 'useRRRight', '갱신요구권사용');
    const pd = num(pick(it, 'preDeposit', '종전계약보증금')), pm = num(pick(it, 'preMonthlyRent', '종전계약월세'));
    o.preDepositMan = pd > 0 ? pd : null; o.preMonthlyRentMan = pm > 0 ? pm : null;
  }
  if (type === '단독다가구') {
    o.houseType = pick(it, 'houseType', '주택유형');
    o.totalFloorArea = num(pick(it, 'totalFloorAr', '연면적'));
    o.plotArea = num(pick(it, 'plottageAr', '대지면적'));
    o.plotAreaPyeong = o.plotArea != null ? +(o.plotArea / PY).toFixed(2) : null;
    o.buildingName = null; o.floor = null; o.exclusiveArea = null;
  }
  if (type === '토지') {
    o.dealArea = num(pick(it, 'dealArea', '거래면적'));
    o.dealAreaPyeong = o.dealArea != null ? +(o.dealArea / PY).toFixed(2) : null;
    o.jimok = pick(it, 'jimok', '지목'); o.landUse = pick(it, 'landUse', '용도지역');
    o.shareDealing = pick(it, 'shareDealingType', '지분거래구분');
    o.buildingName = null; o.floor = null; o.exclusiveArea = null; o.buildYear = null;
  }
  o._umdCd = pick(it, 'umdCd');
  return o;
}

/* ---------- 묶음 통계 (커넥터와 같은 칸) ---------- */
const median = (a) => { if (!a.length) return null; const s = a.slice().sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : Math.round((s[h - 1] + s[h]) / 2); };
/* 매매가 분포. 커넥터가 칸을 나누는 규칙은 공개돼 있지 않아, 칸이 12개를 넘지 않는 가장 촘촘한 간격으로 나눈다(페이지는 이 값을 쓰지 않는다) */
function histogram(sale) {
  if (!sale.length) return null;
  const r = (x) => Math.round(x * 100) / 100, lo = Math.min(...sale) / 1e4, hi = Math.max(...sale) / 1e4;
  const step = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50].find((s) => (hi - lo) / s < 12) || 100;
  const start = Math.floor(lo / step + 1e-9) * step, count = new Map();
  sale.forEach((v) => { const i = Math.floor((v / 1e4 - start) / step + 1e-9); count.set(i, (count.get(i) || 0) + 1); });
  return { stepEok: step, bins: [...count.keys()].sort((a, b) => a - b).map((i) => ({ fromEok: r(start + i * step), toEok: r(start + (i + 1) * step), count: count.get(i) })) };
}
function summarize(deals) {
  if (!deals.length) return { stats: null, histogram: null, rentStats: null, byType: null };
  const live = deals.filter((d) => !d.canceled);
  const sale = live.filter((d) => d.tradeType === '매매' && d.priceMan > 0).map((d) => d.priceMan);
  const rent = live.filter((d) => d.tradeType === '전월세' && d.depositMan != null);
  const js = rent.filter((d) => d.rentKind === '전세'), ws = rent.filter((d) => d.rentKind === '월세');
  const byType = {}; live.forEach((d) => { const k = d.type + '·' + d.tradeType; byType[k] = (byType[k] || 0) + 1; });       /* 해제된 거래는 세지 않는다(커넥터와 같게) */
  return {
    stats: sale.length ? { count: sale.length, minMan: Math.min(...sale), maxMan: Math.max(...sale), medianMan: median(sale), avgMan: Math.round(sale.reduce((a, b) => a + b, 0) / sale.length) } : null,
    histogram: histogram(sale),
    rentStats: rent.length ? { count: rent.length, jeonseCount: js.length, jeonseMedianMan: median(js.map((d) => d.depositMan)), wolseCount: ws.length, wolseMedianDepositMan: median(ws.map((d) => d.depositMan)), wolseMedianRentMan: median(ws.map((d) => d.monthlyRentMan || 0)) } : null,
    byType,
  };
}

/* ---------- 조건 읽기 ---------- */
function readInput(input) {
  const months = Math.min(24, Math.max(1, Math.round(+input.months || 3)));
  const tt = ['매매', '전월세', '전체'].includes(input.trade_type) ? input.trade_type : '매매';
  let types = Array.isArray(input.property_types) && input.property_types.length ? input.property_types : ['아파트'];
  types = types.filter((t, i, a) => TYPES.includes(t) && a.indexOf(t) === i);
  if (!types.length) throw err('bad_request', '주택 종류를 읽지 못했어요.', { status: 400 });
  return { months, tt, types, trades: tt === '전체' ? ['매매', '전월세'] : [tt] };
}
/* 시군구 한 곳의 거래를 모은다. keep(d) 로 거를 수 있다 */
async function collect(lawd, q, keep) {
  const w = window(q.months);
  const jobs = [];
  for (const type of q.types) for (const trade of q.trades) { if (!SVC[type][trade]) continue; for (const ym of w.yms) jobs.push({ type, trade, ym }); }
  let truncated = false; const out = [];
  await pool(jobs, 6, async (j) => {
    const r = await monthCached(j.type, j.trade, lawd, j.ym, w.nowYm);
    if (r.capped) truncated = true;
    for (const it of r.items) {
      const d = normalize(it, j.type, j.trade);
      if (!d.contractDate || d.contractDate < w.from) continue;
      if (keep && !keep(d)) continue;
      out.push(d);
    }
  });
  if (out.length > MAX_DEALS) throw err('response_too_large', '한 번에 받을 자료가 너무 많아요.', { status: 413 });
  out.sort((a, b) => (a.contractDate < b.contractDate ? 1 : a.contractDate > b.contractDate ? -1 : 0));
  return { deals: out, truncated };
}
/* 법정동 코드를 찾을 때 쓰는 원자료(아파트 매매) */
async function rawArea(lawd, months) { return (await collect(lawd, { months, types: ['아파트'], trades: ['매매'] }, null)).deals; }
const strip = (deals) => deals.map((d) => { const o = Object.assign({}, d); delete o._umdCd; return o; });

/* ---------- get_recent_deals_by_code: 시군구 코드(+ 법정동 이름) ---------- */
async function byCode(input) {
  const lawd = String(input.lawd_cd || '').trim();
  if (!/^\d{5}$/.test(lawd)) throw err('bad_request', '시군구 코드(5자리)를 읽지 못했어요.', { status: 400 });
  const q = readInput(input), dong = input.dong ? String(input.dong).trim() : null;
  /* 동 거르개는 커넥터처럼 이름이 꼭 같을 때만 건다 */
  const r = await collect(lawd, q, dong ? (d) => d.umdNm === dong : null);
  return Object.assign({ mode: 'area', query: { lawdCd: lawd, dong, bun: null, ji: null }, months: q.months, selection: { propertyTypes: q.types, tradeType: q.tt },
    dealCount: r.deals.length, deals: strip(r.deals), truncated: r.truncated }, summarize(r.deals),
    { unavailable: null, maskedExcluded: 0, note: '국토교통부 실거래가 공개 자료(공공데이터포털)를 서버에서 직접 조회했어요.' });
}

/* ---------- get_recent_deals: 주소(지번) 한 필지 ---------- */
const sameDong = (d, p) => (d._umdCd && p.bjdongCd ? d._umdCd === p.bjdongCd : !!d.umdNm && !!p.umdNm && (d.umdNm === p.umdNm || d.umdNm.endsWith(' ' + p.umdNm) || p.umdNm.endsWith(' ' + d.umdNm)));
const jibunOf = (p) => (p.platGbCd === '1' ? '산' : '') + String(+p.bun) + (+p.ji ? '-' + +p.ji : '');
const normJibun = (s) => String(s || '').replace(/\s/g, '').replace(/-0+$/, '');
/* 건축물대장 호 목록으로 「추정 호」를 붙인다: 같은 층 + 같은 전용면적인 호가 하나면 추정, 여럿이면 후보 */
function guessHo(d, units) {
  if (d.floor == null || d.exclusiveArea == null) return null;
  const c = units.filter((u) => u.floor === d.floor && Math.abs(u.area - d.exclusiveArea) < 0.006);
  const nm = (u) => (u.dong ? String(u.dong).replace(/동$/, '') + '동' : '');
  if (c.length === 1) return (nm(c[0]) ? nm(c[0]) + ' ' : '') + c[0].ho + '호 (추정)';
  if (c.length > 1 && c.length <= 6) return '후보 ' + c.map((u) => nm(u) + u.ho).join('/') + '호';
  return null;
}
async function byAddress(input, ctx) {
  const address = String(input.address || '').trim();
  if (!address) throw err('bad_request', '주소가 비어 있어요.', { status: 400 });
  const q = readInput(Object.assign({ months: 12, trade_type: '전체' }, input, { property_types: Array.isArray(input.property_types) && input.property_types.length ? input.property_types : TYPES }));
  const p = await require('./parcel').resolveParcel(address, ctx);
  const want = normJibun(jibunOf(p));
  let masked = 0;
  const r = await collect(p.sigunguCd, q, (d) => {
    if (!sameDong(d, p)) return false;
    if (d.jibunMasked) { masked++; return false; }
    return normJibun(d.jibun) === want;
  });
  /* 건물 요약과 추정 호 (건축물대장). 못 받아도 거래 목록은 그대로 준다 */
  let building = { name: null, registerKind: null, platArea: null };
  if (r.deals.some((d) => d.type !== '토지')) {
    try {
      const B = await require('./building').byCode(p, {}, ctx, { maxRows: 1500 });
      building = { name: B.building.name || null, registerKind: B.building.registerKind || null, platArea: B.building.platArea != null ? B.building.platArea : null };
      if (B.units.length && !B.unitsPartial) r.deals.forEach((d) => { if (d.type !== '토지' && d.type !== '단독다가구') d.estimatedHo = guessHo(d, B.units); });
    } catch (e) { /* 건축물대장이 없거나 너무 큰 단지 */ }
  }
  return Object.assign({ query: { input: address, resolved: p.parcel || p.resolved, regionCd: p.sigunguCd + p.bjdongCd, appliedCondition: null }, months: q.months, selection: { propertyTypes: q.types, tradeType: q.tt },
    building, dealCount: r.deals.length, deals: strip(r.deals) }, summarize(r.deals),
    { unavailable: null, maskedExcluded: masked, note: 'estimatedHo는 추정치.' }, r.truncated ? { truncated: true } : null);
}

module.exports = { byCode, byAddress, rawArea, probe, parseBody, request, normalize, window, guessHo, summarize, SVC, serviceKey, gatewayError, _forget() { opened.clear(); } };
