'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseApiResponse, scanRecent, fetchAll, PAGE_SIZE } = require('../lib/seoul-api');

test('응답 읽기: 정상·자료없음·오류', () => {
  const ok = JSON.stringify({
    tbLnOpendataRtmsV: { list_total_count: 347862, RESULT: { CODE: 'INFO-000', MESSAGE: '정상 처리되었습니다' }, row: [{ a: 1 }] },
  });
  assert.deepEqual(parseApiResponse('tbLnOpendataRtmsV', ok), { total: 347862, rows: [{ a: 1 }] });

  const none = JSON.stringify({ RESULT: { CODE: 'INFO-200', MESSAGE: '해당하는 데이터가 없습니다.' } });
  assert.deepEqual(parseApiResponse('tbLnOpendataRtmsV', none), { total: 0, rows: [] });

  const bad = JSON.stringify({ RESULT: { CODE: 'ERROR-500', MESSAGE: '서버 오류입니다.' } });
  assert.throws(() => parseApiResponse('tbLnOpendataRtmsV', bad), /ERROR-500/);
  assert.throws(() => parseApiResponse('tbLnOpendataRtmsV', '<html>점검</html>'), /JSON 이 아닙니다/);
});

// 가짜 데이터셋: n 건, i 번째 행의 계약일을 dayOf(i) 로
function fakeDataset(n, dayOf) {
  const rows = Array.from({ length: n }, (_, i) => ({ CTRT_DAY: dayOf(i), N: i, BLDG_USG: i % 2 ? '아파트' : '오피스텔' }));
  const calls = [];
  const fetchPage = async (service, key, start, end) => {
    calls.push([start, end]);
    return { total: n, rows: rows.slice(start - 1, end) };
  };
  return { rows, calls, fetchPage };
}
// i 가 커질수록 하루씩 옛날 (하루 100건)
const newestFirst = (i) => {
  const d = new Date(Date.UTC(2026, 11, 9));
  d.setUTCDate(d.getUTCDate() - Math.floor(i / 100));
  return d.toISOString().slice(0, 10).replace(/-/g, '');
};

test('최신순이면 기준일보다 오래된 페이지가 두 번 나오면 멈춘다', async () => {
  const ds = fakeDataset(20000, newestFirst);
  const res = await scanRecent('svc', 'key', { dateField: 'CTRT_DAY', cutoff: '20261110', delay: 0, fetchPage: ds.fetchPage });
  const expected = ds.rows.filter((r) => r.CTRT_DAY >= '20261110');
  assert.equal(res.rows.length, expected.length); // 30일 × 100건 = 3,000건
  assert.equal(res.rows.length, 3000);
  assert.equal(res.stoppedEarly, true);
  assert.equal(res.complete, true);
  assert.equal(res.pagesRead, 5); // 3페이지 + 오래된 페이지 2개
  assert.equal(ds.calls.length, 5);
});

test('오래된 순이면 멈추지 않고 끝까지 읽는다', async () => {
  const n = 4500;
  const ds = fakeDataset(n, (i) => newestFirst(n - 1 - i));
  const res = await scanRecent('svc', 'key', { dateField: 'CTRT_DAY', cutoff: '20261205', delay: 0, fetchPage: ds.fetchPage });
  assert.equal(res.stoppedEarly, false);
  assert.equal(res.complete, true);
  assert.equal(res.pagesRead, Math.ceil(n / PAGE_SIZE));
  assert.equal(res.rows.length, 500);
});

test('최대 페이지까지 읽어도 다 못 읽으면 complete=false', async () => {
  const ds = fakeDataset(9000, () => '20261201');
  const res = await scanRecent('svc', 'key', { dateField: 'CTRT_DAY', cutoff: '20261101', delay: 0, maxPages: 3, fetchPage: ds.fetchPage });
  assert.equal(res.complete, false);
  assert.equal(res.pagesRead, 3);
});

test('건물용도 거르기', async () => {
  const ds = fakeDataset(20000, newestFirst);
  const res = await scanRecent('svc', 'key', {
    dateField: 'CTRT_DAY', cutoff: '20261110', delay: 0, fetchPage: ds.fetchPage, accept: (r) => r.BLDG_USG === '아파트',
  });
  assert.equal(res.rows.length, 1500);
});

test('전체 받기', async () => {
  const ds = fakeDataset(2900, () => '20261201');
  const res = await fetchAll('svc', 'key', { delay: 0, fetchPage: ds.fetchPage });
  assert.equal(res.rows.length, 2900);
  assert.deepEqual(ds.calls, [[1, 1000], [1001, 2000], [2001, 3000]]);
  await assert.rejects(fetchAll('svc', 'key', { delay: 0, maxPages: 2, fetchPage: fakeDataset(2900, () => '').fetchPage }), /2900건 중 2000건/);
});
