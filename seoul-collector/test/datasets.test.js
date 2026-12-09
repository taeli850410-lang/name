'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { DATASETS, sourceFields } = require('../lib/datasets');
const samples = require('./fixtures/api-samples');

for (const [name, ds] of Object.entries(DATASETS)) {
  test(`${name}: 실제 응답 행을 변환하면 모든 열이 채워진 모양이 된다`, () => {
    const rows = samples[ds.service];
    assert.ok(rows && rows.length, `${ds.service} 예시가 없습니다`);
    for (const r of rows) {
      const out = ds.map(r);
      assert.deepEqual(Object.keys(out).sort(), [...ds.columns].sort());
      for (const v of Object.values(out)) assert.notEqual(v, undefined);
    }
    const missing = sourceFields(ds).filter((f) => !(f in rows[0]));
    assert.deepEqual(missing, []);
  });
}

test('실거래 변환', () => {
  const [a, b] = samples.tbLnOpendataRtmsV.map(DATASETS.trades.map);
  assert.equal(a.계약일, '2026-12-07');
  assert.equal(a.법정동코드, '1156011700');
  assert.equal(a.본번, '121');
  assert.equal(a.부번, '261');
  assert.equal(a.거래금액_만원, 30000);
  assert.equal(a.건물용도, '오피스텔');
  assert.equal(a.해제일, '');
  assert.equal(b.층, -1); // 지하
  assert.equal(b.중개사소재지, '서울 강북구');
});

test('전월세 변환', () => {
  const [r] = samples.tbLnOpendataRentV.map(DATASETS.rents.map);
  assert.equal(r.법정동, '청파동1가');
  assert.equal(r.본번, '1');
  assert.equal(r.부번, '157');
  assert.equal(r.보증금_만원, 40000);
  assert.equal(r.월세_만원, 0);
  assert.equal(r.종전보증금_만원, '');
});

test('아파트 단지 변환', () => {
  const [r] = samples.OpenAptInfo.map(DATASETS.apts.map);
  assert.equal(r.자치구코드, '11590');
  assert.equal(r.사용승인일, '2003-12-26');
  assert.equal(r.세대수, 206);
  assert.equal(r.경도, 126.9596386);
  assert.equal(r.위도, 37.5006676);
  assert.equal(r.전용135초과, '');
});
