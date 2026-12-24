'use strict';
/* 상태 확인 — GET /api/health          어떤 키가 들어 있는지(있음/없음만) · 암호를 걸었는지
                GET /api/health?probe=1   공공 API 를 실제로 한 번씩 불러 보고 결과를 알려 준다(배포 뒤 확인용)
   키 값은 절대 내보내지 않는다. */
const { env, send, sendError, query, gate, locked, aiOpen, rateLimit, withKeys, isOwn } = require('../lib/http');
/* 어떤 판이 올라가 있는지 — 다른 Vercel 로 옮긴 뒤 같은 판인지 확인할 때 본다 */
let VERSION = ''; try { VERSION = String(require('../package.json').version || ''); } catch (e) { VERSION = ''; }

async function tryOne(label, fn) {
  const t0 = Date.now();
  try { const detail = await fn(); return { name: label, ok: true, ms: Date.now() - t0, detail }; }
  catch (e) { return { name: label, ok: false, ms: Date.now() - t0, code: (e && e.code) || 'error', detail: (e && e.code && e.message) || '확인하지 못했어요.' }; }
}

async function handler(req, res) {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: { code: 'bad_request', message: 'GET 만 됩니다.' } });
    const keys = { deals: !!env('DATA_GO_KR_SERVICE_KEY'), building: !!env('DATA_GO_KR_SERVICE_KEY'), land: !!env('VWORLD_API_KEY'), ai: !!env('ANTHROPIC_API_KEY') };
    const base = { ok: true, mode: 'server', version: VERSION, keys, locked: locked(), aiOpen: aiOpen() || isOwn('ANTHROPIC_API_KEY'), own: { data: isOwn('DATA_GO_KR_SERVICE_KEY'), vworld: isOwn('VWORLD_API_KEY'), ai: isOwn('ANTHROPIC_API_KEY') }, region: env('VERCEL_REGION') || null, vworldDomain: !!env('VWORLD_DOMAIN') };
    if (query(req).get('probe') !== '1') return send(res, 200, base, 'no-store');

    gate(req, 'data');
    rateLimit(req, 'probe', 6, 60 * 1000);
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const ctx = { host };
    const checks = [];
    const skip = (name, key) => ({ name, ok: false, code: 'no_key', detail: '환경변수 ' + key + ' 가 없어요.' });
    if (keys.deals) {
      /* 실거래는 종류마다 활용신청이 따로라, 하나씩 물어 어느 것이 빠졌는지 보여 준다 */
      const D = require('../lib/deals');
      for (const type of Object.keys(D.SVC)) for (const trade of ['매매', '전월세']) {
        if (!D.SVC[type][trade]) continue;
        checks.push(await tryOne('실거래 · ' + type + ' ' + trade, async () => { const r = await D.probe(type, trade, '11440'); return '마포구 ' + r.ym.slice(0, 4) + '.' + r.ym.slice(4) + ' 신고 ' + r.total + '건 (' + r.service + ')'; }));
      }
      checks.push(await tryOne('건축물대장', async () => { const r = await require('../lib/building').byCode({ sigunguCd: '11440', bjdongCd: '12300', platGbCd: '0', bun: '0460', ji: '0003' }, {}, ctx); return '표제부 ' + r.building.titleCount + '건 · 호 ' + r.unitCount + '개' + (r.units.some((u) => u.officialPrice) ? ' · 공시가격 있음' : ''); }));
    } else { checks.push(skip('실거래', 'DATA_GO_KR_SERVICE_KEY'), skip('건축물대장', 'DATA_GO_KR_SERVICE_KEY')); }
    if (keys.land) {
      checks.push(await tryOne('주소 · 용도지역 (브이월드)', async () => { const r = await require('../lib/vworld').analyzeAddress({ address: '서울특별시 마포구 망원동 460-3' }, ctx); if (r['성공'] === false) throw { code: 'addr_not_found', message: r['메시지'] || '주소를 찾지 못했어요.' }; return '용도지역 ' + ((r['용도지역'] || []).join(', ') || '없음'); }));
      checks.push(await tryOne('장소 찾기 (브이월드)', async () => { const r = await require('../lib/vworld').searchPlace({ query: '망원시장' }, ctx); return '결과 ' + r['결과수'] + '곳'; }));
    } else { checks.push(skip('주소 · 용도지역 (브이월드)', 'VWORLD_API_KEY'), skip('장소 찾기 (브이월드)', 'VWORLD_API_KEY')); }
    /* AI 는 요금이 드는 호출이라 여기서 불러 보지 않는다. 키가 있는지만 알린다. */
    checks.push(keys.ai ? { name: 'AI (Anthropic)', ok: true, detail: base.aiOpen ? '키 있음 · 실제 호출은 도구에서 확인' : '키 있음 · 접속 암호(ACCESS_CODE)를 정해야 켜져요' } : skip('AI (Anthropic)', 'ANTHROPIC_API_KEY'));
    send(res, 200, Object.assign(base, { allOk: checks.every((c) => c.ok), checks }), 'no-store');
  } catch (e) { sendError(res, e); }
};
module.exports = (req, res) => withKeys(req, () => handler(req, res));
