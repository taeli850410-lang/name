'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  GU_CODES, todayKst, addDays, toIsoDate, stripZeros, parseJibun, toNumber, compareBy, parseArgs,
} = require('../lib/util');
const { toCsv, parseCsv } = require('../lib/csv');

test('자치구 코드 25개', () => {
  assert.equal(Object.keys(GU_CODES).length, 25);
  assert.equal(new Set(Object.values(GU_CODES)).size, 25);
  assert.equal(GU_CODES.동작구, '11590');
});

test('대표지번 나누기', () => {
  const cases = [
    ['반포동 30-1', { 법정동: '반포동', 산: '', 본번: '30', 부번: '1' }],
    ['중계동 산104-3', { 법정동: '중계동', 산: 'Y', 본번: '104', 부번: '3' }],
    ['신림동 1515 일대', { 법정동: '신림동', 산: '', 본번: '1515', 부번: '0' }],
    ['성수동1가 656-1', { 법정동: '성수동1가', 산: '', 본번: '656', 부번: '1' }],
    ['을지로3가 5-1', { 법정동: '을지로3가', 산: '', 본번: '5', 부번: '1' }],
    ['동선동1가 0012', { 법정동: '동선동1가', 산: '', 본번: '12', 부번: '0' }],
    ['창동 1', { 법정동: '창동', 산: '', 본번: '1', 부번: '0' }],
    ['노량진동 2 - 7', { 법정동: '노량진동', 산: '', 본번: '2', 부번: '7' }],
    ['흑석동', { 법정동: '흑석동', 산: '', 본번: '', 부번: '' }],
    ['', { 법정동: '', 산: '', 본번: '', 부번: '' }],
  ];
  for (const [input, expected] of cases) assert.deepEqual(parseJibun(input), expected, input);
});

test('날짜', () => {
  assert.equal(toIsoDate('20261207'), '2026-12-07');
  assert.equal(toIsoDate('2003-12-26 00:00:00.0'), '2003-12-26');
  assert.equal(toIsoDate(''), '');
  assert.equal(toIsoDate(undefined), '');
  assert.equal(addDays('2026-12-09', -60), '2026-10-10');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
  // GitHub 서버(UTC) 저녁 8시 = 한국 다음날 새벽 5시
  assert.equal(todayKst(Date.parse('2026-12-08T20:00:00Z')), '2026-12-09');
  assert.equal(todayKst(Date.parse('2026-12-08T14:59:59Z')), '2026-12-08');
});

test('숫자 다듬기', () => {
  assert.equal(stripZeros('0121'), '121');
  assert.equal(stripZeros('0000'), '0');
  assert.equal(stripZeros(''), '');
  assert.equal(stripZeros('1-2'), '1-2');
  assert.equal(toNumber('1,908건'), 1908);
  assert.equal(toNumber('94.89%'), 94.89);
  assert.equal(toNumber('-'), '');
  assert.equal(toNumber(''), '');
  assert.equal(toNumber('abc'), '');
});

test('정렬: 숫자는 숫자로, 글자는 가나다로', () => {
  const rows = [{ a: '10', b: '나' }, { a: '9', b: '다' }, { a: '10', b: '가' }];
  assert.deepEqual(rows.sort(compareBy(['a', 'b'])).map((r) => `${r.a}${r.b}`), ['9다', '10가', '10나']);
});

test('명령줄 옵션', () => {
  assert.deepEqual(parseArgs(['--dataset', 'trades', '--dry-run', '--days', '30']), {
    dataset: 'trades', 'dry-run': true, days: '30',
  });
});

test('CSV: 엑셀용 BOM, 쉼표·따옴표·줄바꿈이 든 칸', () => {
  const columns = ['이름', '메모', '값'];
  const rows = [
    { 이름: '개포, 주공', 메모: '"따옴표"', 값: 1 },
    { 이름: '두 줄', 메모: '첫째\n둘째', 값: '' },
  ];
  const text = toCsv(columns, rows);
  assert.ok(text.startsWith('﻿'));
  assert.deepEqual(parseCsv(text), [
    { 이름: '개포, 주공', 메모: '"따옴표"', 값: '1' },
    { 이름: '두 줄', 메모: '첫째\n둘째', 값: '' },
  ]);
  assert.deepEqual(parseCsv(toCsv(columns, [])), []);
});
