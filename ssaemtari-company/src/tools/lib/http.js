'use strict';
/* 서버 함수 공통: 환경변수 읽기 · 응답 · 본문 읽기 · 접속 암호 · 오류 모양
   오류는 페이지의 errText 가 읽는 모양({code, message, retryable})으로 통일한다.
   키 값은 어떤 응답 · 오류 문구에도 넣지 않는다. */
const crypto = require('crypto');
const { AsyncLocalStorage } = require('async_hooks');

/* ---------- 쓰는 사람의 키 ----------
   서버에 키가 없어도, 쓰는 사람이 화면(자료 연결)에 넣은 자기 키로 조회할 수 있다. 키는 그 사람의 브라우저에만 있고,
   요청 머리글(x-key-…)로 와서 그 요청 하나를 처리하는 동안만 쓴다. 저장 · 기록 · 응답에 넣지 않는다. */
const OWN_HEADERS = { 'x-key-data': 'DATA_GO_KR_SERVICE_KEY', 'x-key-vworld': 'VWORLD_API_KEY', 'x-key-ai': 'ANTHROPIC_API_KEY' };
const own = new AsyncLocalStorage();
function readOwn(req) {
  const o = {}; let n = 0;
  const get = (h) => { let v = String((req.headers && req.headers[h]) || '').trim(); try { v = decodeURIComponent(v); } catch (e) { /* 그대로 */ } return v.trim(); };
  for (const h in OWN_HEADERS) { const v = get(h); if (v.length >= 8 && v.length <= 400 && /^[\x21-\x7e]+$/.test(v)) { o[OWN_HEADERS[h]] = v; n++; } }
  if (!n) return null;
  /* 브이월드 키는 등록 주소와 짝이다. 내 키를 쓸 때 서버의 VWORLD_DOMAIN(다른 키의 주소)을 섞지 않는다 */
  if (o.VWORLD_API_KEY) { const d = get('x-key-vworld-domain'); o.VWORLD_DOMAIN = /^[\w.:/-]{4,200}$/.test(d) ? d : ''; }
  o._id = crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);
  return o;
}
function withKeys(req, fn) { const o = readOwn(req); return o ? own.run(o, fn) : fn(); }
const isOwn = (name) => { const o = own.getStore(); return !!(o && o[name]); };
const ownId = () => { const o = own.getStore(); return o ? o._id : ''; };

/* 대시보드에서 이름 앞뒤에 빈칸이 붙거나 소문자로 넣는 일이 있어 이름을 느슨하게 맞춘다. 값의 앞뒤 빈칸도 뗀다. */
function env(name) {
  const o = own.getStore();
  if (o && name in o) return o[name];
  const find = (want) => Object.keys(process.env).find((n) => n.trim().toUpperCase().replace(/[\s-]+/g, '_') === want);
  /* 홈페이지 Vercel 프로젝트에는 브이월드 키가 VWORLD_KEY 로 들어가 있다(2026-12-24) — 같은 키로 받는다 */
  const k = find(name) || (ENV_ALIAS[name] || []).map(find).find(Boolean);
  return k ? String(process.env[k]).trim() : '';
}
const ENV_ALIAS = { VWORLD_API_KEY: ['VWORLD_KEY'] };

class ApiError extends Error {
  constructor(code, message, opts) {
    super(message || code);
    this.code = code;
    this.status = (opts && opts.status) || 502;
    this.retryable = !!(opts && opts.retryable);
    if (opts && opts.retryAfterMs) this.retryAfterMs = opts.retryAfterMs;
  }
}
const err = (code, message, opts) => new ApiError(code, message, opts);

function send(res, status, body, cache) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cache || 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(body));
}
function sendError(res, e) {
  const known = e instanceof ApiError;
  const body = { error: { code: known ? e.code : 'server_error', message: known ? e.message : '서버에서 처리하지 못했어요.' } };
  if (known && e.retryable) body.error.retryable = true;
  if (known && e.retryAfterMs) body.error.retryAfterMs = e.retryAfterMs;
  if (!known) console.error('[api] unexpected', e && e.stack ? e.stack : e);
  send(res, known ? e.status : 500, body);
}

/* Vercel 은 JSON 본문을 req.body 로 미리 읽어 준다. 그 밖(시험용 서버)에서는 직접 읽는다. */
async function readJson(req, limitBytes) {
  const limit = limitBytes || 4.5 * 1024 * 1024;
  let pre;
  try { pre = req.body; } catch (e) { throw err('bad_request', '보낸 내용을 읽지 못했어요.', { status: 400 }); }
  if (pre !== undefined && pre !== null) {
    if (Buffer.isBuffer(pre)) pre = pre.toString('utf8');
    if (typeof pre === 'string') { try { return pre ? JSON.parse(pre) : {}; } catch (e) { throw err('bad_request', '보낸 내용을 읽지 못했어요.', { status: 400 }); } }
    return pre;
  }
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > limit) throw err('too_large', '보낸 내용이 너무 커요.', { status: 413 }); chunks.push(c); }
  const text = Buffer.concat(chunks).toString('utf8');
  if (!text) return {};
  try { return JSON.parse(text); } catch (e) { throw err('bad_request', '보낸 내용을 읽지 못했어요.', { status: 400 }); }
}

const query = (req) => new URL(req.url, 'http://local').searchParams;

function sameText(a, b) {
  const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(x, y);
}
const locked = () => !!env('ACCESS_CODE');
const aiOpen = () => locked() || /^(1|true|yes|on)$/i.test(env('AI_ALLOW_PUBLIC'));

/* 다른 사이트가 이 주소를 끌어다 쓰는 것을 막는다(브라우저 기준). 스크립트로 흉내 낼 수 있으므로 암호를 대신하지는 못한다. */
function checkOrigin(req) {
  const site = String(req.headers['sec-fetch-site'] || '');
  if (site === 'cross-site') throw err('forbidden', '이 주소에서는 쓸 수 없어요.', { status: 403 });
  const origin = String(req.headers.origin || ''), host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  if (origin && host) {
    let oh = '';
    try { oh = new URL(origin).host; } catch (e) { oh = ''; }
    if (oh !== host) throw err('forbidden', '이 주소에서는 쓸 수 없어요.', { status: 403 });
  }
}
/* 접속 암호(ACCESS_CODE)를 정해 두면 모든 서버 함수가 암호를 요구한다.
   AI 는 암호가 없으면 꺼 둔다(아무나 써서 요금이 나오는 것을 막는다). AI_ALLOW_PUBLIC=1 이면 암호 없이도 연다. */
function gate(req, what) {
  checkOrigin(req);
  const code = env('ACCESS_CODE');
  if (code) {
    const got = String(req.headers['x-access-code'] || '');
    if (!got) throw err('code_required', '접속 암호가 필요해요.', { status: 401 });
    let dec = got;
    try { dec = decodeURIComponent(got); } catch (e) { dec = got; }
    if (!sameText(dec, code)) throw err('code_wrong', '접속 암호가 맞지 않아요.', { status: 401 });
    return;
  }
  if (what === 'ai' && !aiOpen() && !isOwn('ANTHROPIC_API_KEY')) throw err('ai_locked', '이 사이트의 AI는 아직 꺼져 있어요.', { status: 403 });
}

/* 같은 주소(IP)에서 너무 자주 부르는 것을 막는다. 서버가 여러 대로 늘면 대마다 따로 세므로 대략적인 막음이다. */
const hits = new Map();
function rateLimit(req, key, max, windowMs) {
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim() || 'unknown';
  const k = key + '|' + ip, now = Date.now();
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  if (arr.length >= max) throw err('rate_limited', '요청이 잠시 몰렸어요. 조금 뒤 다시 눌러 주세요.', { status: 429, retryable: true, retryAfterMs: 5000 });
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) for (const [kk, v] of hits) { if (!v.length || now - v[v.length - 1] > windowMs) hits.delete(kk); }
}

/* 바깥 서버 부르기: 시간 제한 + 짧은 재시도. 오류 문구에 주소(키가 들어 있다)를 넣지 않는다. */
async function fetchText(url, opts) {
  const o = opts || {}, tries = o.tries || 2, timeoutMs = o.timeoutMs || 12000;
  let last;
  for (let i = 0; i < tries; i++) {
    const ac = new AbortController(); const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetch(url, { headers: Object.assign({ Accept: '*/*', 'User-Agent': 'realty-tools/1.0' }, o.headers || {}), signal: ac.signal, redirect: 'follow' });
      const text = await r.text();
      clearTimeout(timer);
      if (r.status >= 500 && i < tries - 1) { last = err('server_unavailable', (o.label || '자료 서버') + '가 잠시 응답하지 않아요(' + r.status + ').', { status: 502, retryable: true }); await new Promise((z) => setTimeout(z, 400 + 300 * i)); continue; }
      return { status: r.status, text, type: String(r.headers.get('content-type') || '') };
    } catch (e) {
      clearTimeout(timer);
      last = err('server_unavailable', (o.label || '자료 서버') + (e && e.name === 'AbortError' ? '가 제때 답하지 않았어요.' : '에 연결하지 못했어요.'), { status: 502, retryable: true });
      if (i < tries - 1) await new Promise((z) => setTimeout(z, 400 + 300 * i));
    }
  }
  throw last;
}

/* 한 서버 인스턴스 안에서만 잠깐 기억한다(같은 달 자료를 여러 번 묻지 않게). */
const memo = new Map();
function remember(key, ttlMs, fn) {
  if (ownId()) key = ownId() + '|' + key;        /* 틀린 키로 난 오류 · 진행 중인 요청이 다른 사람에게 섞이지 않게 */
  const now = Date.now(), hit = memo.get(key);
  if (hit && hit.until > now) return hit.value;
  const value = Promise.resolve().then(fn);
  memo.set(key, { until: now + ttlMs, value });
  value.catch(() => memo.delete(key));
  if (memo.size > 600) for (const [k, v] of memo) { if (v.until <= now) memo.delete(k); }
  return value;
}
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

/* 시험용: 기억해 둔 응답과 호출 횟수를 비운다 */
function reset() { memo.clear(); hits.clear(); }

module.exports = { withKeys, isOwn, ownId, env, ApiError, err, send, sendError, readJson, query, gate, locked, aiOpen, checkOrigin, rateLimit, fetchText, remember, pool, reset };
