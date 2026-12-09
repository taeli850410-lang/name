'use strict';
// 공용 HTTP 요청 — 재시도·시간제한·예의 있는 간격.
//
// 정부 사이트에 자동으로 요청하는 코드라서 세 가지를 지킨다.
//  1) 한 번에 한 요청만 보낸다 (병렬로 몰아치지 않는다).
//  2) 실패하면 5초 → 15초 → 45초로 점점 늦춰 다시 시도한다.
//  3) 요청 사이에는 호출하는 쪽에서 sleep 으로 간격을 둔다.
//
// 오류 메시지에는 주소 대신 label 만 쓴다. 서울 오픈API 는 인증키가
// 주소 안에 들어가므로 주소를 그대로 찍으면 키가 로그에 남는다.

const UA = 'Mozilla/5.0 (compatible; seoul-data-collector/1.0)';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function request(url, options = {}) {
  const {
    form,
    headers = {},
    timeoutMs = 30000,
    retries = 3,
    label = '요청',
  } = options;

  let lastErr;
  for (let attempt = 1; attempt <= retries; attempt++) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: form ? 'POST' : 'GET',
        headers: {
          'User-Agent': UA,
          Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
          ...(form ? { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' } : {}),
          ...headers,
        },
        body: form ? new URLSearchParams(form).toString() : undefined,
        signal: ctrl.signal,
        redirect: 'follow',
      });
      const text = await res.text();
      if (res.status === 429 || res.status >= 500) {
        throw new Error(`HTTP ${res.status}`);
      }
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.fatal = true; // 4xx 는 다시 해도 같다
        throw err;
      }
      return text;
    } catch (err) {
      lastErr = err;
      if (err.fatal || attempt === retries) break;
      const wait = 5000 * 3 ** (attempt - 1);
      console.warn(`  … ${label} 실패 (${describe(err)}), ${wait / 1000}초 뒤 다시 시도 (${attempt}/${retries})`);
      await sleep(wait);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(`${label}: ${describe(lastErr)}`);
}

// fetch 의 "fetch failed" 는 원인이 cause 안에 숨어 있다 (DNS·인증서·연결 거부).
function describe(err) {
  if (!err) return '알 수 없는 오류';
  if (err.name === 'AbortError') return '시간 초과';
  const cause = err.cause && (err.cause.code || err.cause.message);
  return cause ? `${err.message} / ${cause}` : err.message;
}

module.exports = { request, sleep, UA };
