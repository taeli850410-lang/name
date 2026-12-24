'use strict';
/* 자료 조회 — GET /api/tool?server=…&tool=…&input=<JSON>   (POST { server, tool, input } 도 됨)
   claude.ai 에서 커넥터(ho_finder · vworld)가 하던 일을 공공 API 로 대신한다. 응답 모양은 커넥터와 같게 맞춘다.
     ho_finder  get_recent_deals_by_code · get_recent_deals · analyze_building   ← 국토교통부 실거래가 · 건축물대장 (DATA_GO_KR_SERVICE_KEY)
     vworld     analyze_address · search_place · geocode_address                 ← 브이월드 (VWORLD_API_KEY)
   키는 서버 환경변수 또는 쓰는 사람이 「자료 연결」에 넣은 자기 키(x-key-data · x-key-vworld). 브이월드 키가 없으면 지번 → 필지는 lib/parcel.js 의 코드표로 찾는다.
   성공  { payload }      실패  { error: { code, message, retryable? } }  */
const { err, send, sendError, readJson, query, gate, locked, rateLimit, withKeys, ownId } = require('../lib/http');

const HOUR = 3600;
const cdn = (sec) => 'public, max-age=0, s-maxage=' + sec + ', stale-while-revalidate=' + sec * 4;
const TOOLS = {
  'ho_finder/get_recent_deals_by_code': { run: (i, c) => require('../lib/deals').byCode(i, c), cache: 3 * HOUR },
  'ho_finder/get_recent_deals': { run: (i, c) => require('../lib/deals').byAddress(i, c), cache: 3 * HOUR },
  'ho_finder/analyze_building': { run: (i, c) => require('../lib/building').analyze(i, c), cache: 24 * HOUR },
  'vworld/analyze_address': { run: (i, c) => require('../lib/vworld').analyzeAddress(i, c), cache: 24 * HOUR },
  'vworld/geocode_address': { run: (i, c) => require('../lib/vworld').geocodeAddress(i, c), cache: 24 * HOUR },
  'vworld/search_place': { run: (i, c) => require('../lib/vworld').searchPlace(i, c), cache: 24 * HOUR },
};
const serverName = (s) => { const n = String(s || '').toLowerCase().replace(/[\s-]+/g, '_'); return n === 'ho_finder' || n === 'vworld' ? n : ''; };

async function handler(req, res) {
  try {
    let server, tool, input;
    if (req.method === 'GET') {
      const q = query(req); server = q.get('server'); tool = q.get('tool');
      try { input = JSON.parse(q.get('input') || '{}'); } catch (e) { throw err('bad_request', '조회 조건을 읽지 못했어요.', { status: 400 }); }
    } else if (req.method === 'POST') {
      const b = await readJson(req, 64 * 1024); server = b.server; tool = b.tool; input = b.input || {};
    } else throw err('bad_request', 'GET · POST 만 됩니다.', { status: 405 });
    gate(req, 'data');
    rateLimit(req, 'tool', 120, 60 * 1000);
    const t = TOOLS[serverName(server) + '/' + String(tool || '')];
    if (!t) throw err('tool_error', '이 자료는 서버 함수로 아직 제공하지 않아요.', { status: 404 });
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw err('bad_request', '조회 조건을 읽지 못했어요.', { status: 400 });
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
    const payload = await t.run(input, { host });
    const text = JSON.stringify({ payload });
    /* 커넥터처럼, 한 번에 보내기에 너무 크면 기간을 줄여 다시 묻게 한다 (Vercel 응답 한도 4.5MB) */
    if (Buffer.byteLength(text) > 3.6 * 1024 * 1024) throw err('response_too_large', '한 번에 받을 자료가 너무 많아요.', { status: 413 });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    /* 암호를 건 사이트 · 자기 키로 온 요청은 CDN 에 저장하지 않는다(저장본은 암호 · 키 없이 나간다) */
    res.setHeader('Cache-Control', req.method === 'GET' && !locked() && !ownId() ? cdn(t.cache) : 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.end(text);
  } catch (e) { sendError(res, e); }
};
module.exports = (req, res) => withKeys(req, () => handler(req, res));
module.exports.TOOLS = TOOLS;
