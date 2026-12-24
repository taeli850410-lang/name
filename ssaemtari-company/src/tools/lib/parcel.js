'use strict';
/* 지번 주소 → 필지 코드.
   ① 브이월드 키가 있으면 브이월드로 찾는다(도로명 주소 · 좌표까지).
   ② 브이월드 키가 없거나 브이월드가 답하지 않으면 여기 든 법정동 코드표로 찾는다(지번 주소만).
      그래서 공공데이터포털 키 하나만 있어도 건축물대장 · 같은 번지 실거래가 나온다.
   코드표: lib/bjdong.json(법정동 이름 → 뒤 5자리), lib/regions.json(시군구 5자리 → [시도, 이름]).
     PublicDataReader(MIT, github.com/WooilJeong/PublicDataReader)의 법정동 표에 2023~2026년 바뀐 앞자리를 고쳐 넣었다
     (강원 51 · 전북 52 · 군위 27720 · 전남광주 12). 부천 · 화성 · 인천 네 구는 뒤 5자리까지 바뀌어 표에 없다 → 그 시군구의 실거래 자료에서 법정동 코드를 찾는다. */
const { env, err, remember } = require('./http');

let _bj, _rg;
const BJ = () => _bj || (_bj = require('./bjdong.json'));
const RG = () => _rg || (_rg = require('./regions.json'));
const dongs = new Map();
function dongTable(code) {
  if (dongs.has(code)) return dongs.get(code);
  const s = BJ()[code], t = s ? s.split('|').map((x) => [x.slice(0, -5), x.slice(-5)]).sort((a, b) => b[0].length - a[0].length) : null;
  dongs.set(code, t); return t;
}

const SIDO = [['서울', /^서울(특별시|시)?$/], ['부산', /^부산(광역시|시)?$/], ['대구', /^대구(광역시|시)?$/], ['인천', /^인천(광역시|시)?$/], ['대전', /^대전(광역시|시)?$/], ['울산', /^울산(광역시|시)?$/],
  ['세종', /^세종(특별자치시|시)?$/], ['경기', /^경기(도)?$/], ['강원', /^강원(특별자치도|도)?$/], ['충북', /^(충북|충청북도)$/], ['충남', /^(충남|충청남도)$/], ['전북', /^(전북|전북특별자치도|전라북도)$/],
  ['전남광주', /^(전남광주|전남광주통합특별시|전남|전라남도|광주|광주광역시)$/], ['경북', /^(경북|경상북도)$/], ['경남', /^(경남|경상남도)$/], ['제주', /^제주(특별자치도|도)?$/]];

/* 「서울 마포구 망원동 460-3 201호」 → { code, sido, gu, dong, bj, san, bun, ji }. 못 읽으면 null */
function parseAddress(text) { return parseWith(text, true) || (/^\s*광주시?\s/.test(String(text || '')) ? parseWith(text, false) : null); }      /* 「광주시 …」는 전남광주가 아니면 경기도 광주시 */
function parseWith(text, useSido) {
  const t = String(text || '').replace(/[(),]/g, ' ').replace(/번지/g, ' ').trim().split(/\s+/);
  if (t.length < 2) return null;
  let sido = null, i = 0;
  const hit = useSido && SIDO.find(([, re]) => re.test(t[0]));
  if (hit) { sido = hit[0]; i = 1; }
  const list = Object.entries(RG()).filter(([, v]) => !sido || v[0] === sido);
  const rest = t.slice(i);
  /* 시군구: 「수원시 영통구」 · 「수원 영통구」 · 「마포구」. 두 낱말 이름을 먼저 본다 */
  let found = [], used = 0;
  for (const n of [2, 1]) {
    const w = rest.slice(0, n).join(' '); if (rest.length <= n) continue;
    found = list.filter(([, v]) => v[1] === w || v[1].replace(/시 /, ' ') === w || (n === 2 && v[1].split(' ').length === 1 && v[0] === '전남광주' && /^광주시?$/.test(rest[0]) && v[1] === rest[1]));
    if (found.length) { used = n; break; }
  }
  /* 세종은 시군구가 없다 */
  if (!found.length && sido === '세종') { found = list; used = 0; }
  if (!found.length) return null;
  const tail = rest.slice(used).join(' ');
  for (const [code, v] of found) {
    const m = tail.match(/^(.*?[가-힣0-9·]+(?:동|리|가|읍|면|로))\s*(산)?\s*(\d+)(?:\s*-\s*(\d+))?(?:\s|$|[가-힣])/) || tail.match(/^(.*?[가-힣0-9·]+)\s+(산)?\s*(\d+)(?:\s*-\s*(\d+))?(?:\s|$)/);
    if (!m) continue;
    const name = m[1].trim(), tbl = dongTable(code);
    let row = null;
    if (tbl) {
      row = tbl.find((x) => x[0] === name) || tbl.find((x) => x[0].replace(/ /g, '') === name.replace(/ /g, ''));
      if (!row) { const last = name.split(' ').slice(-1)[0], c = tbl.filter((x) => x[0].split(' ').slice(-1)[0] === last); if (c.length === 1) row = c[0]; }
      if (!row) { const legal = name.replace(/(제)?\d+동$/, '동'); if (legal !== name) row = tbl.find((x) => x[0] === legal); }        /* 행정동(망원1동) → 법정동(망원동) */
      if (!row) continue;
    }
    return { code, sido: v[0], gu: v[1], dong: row ? row[0] : name, bj: row ? row[1] : '', san: !!m[2], bun: String(+m[3]), ji: String(+(m[4] || 0)) };
  }
  return null;
}
const pad4 = (n) => String(+n).padStart(4, '0');
/* 표에 없는 시군구(부천 · 화성 · 인천 네 구): 그곳의 최근 아파트 매매 신고에서 법정동 코드를 찾는다 */
function dongFromDeals(code, dong) {
  return remember('umd|' + code, 24 * 3600 * 1000, async () => {
    const r = await require('./deals').rawArea(code, 6), map = {};
    r.forEach((d) => { if (d._umdCd && d.umdNm) map[d.umdNm] = d._umdCd; });
    return map;
  }).then((map) => map[dong] || '');
}
async function local(address) {
  const a = parseAddress(address);
  if (!a) return null;
  const bj = a.bj || await dongFromDeals(a.code, a.dong);
  if (!/^\d{5}$/.test(bj)) return null;
  const text = a.sido + ' ' + a.gu + ' ' + a.dong + ' ' + (a.san ? '산' : '') + a.bun + (+a.ji ? '-' + a.ji : '');
  return { pnu: a.code + bj + (a.san ? '2' : '1') + pad4(a.bun) + pad4(a.ji), sigunguCd: a.code, bjdongCd: bj, platGbCd: a.san ? '1' : '0', bun: pad4(a.bun), ji: pad4(a.ji),
    umdNm: a.dong, resolved: text, parcel: text, lat: null, lng: null, by: 'table' };
}
async function resolveParcel(address, ctx) {
  let first = null;
  if (env('VWORLD_API_KEY')) {
    try { return await require('./vworld').resolveParcel(address, ctx); }
    catch (e) { if (!e || !['upstream_key', 'server_unavailable', 'rate_limited'].includes(e.code)) throw e; first = e; }
  }
  const p = await local(address);
  if (p) return p;
  if (first) throw first;
  throw err('addr_not_found', '이 주소를 찾지 못했어요. 도로명 주소가 아니라 지번 주소로, 시 · 구 · 동 · 번지까지 적어 주세요. 예: 서울 마포구 망원동 460-3', { status: 404 });
}
module.exports = { resolveParcel, parseAddress, local };
