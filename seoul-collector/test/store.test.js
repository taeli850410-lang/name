'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { replaceWindow, countSince, monthsBetween, shiftMonth } = require('../lib/store');
const { toCsv, parseCsv } = require('../lib/csv');

const columns = ['계약일', '건물명', '거래금액_만원'];
const sortKeys = ['계약일', '건물명'];

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'seoul-store-'));
}
function write(dir, month, rows) {
  fs.writeFileSync(path.join(dir, `${month}.csv`), toCsv(columns, rows));
}
function read(dir, month) {
  return parseCsv(fs.readFileSync(path.join(dir, `${month}.csv`), 'utf8'));
}

test('달 계산', () => {
  assert.deepEqual(monthsBetween('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.equal(shiftMonth('2026-12', -24), '2024-12');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
});

test('기준일 이후만 새 자료로 바꿔 끼우고, 이전 자료는 그대로 둔다', () => {
  const dir = tempDir();
  write(dir, '2026-09', [{ 계약일: '2026-09-30', 건물명: '옛날', 거래금액_만원: 1 }]);
  write(dir, '2026-10', [
    { 계약일: '2026-10-09', 건물명: '기준일전', 거래금액_만원: 2 },
    { 계약일: '2026-10-10', 건물명: '바뀔행', 거래금액_만원: 3 },
  ]);
  write(dir, '2026-11', [{ 계약일: '2026-11-05', 건물명: '지워질행', 거래금액_만원: 4 }]);

  const fresh = [
    { 계약일: '2026-12-01', 건물명: '나', 거래금액_만원: 7 },
    { 계약일: '2026-10-10', 건물명: '바뀔행', 거래금액_만원: 30 },
    { 계약일: '2026-12-01', 건물명: '가', 거래금액_만원: 6 },
    { 계약일: '2026-11-20', 건물명: '새행', 거래금액_만원: 5 },
  ];
  const { stats, removed } = replaceWindow({
    dir, columns, sortKeys, fresh, cutoff: '2026-10-10', today: '2026-12-09', keepMonths: 25,
  });

  assert.deepEqual(stats, [
    { month: '2026-10', before: 2, after: 2 },
    { month: '2026-11', before: 1, after: 1 },
    { month: '2026-12', before: 0, after: 2 },
  ]);
  assert.deepEqual(removed, []);
  assert.deepEqual(read(dir, '2026-09').map((r) => r.건물명), ['옛날']);
  assert.deepEqual(read(dir, '2026-10').map((r) => `${r.건물명}:${r.거래금액_만원}`), ['기준일전:2', '바뀔행:30']);
  assert.deepEqual(read(dir, '2026-11').map((r) => r.건물명), ['새행']);
  assert.deepEqual(read(dir, '2026-12').map((r) => r.건물명), ['가', '나']); // 정렬됨
  assert.equal(countSince(dir, '2026-10-10', '2026-12-09'), 4);
});

test('같은 자료를 두 번 넣어도 파일 내용이 같다 (git 에 쓸데없는 변경이 안 생김)', () => {
  const dir = tempDir();
  const fresh = [
    { 계약일: '2026-12-01', 건물명: '가', 거래금액_만원: 9 },
    { 계약일: '2026-12-01', 건물명: '가', 거래금액_만원: 8 },
  ];
  const args = { dir, columns, sortKeys, cutoff: '2026-12-01', today: '2026-12-09', keepMonths: 25 };
  replaceWindow({ ...args, fresh });
  const first = fs.readFileSync(path.join(dir, '2026-12.csv'), 'utf8');
  replaceWindow({ ...args, fresh: [...fresh].reverse() });
  assert.equal(fs.readFileSync(path.join(dir, '2026-12.csv'), 'utf8'), first);
});

test('보관 기간이 지난 달 파일은 지운다', () => {
  const dir = tempDir();
  write(dir, '2024-11', []);
  write(dir, '2024-12', []);
  fs.writeFileSync(path.join(dir, 'README.txt'), '그대로 둘 파일');
  const { removed } = replaceWindow({
    dir, columns, sortKeys, fresh: [], cutoff: '2026-12-01', today: '2026-12-09', keepMonths: 25,
  });
  assert.deepEqual(removed, ['2024-11']);
  assert.ok(fs.existsSync(path.join(dir, '2024-12.csv')));
  assert.ok(fs.existsSync(path.join(dir, 'README.txt')));
  assert.ok(!fs.existsSync(path.join(dir, '2026-12.csv'))); // 빈 달은 새로 만들지 않는다
});
