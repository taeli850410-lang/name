'use strict';
/* 건축물대장 — 국토교통부 건축HUB 건축물대장정보 API (공공데이터포털, apis.data.go.kr/1613000/BldRgstHubService)
   커넥터 ho_finder 의 analyze_building 과 같은 모양으로 돌려준다. 키: DATA_GO_KR_SERVICE_KEY (실거래와 같은 키, 활용신청은 따로).
   표제부 · 총괄표제부 · 층별개요 · 전유공용면적 · 지역지구구역 · 주택가격을 받아 합친다. */
const { err, remember, pool } = require('./http');
const { request, serviceKey } = require('./deals');

const BASE = 'https://apis.data.go.kr/1613000/BldRgstHubService/';
const ROWS = 100, PY = 3.3058;
const LABEL = { getBrTitleInfo: '건축물대장(표제부)', getBrRecapTitleInfo: '건축물대장(총괄표제부)', getBrFlrOulnInfo: '건축물대장(층별개요)', getBrExposPubuseAreaInfo: '건축물대장(전유공용면적)', getBrJijiguInfo: '건축물대장(지역지구구역)', getBrHsprcInfo: '건축물대장(주택가격)' };

const num = (v) => { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(/[,\s]/g, '')); return Number.isFinite(n) ? n : null; };
const str = (v) => { const s = v == null ? '' : String(v).trim(); return s || null; };
const pos = (v) => { const n = num(v); return n > 0 ? n : null; };
const r2 = (n) => Math.round(n * 100) / 100;

async function page(op, p, pageNo, extra) {
  let url = BASE + op + '?serviceKey=' + serviceKey() + '&sigunguCd=' + p.sigunguCd + '&bjdongCd=' + p.bjdongCd + '&platGbCd=' + (p.platGbCd || '0') + '&bun=' + p.bun + '&ji=' + p.ji + '&numOfRows=' + ROWS + '&pageNo=' + pageNo + '&_type=json';
  for (const k in extra || {}) if (extra[k]) url += '&' + k + '=' + encodeURIComponent(extra[k]);
  return request(url, LABEL[op]);
}
/* 모든 쪽을 받는다. maxRows 를 넘으면 받은 데까지만 주고 partial 로 알린다 */
async function all(op, p, maxRows, extra) {
  const first = await page(op, p, 1, extra);
  const total = first.total, items = first.items.slice();
  if (!items.length || items.length >= total) return { items, total, partial: false };
  const lastPage = Math.ceil(Math.min(total, maxRows) / ROWS), pages = [];
  for (let n = 2; n <= lastPage; n++) pages.push(n);
  const rest = await pool(pages, 6, (n) => page(op, p, n, extra));
  rest.forEach((r) => items.push(...r.items));
  return { items, total, partial: total > maxRows };
}
const pkey = (p) => [p.sigunguCd, p.bjdongCd, p.platGbCd || '0', p.bun, p.ji].join('-');

/* ---------- 층 · 호 ---------- */
/* 지하는 음수. 옥탑은 대장에 적힌 층 번호 그대로(커넥터와 같게) */
function floorOf(it) {
  const n = num(it.flrNo); if (n == null) return null;
  const under = /지하/.test(String(it.flrGbCdNm || '')) || String(it.flrGbCd || '') === '10';
  return under ? -Math.abs(n) : n;
}
const hoClean = (s) => String(s == null ? '' : s).trim().replace(/\s+/g, '').replace(/호$/, '');
function buildUnits(rows) {
  const map = new Map();
  for (const it of rows) {
    const isExpos = String(it.exposPubuseGbCd) === '1' || /전유/.test(String(it.exposPubuseGbCdNm || ''));
    if (!isExpos) continue;
    if (String(it.mainAtchGbCd || '0') !== '0' && !/주건축물/.test(String(it.mainAtchGbCdNm || '주건축물'))) continue;
    const ho = hoClean(it.hoNm); if (!ho) continue;
    const dong = str(it.dongNm), k = (dong || '') + '|' + ho;
    let u = map.get(k);
    if (!u) { u = { dong, ho, floor: floorOf(it), floorLabel: str(it.flrNoNm), area: 0, purpose: str(it.mainPurpsCdNm) || str(it.etcPurps), _pk: str(it.mgmBldrgstPk) }; map.set(k, u); }
    u.area = r2(u.area + (num(it.area) || 0));
  }
  const list = [...map.values()].filter((u) => u.area > 0);
  const hoNum = (u) => { const m = String(u.ho).match(/\d+/); return m ? +m[0] : 0; };
  list.sort((a, b) => String(a.dong || '').localeCompare(String(b.dong || ''), 'ko') || (a.floor || 0) - (b.floor || 0) || hoNum(a) - hoNum(b) || String(a.ho).localeCompare(String(b.ho)));
  return list;
}

/* ---------- 호 찾기 (커넥터의 match 와 같은 모양) ---------- */
const normDong = (x) => String(x == null ? '' : x).replace(/\s|동$/g, '');
function findMatch(units, cond) {
  if (!cond.floor && !cond.area && !cond.dong && !cond.ho) return null;
  const c = units.filter((u) => (!cond.ho || hoClean(u.ho) === hoClean(cond.ho))
    && (!cond.floor || u.floor === +cond.floor)
    && (!cond.area || Math.abs(u.area - +cond.area) < 0.6)
    && (!cond.dong || !u.dong || !/\d/.test(String(u.dong)) || normDong(u.dong) === normDong(cond.dong)));
  if (!c.length) return { status: 'none', message: '조건에 맞는 호를 찾지 못했습니다.', candidates: [] };
  if (cond.ho && c.length === 1) return { status: 'exact', confidence: '확정(호 직접 지정)', candidates: c };
  return c.length === 1 ? { status: 'matched', confidence: '층 · 면적으로 하나만 남음', candidates: c } : { status: 'candidates', confidence: '후보 ' + c.length + '개', candidates: c };
}

/* ---------- 필지 코드로 조회 ---------- */
async function load(p, opts) {
  const maxRows = (opts && opts.maxRows) || 6000;
  const [title, recap, floors, jijigu, expos] = await Promise.all([
    all('getBrTitleInfo', p, 500),
    all('getBrRecapTitleInfo', p, 100).catch(() => ({ items: [] })),
    all('getBrFlrOulnInfo', p, 1500).catch(() => ({ items: [] })),
    all('getBrJijiguInfo', p, 200).catch(() => ({ items: [] })),
    all('getBrExposPubuseAreaInfo', p, maxRows).catch((e) => { if (e && (e.code === 'upstream_key' || e.code === 'rate_limited' || e.code === 'no_key')) throw e; return { items: [], failed: true }; }),
  ]);
  return { title: title.items, recap: recap.items, floors: floors.items, jijigu: jijigu.items, expos };
}
async function byCode(p, cond, ctx, opts) {
  cond = cond || {};
  const raw = await remember('bld|' + pkey(p) + '|' + ((opts && opts.maxRows) || 6000), 6 * 3600 * 1000, () => load(p, opts));
  const notes = [];
  const mains = raw.title.filter((t) => String(t.mainAtchGbCd || '0') === '0' || /주건축물/.test(String(t.mainAtchGbCdNm || '')));
  const titles = mains.length ? mains : raw.title;
  if (!titles.length && !raw.recap.length) throw err('tool_error', '이 지번의 건축물대장을 찾지 못했어요. 지번(본번-부번)을 확인해 주세요.', { status: 404 });
  const t = titles.slice().sort((a, b) => (num(b.totArea) || 0) - (num(a.totArea) || 0))[0] || {};
  const rc = raw.recap[0] || null, many = titles.length > 1;
  const sum = (k) => { const s = titles.reduce((a, x) => a + (num(x[k]) || 0), 0); return s > 0 ? s : null; };
  const kind = /집합/.test(String(t.regstrGbCdNm || (rc && rc.regstrGbCdNm) || '')) ? '집합건물' : '일반건축물';
  const zoning = raw.jijigu.map((j) => ({ category: str(j.jijiguGbCdNm), name: str(j.jijiguCdNm), representative: /^(1|y)$/i.test(String(j.reprYn || '')), etc: str(j.etcJijigu) })).filter((z) => z.name || z.etc);
  const zones = zoning.filter((z) => /용도지역/.test(z.category || ''));
  const primary = (zones.find((z) => z.representative) || zones[0] || {}).name || null;

  /* 층별개요는 가장 큰 동 것만 (여러 동이면 동마다 따로라 섞지 않는다) */
  const fl = raw.floors.filter((f) => !many || !t.dongNm || String(f.dongNm || '').trim() === String(t.dongNm || '').trim());
  const floorTable = fl.map((f) => ({ floor: floorOf(f), floorLabel: str(f.flrNoNm), purpose: str(f.mainPurpsCdNm), etcPurpose: str(f.etcPurps), area: num(f.area), structure: str(f.strctCdNm) }))
    .sort((a, b) => (a.floor || 0) - (b.floor || 0));

  let units = buildUnits(raw.expos.items), unitsPartial = !!raw.expos.partial;
  /* 큰 단지에서 호를 지정했는데 받은 범위에 없으면 그 호만 따로 묻는다 */
  if (unitsPartial && cond.ho && !units.some((u) => hoClean(u.ho) === hoClean(cond.ho))) {
    /* 대장에 「2304」로 적힌 곳도 「2304호」로 적힌 곳도 있어 두 가지로 묻는다 */
    for (const hoNm of [hoClean(cond.ho), hoClean(cond.ho) + '호']) {
      try {
        const one = await all('getBrExposPubuseAreaInfo', p, 400, { hoNm, dongNm: cond.dong ? String(cond.dong) : '' });
        const found = buildUnits(one.items);
        if (found.length) { units = units.concat(found); break; }
      } catch (e) { break; /* 못 받으면 후보 없이 간다 */ }
    }
  }
  if (unitsPartial) notes.push('세대수가 많아 호 목록을 일부만 받았습니다. 대지지분 추정은 표시하지 않습니다.');
  if (raw.expos.failed) notes.push('전유부 자료를 받지 못했습니다.');

  const platArea = pos((rc && rc.platArea) || t.platArea), totArea = pos(many && rc ? rc.totArea : t.totArea) || sum('totArea');
  const sumExclusive = r2(units.reduce((a, u) => a + u.area, 0));
  /* 추정 대지지분 = 대지면적 × 전용면적 ÷ 전용면적 합계 (호 목록을 다 받았을 때만) */
  units.forEach((u) => {
    const share = !unitsPartial && platArea && sumExclusive > 0 ? r2(platArea * u.area / sumExclusive) : null;
    u.estLandShare = share; u.estLandSharePyeong = share != null ? r2(share / PY) : null;
    u.officialPrice = null; u.officialPriceLabel = null; u.officialPriceYear = null;
  });
  /* 호별 공시가격 (주택가격). 호가 많으면 건너뛴다 */
  if (units.length && units.length <= 200 && !unitsPartial && units.some((u) => u._pk)) {
    try {
      const hs = await remember('hsprc|' + pkey(p), 12 * 3600 * 1000, () => all('getBrHsprcInfo', p, 4000));
      const best = new Map();
      /* 기준일(stdDay)이 가장 늦은 가격을 쓴다. 없으면 생성일(crtnDay) */
      hs.items.forEach((h) => { const pk = str(h.mgmBldrgstPk), day = String(str(h.stdDay) || str(h.crtnDay) || ''), v = pos(h.hsprc); if (!pk || !v) return; const b = best.get(pk); if (!b || day > b.day) best.set(pk, { day, v }); });
      let n = 0, year = null;
      units.forEach((u) => { const b = u._pk && best.get(u._pk); if (!b) return; u.officialPrice = b.v; u.officialPriceLabel = (b.v / 1e8).toFixed(2) + '억'; u.officialPriceYear = +b.day.slice(0, 4) || null; n++; year = b.day; });
      if (n) notes.push('호별 공시가격 ' + n + '건 병합 (' + (year ? +year.slice(0, 4) + '.' + +year.slice(4, 6) + '.' + +year.slice(6, 8) : '') + ' 기준).');
    } catch (e) { /* 공시가격은 없어도 된다 */ }
  }
  units.forEach((u) => { delete u._pk; });
  if (primary) notes.unshift('용도지역: ' + primary + '.');
  if (!units.length && !raw.expos.failed) notes.push('전유부 데이터가 없습니다.');
  else if (units.length) notes.push('호수·대지지분은 추정치입니다. 확정은 등기부등본으로 확인하세요.');

  const condOut = { floor: cond.floor != null && cond.floor !== '' ? +cond.floor : null, area: cond.exclusive_area != null && cond.exclusive_area !== '' ? +cond.exclusive_area : null, dong: str(cond.dong), ho: str(cond.ho) };
  const asked = condOut.floor || condOut.area || condOut.dong || condOut.ho;
  const regionCd = p.sigunguCd + p.bjdongCd;
  return {
    query: { input: p.input || null, resolved: p.parcel || p.resolved || str(t.platPlc) || null, regionCd, appliedCondition: asked ? condOut : null },
    building: {
      name: str((rc && rc.bldNm) || t.bldNm), address: str(t.platPlc || (rc && rc.platPlc)), roadAddress: str(t.newPlatPlc || (rc && rc.newPlatPlc)),
      registerKind: kind, mainPurpose: str(t.mainPurpsCdNm || (rc && rc.mainPurpsCdNm)), platArea, totArea: totArea != null ? r2(totArea) : null,
      households: pos(many && rc ? rc.hhldCnt : t.hhldCnt) || (many ? sum('hhldCnt') : null), families: pos(many && rc ? rc.fmlyCnt : t.fmlyCnt) || (many ? sum('fmlyCnt') : null),
      floors: { ground: pos(t.grndFlrCnt), underground: pos(t.ugrndFlrCnt) }, approvalDate: str(t.useAprDay || (rc && rc.useAprDay)), structure: str(t.strctCdNm),
      titleCount: titles.length || 1, floorTable, zoning, primaryZone: primary, mixedUse: zones.length > 1 ? zones.map((z) => z.name).filter(Boolean) : null,
    },
    unitCount: units.length, sumExclusiveArea: sumExclusive, unitsPartial,
    match: findMatch(units, condOut), units, notes,
  };
}

/* ---------- analyze_building: 지번주소로 ---------- */
async function analyze(input, ctx) {
  const address = String(input.address || '').trim();
  if (!address) throw err('bad_request', '주소가 비어 있어요.', { status: 400 });
  const p = await require('./parcel').resolveParcel(address, ctx);
  p.input = address;
  const out = await byCode(p, { floor: input.floor, exclusive_area: input.exclusive_area, dong: input.dong, ho: input.ho }, ctx);
  delete out.unitsPartial;        /* 안에서만 쓰는 표시 (커넥터 응답에는 없다) */
  return out;
}

module.exports = { analyze, byCode, buildUnits, findMatch, floorOf };
