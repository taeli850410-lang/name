'use strict';
// 월별 CSV 저장소 — 계약월마다 파일 하나 (예: trades/2026-11.csv).
//
// 매일 "기준일 이후" 자료를 새로 받아 오면:
//   - 기준일이 들어 있는 달: 기준일 이전 행은 그대로 두고, 이후 행만 새 자료로 바꾼다.
//   - 그 다음 달부터 이번 달까지: 새 자료로 통째로 바꾼다.
//   - 기준일 이전 달: 건드리지 않는다.
// 거래마다 고유번호가 없어서 "합치기" 대신 "구간 바꿔 끼우기"를 쓴다.
// 줄 단위로 정렬해 두므로 git 기록에는 실제로 바뀐 줄만 남는다.

const fs = require('fs');
const path = require('path');
const { toCsv, parseCsv } = require('./csv');
const { compareBy } = require('./util');

const MONTH_FILE = /^(\d{4}-\d{2})\.csv$/;

function monthOf(isoDate) {
  return isoDate.slice(0, 7);
}

function monthsBetween(fromMonth, toMonth) {
  const out = [];
  let [y, m] = fromMonth.split('-').map(Number);
  const [ty, tm] = toMonth.split('-').map(Number);
  while (y < ty || (y === ty && m <= tm)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    m++;
    if (m > 12) {
      m = 1;
      y++;
    }
  }
  return out;
}

function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function readMonth(dir, month) {
  const file = path.join(dir, `${month}.csv`);
  return fs.existsSync(file) ? parseCsv(fs.readFileSync(file, 'utf8')) : [];
}

// 지금 저장돼 있는 행 중 기준일 이후 행 수 (새로 받은 양이 비정상적으로 적은지 볼 때 쓴다)
function countSince(dir, cutoff, today) {
  let n = 0;
  for (const month of monthsBetween(monthOf(cutoff), monthOf(today))) {
    n += readMonth(dir, month).filter((r) => r.계약일 >= cutoff).length;
  }
  return n;
}

function replaceWindow({ dir, columns, sortKeys, fresh, cutoff, today, keepMonths }) {
  fs.mkdirSync(dir, { recursive: true });
  // 정렬 열이 모두 같은 행끼리도 순서가 매번 같도록 나머지 열까지 비교한다 (git 변경 줄을 줄이려고).
  const sort = compareBy([...sortKeys, ...columns]);
  const stats = [];
  for (const month of monthsBetween(monthOf(cutoff), monthOf(today))) {
    const before = readMonth(dir, month);
    const kept = before.filter((r) => r.계약일 < cutoff);
    const added = fresh.filter((r) => monthOf(r.계약일) === month);
    const after = kept.concat(added).sort(sort);
    const file = path.join(dir, `${month}.csv`);
    if (after.length || fs.existsSync(file)) fs.writeFileSync(file, toCsv(columns, after));
    stats.push({ month, before: before.length, after: after.length });
  }

  // 보관 기간이 지난 달 파일은 지운다
  const oldest = shiftMonth(monthOf(today), -(keepMonths - 1));
  const removed = [];
  for (const name of fs.readdirSync(dir)) {
    const m = name.match(MONTH_FILE);
    if (m && m[1] < oldest) {
      fs.unlinkSync(path.join(dir, name));
      removed.push(m[1]);
    }
  }
  return { stats, removed };
}

module.exports = { replaceWindow, countSince, monthsBetween, shiftMonth, monthOf };
