'use strict';
/* AI 글 · 분석 — POST /api/ai   { prompt, images?: [{ media_type, data(base64) }] }
   응답은 한 줄에 JSON 하나씩 흘려보낸다:  {"t":"글 조각"} … {"done":true,"stop":"end_turn"}  |  {"error":{code,message}}
   키: ANTHROPIC_API_KEY (Vercel 환경변수) 또는 쓰는 사람이 「자료 연결」에 넣은 자기 키(x-key-ai). 페이지에는 글만 보내고 키 · 생각 과정은 보내지 않는다.
   아무나 불러서 요금이 나오지 않게, 접속 암호(ACCESS_CODE)가 없으면 꺼 둔다(lib/http.js gate). */
const Anthropic = require('@anthropic-ai/sdk');
const { env, err, sendError, readJson, gate, rateLimit, withKeys, isOwn } = require('../lib/http');

const MODEL = 'claude-opus-5-5';
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_PROMPT = 200000, MAX_IMAGES = 8;
const SYSTEM = '당신은 한국 부동산 중개 실무 도구 안에서 일하는 도우미입니다. 사용자가 준 자료와 숫자만 근거로 한국어로 답하고, 자료에 없는 값은 지어내지 말고 「확인 필요」라고 적습니다. 법 · 세금은 단정하지 말고 확인할 곳을 함께 적습니다.';

function buildContent(body) {
  const prompt = typeof body.prompt === 'string' ? body.prompt : '';
  if (!prompt.trim()) throw err('bad_request', '보낼 글이 비어 있어요.', { status: 400 });
  if (prompt.length > MAX_PROMPT) throw err('too_large', '글이 너무 길어요. 줄여서 다시 보내 주세요.', { status: 413 });
  const images = Array.isArray(body.images) ? body.images : [];
  if (images.length > MAX_IMAGES) throw err('too_large', '사진은 한 번에 ' + MAX_IMAGES + '장까지 보낼 수 있어요.', { status: 413 });
  const content = images.map((im) => {
    const type = String((im && im.media_type) || ''), data = String((im && im.data) || '');
    if (!IMAGE_TYPES.includes(type) || !/^[A-Za-z0-9+/]+=*$/.test(data)) throw err('bad_request', '읽을 수 없는 사진이 있어요. JPG · PNG 로 다시 올려 주세요.', { status: 400 });
    return { type: 'image', source: { type: 'base64', media_type: type, data } };
  });
  content.push({ type: 'text', text: prompt });
  return content;
}

/* SDK 오류를 페이지가 읽는 모양으로 */
function mapError(e) {
  if (e && e.code && e.status && !(e instanceof Anthropic.APIError)) return e;
  if (e instanceof Anthropic.AuthenticationError) return err('ai_key_invalid', isOwn('ANTHROPIC_API_KEY') ? '넣어 둔 Claude 키가 맞지 않아요. 「자료 연결」에서 키를 다시 확인해 주세요.' : '이 사이트의 AI 키가 맞지 않아요. 사이트 주인이 키를 확인해야 해요.', { status: 502 });
  if (e instanceof Anthropic.PermissionDeniedError) return err('ai_denied', '이 AI 키로는 이 모델을 쓸 수 없어요. Claude Console 에서 권한을 확인해 주세요.', { status: 502 });
  if (e instanceof Anthropic.NotFoundError) return err('ai_model', '이 AI 키로는 정해 둔 모델을 찾지 못했어요. 사이트 주인이 모델 설정을 확인해야 해요.', { status: 502 });
  if (e instanceof Anthropic.RateLimitError) return err('rate_limited', 'AI 사용이 잠시 몰렸어요. 조금 뒤 다시 눌러 주세요.', { status: 429, retryable: true });
  if (e instanceof Anthropic.BadRequestError) return err('ai_bad_request', 'AI가 이 요청을 받지 못했어요. 글이나 사진을 줄여 다시 해 주세요.', { status: 400 });
  if (e instanceof Anthropic.APIConnectionError) return err('server_unavailable', 'AI 서버에 연결하지 못했어요. 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: true });
  if (e instanceof Anthropic.APIError) return err('ai_error', 'AI가 답하지 못했어요(' + (e.status || '오류') + '). 조금 뒤 다시 눌러 주세요.', { status: 502, retryable: (e.status || 0) >= 500 });
  return e;
}

async function handler(req, res) {
  let started = false;
  const line = (o) => res.write(JSON.stringify(o) + '\n');
  try {
    if (req.method !== 'POST') throw err('bad_request', 'POST 만 됩니다.', { status: 405 });
    gate(req, 'ai');
    rateLimit(req, 'ai', 20, 10 * 60 * 1000);
    const apiKey = env('ANTHROPIC_API_KEY');
    if (!apiKey) throw err('no_key', '이 사이트에는 AI가 아직 연결돼 있지 않아요.', { status: 503 });
    const content = buildContent(await readJson(req));
    const effort = EFFORTS.includes(env('ANTHROPIC_EFFORT')) ? env('ANTHROPIC_EFFORT') : 'medium';

    const client = new Anthropic({ apiKey });
    const stream = client.beta.messages.stream({
      model: env('ANTHROPIC_MODEL') || MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort },
      /* 모델이 정책상 거절하면 서버가 정한 대체 모델로 한 번 더 시도한다 */
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      messages: [{ role: 'user', content }],
    });
    /* 보는 사람이 창을 닫으면 AI 호출도 멈춘다 (req 의 close 는 요청을 다 읽었을 때도 오므로 res 로 본다) */
    res.on('close', () => { if (!res.writableEnded) stream.abort(); });

    stream.on('text', (delta) => {
      if (!started) {
        started = true;
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Accel-Buffering', 'no');
      }
      line({ t: delta });
    });
    const message = await stream.finalMessage();
    if (message.stop_reason === 'refusal') throw err('ai_refused', 'AI가 이 요청에는 답하지 않았어요. 내용을 바꿔 다시 해 주세요.', { status: 422 });
    if (!started) { res.statusCode = 200; res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); started = true; }
    line({ done: true, stop: message.stop_reason || 'end_turn' });
    res.end();
  } catch (e0) {
    const e = mapError(e0);
    if (started) {
      /* 이미 글을 보내는 중이면 상태 코드를 바꿀 수 없으므로 마지막 줄에 오류를 적는다 */
      const known = e && e.code && typeof e.message === 'string';
      if (!known) console.error('[api/ai] unexpected', e && e.stack ? e.stack : e);
      try { line({ error: { code: known ? e.code : 'server_error', message: known ? e.message : 'AI가 답하다가 멈췄어요. 다시 눌러 주세요.' } }); } catch (x) { /* 연결이 끊긴 뒤 */ }
      return res.end();
    }
    sendError(res, e);
  }
};
module.exports = (req, res) => withKeys(req, () => handler(req, res));
module.exports.buildContent = buildContent;
module.exports.mapError = mapError;
