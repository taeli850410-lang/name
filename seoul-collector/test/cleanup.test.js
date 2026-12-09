'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { parseListPage, normalizeRow, markDuplicates, diffSnapshots, extractRefs } = require('../lib/cleanup');
const { toCsv, parseCsv } = require('../lib/csv');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'cleanup-list.html'), 'utf8');

test('정보몽땅 목록: 단계별 합계와 전체 건수', () => {
  const page = parseListPage(html);
  assert.deepEqual(page.stageTotals, { 추진주체구성전: 119, 추진위원회: 219, 조합: 806, 조합청산: 54 });
  assert.equal(page.total, 1198);
});

test('정보몽땅 목록: 머리글 이름으로 칸을 찾아 행을 읽는다', () => {
  const { rows } = parseListPage(html);
  assert.equal(rows.length, 5);
  assert.equal(rows[0].자치구, '강남구');
  assert.equal(rows[0].사업장명, '개포주공3단지아파트 재건축정비사업 조합');
  assert.equal(rows[0].대표지번, '개포동 138');
  assert.equal(rows[0].진행단계, '조합해산');
  assert.equal(rows[0].공개적시성, '100.0%');
  assert.equal(rows[0].사업장ID, 'gaepo3');
  assert.equal(rows[0].구역지도ID, '11000AGZ201211160062');
  assert.equal(rows[1].사업장ID, 'gaepo2');
  assert.equal(rows[1].구역지도ID, '');
  assert.equal(rows[2].사업장ID, 'gaepo2old'); // 이름·지번이 같아도 다른 사업장
  assert.equal(rows[4].진행단계, '');
  assert.equal(rows[4].사업장ID, '');
});

test('정보몽땅 목록: 저장 형태로 바꾸기', () => {
  const rows = parseListPage(html).rows.map(normalizeRow);
  assert.deepEqual(
    { ...rows[0] },
    {
      사업장ID: 'gaepo3', 구역지도ID: '11000AGZ201211160062', 자치구코드: '11680', 자치구: '강남구', 사업구분: '재건축',
      사업장명: '개포주공3단지아파트 재건축정비사업 조합', 대표지번: '개포동 138',
      법정동: '개포동', 산: '', 본번: '138', 부번: '0', 진행단계: '조합해산', 운영상태: '운영',
      공개자료수: 1908, 공개적시성: 100, 자료충실도: 100,
    },
  );
  assert.equal(rows[3].운영상태, '일시중단');
  assert.equal(rows[3].부번, '8');
  assert.equal(rows[3].공개적시성, ''); // '-' 는 빈칸
  assert.equal(rows[3].자치구코드, '11650');
});

test('정보몽땅 목록: 같은 구·지번·사업구분이 여러 줄이면 중복의심 표시', () => {
  const rows = markDuplicates(parseListPage(html).rows.map(normalizeRow));
  assert.deepEqual(rows.map((r) => r.중복의심), ['', 'Y', 'Y', '', '']);
});

test('정보몽땅 목록: 꼭 필요한 칸이 사라지면 멈춘다', () => {
  const broken = html.replace('<th scope="col">진행단계</th>', '<th scope="col">단계</th>');
  assert.throws(() => parseListPage(broken), /화면 구조가 바뀌었습니다/);
  assert.throws(() => parseListPage('<html><body>점검 중입니다</body></html>'), /화면 구조가 바뀌었습니다/);
});

test('정보몽땅 목록: 칸 순서가 바뀌어도 읽힌다', () => {
  // 자치구와 사업구분 칸을 맞바꾼 화면
  const swapped = html
    .replace('<th scope="col">자치구</th> <th scope="col">사업구분</th>', '<th scope="col">사업구분</th> <th scope="col">자치구</th>')
    .replace('<td>1198</td> <td>강남구</td> <td>재건축</td>', '<td>1198</td> <td>재건축</td> <td>강남구</td>');
  const { rows } = parseListPage(swapped);
  assert.equal(rows[0].자치구, '강남구');
  assert.equal(rows[0].사업구분, '재건축');
});

test('정보몽땅 링크: 화면이 바뀌어도 사업장ID 를 찾는다', () => {
  assert.deepEqual(extractRefs(`<a href="javascript:cafeOpenPopup('gaepo3');">사업장</a>`), { 사업장ID: 'gaepo3', 구역지도ID: '' });
  assert.deepEqual(extractRefs('<a href="/sures/assc/index.do?cafeId=abc_1">사업장</a>'), { 사업장ID: 'abc_1', 구역지도ID: '' });
  assert.deepEqual(
    extractRefs(`<a href="#" onclick="mapOpenPopup('Z1');">지도</a> <a href="#" onclick="fn_goCafe('x-2');return false;">사업장</a>`),
    { 사업장ID: 'x-2', 구역지도ID: 'Z1' },
  );
  assert.deepEqual(extractRefs(''), { 사업장ID: '', 구역지도ID: '' });
});

test('정보몽땅 목록: 검색 결과 없음 안내 행은 건너뛴다', () => {
  const empty = html.replace(/<tbody>[\s\S]*<\/tbody>/, '<tbody><tr><td colspan="10">검색된 결과가 없습니다.</td></tr></tbody>');
  assert.equal(parseListPage(empty).rows.length, 0);
});

test('정보몽땅 비교: CSV 로 저장했다 읽은 지난 자료와 비교한다', () => {
  const columns = ['사업장ID', '자치구', '사업장명', '대표지번', '진행단계'];
  const before = parseCsv(
    toCsv(columns, [
      { 사업장ID: 'a', 자치구: '강남구', 사업장명: '가', 대표지번: '개포동 1', 진행단계: '조합설립인가' },
      { 사업장ID: 'b', 자치구: '강남구', 사업장명: '나', 대표지번: '개포동 2', 진행단계: '추진위원회승인' },
      { 사업장ID: '', 자치구: '서초구', 사업장명: '다', 대표지번: '반포동 3', 진행단계: '' },
    ]),
  );
  const after = [
    { 사업장ID: 'a', 자치구: '강남구', 사업장명: '가', 대표지번: '개포동 1', 진행단계: '사업시행인가' },
    { 사업장ID: '', 자치구: '서초구', 사업장명: '다', 대표지번: '반포동 3', 진행단계: '' },
    { 사업장ID: 'c', 자치구: '송파구', 사업장명: '라', 대표지번: '잠실동 4', 진행단계: '조합설립인가' },
  ];
  const diff = diffSnapshots(before, after);
  assert.deepEqual(diff.added.map((r) => r.사업장ID), ['c']);
  assert.deepEqual(diff.removed.map((r) => r.사업장ID), ['b']);
  assert.equal(diff.stageChanged.length, 1);
  assert.equal(diff.stageChanged[0].이전단계, '조합설립인가');
  assert.equal(diff.stageChanged[0].진행단계, '사업시행인가');
});
