'use strict';
/* 주소 · 필지 — 브이월드 오픈API (api.vworld.kr). 커넥터 vworld 의 analyze_address · geocode_address · search_place 와 같은 모양으로 돌려준다.
   키: VWORLD_API_KEY.
   · 브이월드 키는 발급할 때 적은 서비스 주소 한 곳에 묶인다. 서버에서 부를 때는 그 주소를 domain 값과 Referer 로 함께 보내야
     토지이용계획(NED) 같은 API 가 열린다. VWORLD_DOMAIN 이 있으면 그 값을, 없으면 지금 접속한 주소를 보낸다.
   · 해외 IP 는 연결 자체가 끊긴다 → 서울 리전(icn1)의 Node 함수에서만 부른다.
   · 오류도 HTTP 200 으로 온다. 응답 본문의 status · resultCode 를 읽어 판단한다. */
const { env, err, fetchText, remember, isOwn } = require('./http');

const HOST = 'https://api.vworld.kr';
/* 브이월드는 해외에서 오는 요청을 끊는다. 함수가 서울(icn1)이 아닌 곳에서 돌면 그 사실을 알려 준다 */
const abroad = () => { const r = env('VERCEL_REGION'); return !!r && r !== 'icn1'; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function auth(ctx) {
  const key = env('VWORLD_API_KEY');
  if (!key) throw err('no_key', '브이월드(토지이용계획 · 주소) 자료가 아직 연결돼 있지 않아요.', { status: 503 });
  const site = (env('VWORLD_DOMAIN') || (ctx && ctx.host) || '').replace(/\/+$/, '');
  const bare = site.replace(/^https?:\/\//i, '');
  const url = !site ? '' : /^https?:\/\//i.test(site) ? site : (/^(localhost|127\.|\[::1\])/.test(bare) ? 'http://' : 'https://') + bare;
  return { key, url, bare };
}
const qs = (o) => Object.keys(o).filter((k) => o[k] != null && o[k] !== '').map((k) => k + '=' + encodeURIComponent(o[k])).join('&');

/* 응답 안의 오류를 한 모양으로: { code, text } 또는 null.
   주소 · 검색: { response: { status:'ERROR', error:{ code, text } } }
   토지이용계획(NED): { landUses: { resultCode:'INVALID_KEY', resultMsg } } — 묶음 이름은 API 마다 다르다 */
function errorOf(j) {
  if (!j || typeof j !== 'object') return null;
  const r = j.response;
  if (r && r.status === 'ERROR') return { code: String((r.error && r.error.code) || 'ERROR'), text: String((r.error && r.error.text) || '') };
  for (const k of Object.keys(j)) {
    const v = j[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && v.field === undefined) {
      const c = v.resultCode == null ? '' : String(v.resultCode).trim();
      if (c && !/^0+$/.test(c) && !/^(OK|NORMAL)/i.test(c)) return { code: c, text: String(v.resultMsg || '') };
    }
  }
  return null;
}
function vwError(e, label) {
  const code = String((e && e.code) || ''), text = String((e && e.text) || '');
  if (/OVER_REQUEST_LIMIT/i.test(code)) return err('rate_limited', label + ': 브이월드 하루 호출 한도를 넘었어요. 내일 다시 되거나, 브이월드에서 한도를 확인해 주세요.', { status: 429 });
  if (/KEY/i.test(code)) return err('upstream_key', label + ': 브이월드가 이 키를 받아 주지 않았어요(' + code + '). ' + (isOwn('VWORLD_API_KEY') ? '키가 만료되지 않았는지, 브이월드에 등록한 서비스 주소와 「자료 연결」에 적은 주소가 같은지 확인해 주세요.' : '사이트 주인이 키의 만료일과 등록한 서비스 주소를 확인해야 해요.'), { status: 502 });
  if (/SYSTEM_ERROR|UNKNOWN_ERROR/i.test(code)) return err('server_unavailable', label + ': 브이월드가 잠시 응답하지 않아요. 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: true });
  return err('tool_error', label + ': ' + (text || code || '오류'), { status: 502 });
}
async function call(path, params, ctx, label) {
  const a = auth(ctx);
  /* 첫 번째는 주소 전체(https://…), INCORRECT_KEY 가 오면 호스트만 넣어 한 번 더(같은 요청이 가끔 틀렸다고 오는 일도 있다) */
  const domains = a.bare && a.bare !== a.url ? [a.url, a.bare] : [a.url];
  let last = null;
  for (let i = 0; i < Math.max(2, domains.length); i++) {
    const domain = domains[Math.min(i, domains.length - 1)];
    let r;
    try { r = await fetchText(HOST + path + '?' + qs(Object.assign({}, params, { key: a.key, domain })), { label, timeoutMs: 12000, headers: a.url ? { Referer: a.url + '/' } : {} }); }
    catch (e) { if (abroad()) throw err('server_unavailable', label + ': 브이월드는 해외 서버의 요청을 받지 않아요. 지금 이 사이트의 서버가 서울이 아닌 곳(' + env('VERCEL_REGION') + ')에서 돌고 있어서, 사이트 주인이 서버 지역을 서울로 바꿔야 해요.', { status: 502 }); throw e; }
    if (r.status === 429) { last = err('rate_limited', label + ': 브이월드에 요청이 몰렸어요. 조금 뒤 다시 눌러 주세요.', { status: 429, retryable: true, retryAfterMs: 3000 }); await sleep(700); continue; }
    let j = null;
    try { j = JSON.parse(r.text); } catch (e) { j = null; }
    if (!j) {
      const m = /"code"\s*:\s*"([A-Z_]+)"/.exec(r.text) || /"resultCode"\s*:\s*"([A-Z_]+)"/.exec(r.text);   /* 오류 본문이 깨진 JSON 으로 올 때가 있다 */
      if (m) j = { response: { status: 'ERROR', error: { code: m[1], text: '' } } };
      else if (r.status === 401 || r.status === 403) throw err('upstream_key', label + ': 브이월드가 이 키를 받아 주지 않았어요. 키와 서비스 주소를 확인해 주세요.', { status: 502 });
      else { last = err('server_unavailable', label + ': 브이월드 응답을 읽지 못했어요. 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: true }); await sleep(400); continue; }
    }
    const e = errorOf(j);
    if (e && /INCORRECT_KEY/i.test(e.code) && i === 0) { last = vwError(e, label); await sleep(300); continue; }
    if (e) throw vwError(e, label);
    return j;
  }
  throw last;
}

/* ---------- 주소 → 좌표 ---------- */
async function coordOnce(address, type, ctx) {
  const j = await call('/req/address', { service: 'address', request: 'getcoord', version: '2.0', crs: 'EPSG:4326', address, refine: 'true', simple: 'false', format: 'json', errorformat: 'json', type: type.toUpperCase() }, ctx, '주소 찾기');
  const r = j.response || {};
  if (r.status !== 'OK' || !r.result || !r.result.point) return null;
  const x = +r.result.point.x, y = +r.result.point.y;
  if (!isFinite(x) || !isFinite(y)) return null;
  return { text: (r.refined && r.refined.text) || address, st: (r.refined && r.refined.structure) || {}, x, y, type };
}
const looksRoad = (a) => /(로|길)\s*\d+(-\d+)?(\s|$|,|\()/.test(a) && !/(동|리|가)\s*(산\s*)?\d+(-\d+)?\s*(번지)?\s*$/.test(a.trim());
/* 지번으로 먼저, 안 되면 도로명으로(도로명처럼 보이면 그 반대). want 를 주면 그 종류만 */
function geocode(address, ctx, want) {
  const a = String(address || '').trim().replace(/\s+/g, ' ');
  return remember('vw-geo|' + (want || '') + '|' + a, 6 * 3600 * 1000, async () => {
    const order = want ? [want] : looksRoad(a) ? ['road', 'parcel'] : ['parcel', 'road'];
    for (const t of order) { const g = await coordOnce(a, t, ctx); if (g) return g; }
    return null;
  });
}

/* ---------- 필지 코드 (PNU 19자리 = 법정동 10 + 대지/산 1 + 본번 4 + 부번 4) ---------- */
/* 「460-3」「산 12-1」「534-1공」 → { san, bun, ji } */
function parseJibun(s) {
  const m = String(s || '').replace(/번지/g, '').match(/(산)?\s*(\d+)(?:\s*-\s*(\d+))?/);
  return m ? { san: !!m[1], bun: m[2], ji: m[3] || '0' } : null;
}
const pad4 = (n) => String(+n).padStart(4, '0');
const pnuOf = (code10, level5) => { const jb = parseJibun(level5); return /^\d{10}$/.test(code10) && jb ? code10 + (jb.san ? '2' : '1') + pad4(jb.bun) + pad4(jb.ji) : ''; };
const dongOf = (parcelText) => String(parcelText || '').replace(/\s*(산\s*)?\d+(-\d+)?\s*[가-힣]?$/, '').trim().split(' ').slice(-1)[0] || '';
/* 도로명 주소의 필지: 주소 검색 결과의 id 가 PNU 다. 엉뚱한 곳이 걸리지 않게 좌표가 40m 안일 때만 쓴다 */
async function parcelBySearch(g, ctx) {
  const query = g.text.replace(/\s*\(.*\)\s*$/, '');
  const j = await call('/req/search', { service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', size: 5, page: 1, query, type: 'address', category: 'road', format: 'json', errorformat: 'json' }, ctx, '주소 찾기');
  const items = (j.response && j.response.result && j.response.result.items) || [];
  for (const it of items) {
    const x = it.point ? +it.point.x : NaN, y = it.point ? +it.point.y : NaN;
    if (!/^\d{19}$/.test(String(it.id || '')) || !isFinite(x) || !isFinite(y)) continue;
    if (Math.abs(x - g.x) < 0.00045 && Math.abs(y - g.y) < 0.00036) return { pnu: String(it.id), parcel: (it.address && it.address.parcel) || '' };
  }
  return null;
}
/* 좌표 → 지번주소 (검색으로 못 얻었을 때) */
async function parcelAt(g, ctx) {
  const j = await call('/req/address', { service: 'address', request: 'getAddress', version: '2.0', crs: 'EPSG:4326', point: g.x + ',' + g.y, type: 'PARCEL', zipcode: 'false', simple: 'false', format: 'json', errorformat: 'json' }, ctx, '주소 찾기');
  const res = j.response && j.response.result, it = Array.isArray(res) ? res[0] : res;
  if (!it || !it.structure) return null;
  const pnu = pnuOf(String(it.structure.level4LC || ''), it.structure.level5);
  return pnu ? { pnu, parcel: it.text || '', dong: String(it.structure.level4L || '').trim() } : null;
}
/* 실거래 · 건축물대장에 쓰는 필지 코드. 못 찾으면 addr_not_found */
async function resolveParcel(address, ctx) {
  const g = await geocode(address, ctx);
  if (!g) throw err('addr_not_found', '이 주소를 찾지 못했어요.', { status: 404 });
  let pnu = '', parcel = '', umdNm = '';
  if (g.type === 'parcel') {
    const lc = String(g.st.level4LC || '');
    pnu = /^\d{19}$/.test(lc) ? lc : pnuOf(lc, g.st.level5);
    parcel = g.text; umdNm = String(g.st.level4L || '').trim();
  } else umdNm = String(g.st.level3 || '').trim();
  if (!pnu) {
    const s = g.type === 'road' ? await parcelBySearch(g, ctx).catch((e) => { if (e && (e.code === 'upstream_key' || e.code === 'rate_limited')) throw e; return null; }) : null;
    const p = s || await parcelAt(g, ctx);
    if (p) { pnu = p.pnu; parcel = p.parcel || parcel; umdNm = umdNm || p.dong || dongOf(p.parcel); }
  }
  if (!/^\d{19}$/.test(pnu)) throw err('addr_not_found', '이 주소의 지번을 찾지 못했어요. 지번 주소(동 + 번지)로 적어 주세요.', { status: 404 });
  return { pnu, sigunguCd: pnu.slice(0, 5), bjdongCd: pnu.slice(5, 10), platGbCd: pnu[10] === '2' ? '1' : '0', bun: pnu.slice(11, 15), ji: pnu.slice(15, 19),
    umdNm, resolved: g.text, parcel, lat: g.y, lng: g.x };
}

/* ---------- 필지의 용도지역 · 지구 (토지이용계획 속성, getLandUseAttr) ---------- */
function landUse(pnu, ctx) {
  return remember('vw-lu|' + pnu, 12 * 3600 * 1000, async () => {
    const j = await call('/ned/data/getLandUseAttr', { pnu, format: 'json', numOfRows: 1000, pageNo: 1 }, ctx, '토지이용계획');
    let f = j.landUses && j.landUses.field;          /* 자료가 없으면 { response:{ totalCount:"0" } } 로 온다 */
    if (f && !Array.isArray(f)) f = [f];              /* 한 줄이면 배열이 아니라 객체 */
    /* 「접합」(필지 밖에서 맞닿기만 한 것)은 빼고, 포함 · 저촉만 */
    return (f || []).filter((r) => r && String(r.cnflcAt || '') !== '3' && !/접함|접합/.test(String(r.cnflcAtNm || ''))).map((r) => String(r.prposAreaDstrcCodeNm || '').trim()).filter(Boolean);
  });
}
const RE_ZONE = /^(.*(전용주거|일반주거|준주거|상업|공업|녹지|관리|농림|자연환경보전)지역)(\(.*\))?$/;
const RE_BROAD = /^(도시지역|관리지역|농림지역|자연환경보전지역)$/;
const RE_REDEV = /정비구역|재정비촉진|재개발|재건축|주거환경개선|정비예정구역|도시환경정비/;
const RE_DEV = /도시개발구역|택지개발|공공주택지구|도시재생|역세권개발|경제자유구역|산업단지|기업도시|혁신도시/;
/* 건축 · 이용을 직접 묶는 용도지구 · 용도구역 · 보호구역. 수도권 권역처럼 넓게 깔린 것은 「그밖의규제」로 따로 낸다 */
const RE_DISTRICT = /(경관|미관|고도|방화|방재|보호|보존|취락|개발진흥|특정용도제한|복합용도|위락|리모델링)지구|개발제한구역|도시자연공원구역|시가화조정구역|수산자원보호구역|입지규제최소구역|문화재|국가유산|역사문화|군사|통제보호구역|제한보호구역|상수원|비행안전|절대보호|농업진흥|농업보호|보전산지|임업용산지|공익용산지|공원구역|습지보호|하천구역|재해위험/;
function classify(names) {
  const uniq = (a) => a.filter((x, i) => x && a.indexOf(x) === i);
  const zones = [], broad = [], district = [], redev = [], dev = [], etc = []; let permit = 'N', unit = 'N';
  uniq(names).forEach((n) => {
    if (/지구단위계획/.test(n)) { unit = 'Y'; return; }
    if (/토지거래/.test(n)) { permit = 'Y'; district.push(n); return; }
    if (RE_BROAD.test(n)) { broad.push(n); return; }
    const z = RE_ZONE.exec(n);
    if (z) { zones.push(z[1]); if (z[3]) etc.push(n); return; }      /* 「제2종일반주거지역(7층이하)」→ 용도지역은 이름만, 조건은 그밖의규제로 */
    if (RE_REDEV.test(n)) { redev.push(n); return; }
    if (RE_DEV.test(n)) { dev.push(n); return; }
    (RE_DISTRICT.test(n) ? district : etc).push(n);
  });
  /* 세분된 이름이 없을 때만 큰 이름(농림지역 등)을 쓴다. 「도시지역」만 있으면 미지정으로 본다 */
  const z = uniq(zones).length ? uniq(zones) : broad.filter((b) => b !== '도시지역');
  return { zones: z, district: uniq(district), redev, dev, etc: uniq(etc), permit, unit };
}

/* ---------- analyze_address · geocode_address ---------- */
async function analyzeAddress(input, ctx) {
  const address = String((input && input.address) || '').trim();
  if (!address) return { '성공': false, '주소': address, '메시지': '주소가 비어 있습니다.' };
  let p;
  try { p = await resolveParcel(address, ctx); }
  catch (e) { if (e && e.code === 'addr_not_found') return { '성공': false, '주소': address, '메시지': '좌표를 찾지 못했습니다.' }; throw e; }
  const c = classify(await landUse(p.pnu, ctx));
  const out = { '성공': true, '주소': address, '정제주소': p.resolved, '위도': p.lat, '경도': p.lng, '용도지역': c.zones, '용도지구': c.district, '도시개발': c.dev,
    '토지거래허가구역': c.permit, '지구단위계획': c.unit, '정비구역': c.redev };
  if (c.etc.length) out['그밖의규제'] = c.etc;        /* 커넥터에는 없는 덤: 권역 · 가축사육제한 · 도시계획시설 저촉 등 */
  return out;
}
async function geocodeAddress(input, ctx) {
  const address = String((input && input.address) || '').trim();
  const want = /^road$/i.test(String((input && input.addressType) || '')) ? 'road' : '';
  const g = address ? await geocode(address, ctx, want) : null;
  if (!g) return { '성공': false, '주소': address, '메시지': '좌표를 찾지 못했습니다.' };
  return { '성공': true, '주소': address, '정제주소': g.text, '위도': g.y, '경도': g.x };
}

/* ---------- search_place: 이름으로 장소 찾기 (최대 5곳) ---------- */
function searchPlace(input, ctx) {
  const query = String((input && input.query) || '').trim();
  if (!query) throw err('bad_request', '찾을 이름이 비어 있어요.', { status: 400 });
  return remember('vw-sp|' + query, 6 * 3600 * 1000, async () => {
    const j = await call('/req/search', { service: 'search', request: 'search', version: '2.0', crs: 'EPSG:4326', size: 5, page: 1, query, type: 'place', format: 'json', errorformat: 'json' }, ctx, '장소 찾기');
    const items = (j.response && j.response.result && j.response.result.items) || [];      /* 못 찾으면 result 자체가 없다 */
    const list = items.slice(0, 5).map((it) => ({ '이름': it.title || '', '분류': it.category || '', '주소': (it.address && (it.address.parcel || it.address.road)) || '', '위도': it.point ? +it.point.y : null, '경도': it.point ? +it.point.x : null }));
    return { '검색어': query, '결과수': list.length, '결과': list };
  });
}

module.exports = { analyzeAddress, geocodeAddress, searchPlace, resolveParcel, geocode, landUse, classify, parseJibun, errorOf, vwError, auth };
