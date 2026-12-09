#!/usr/bin/env node
'use strict';
// 정비사업 정보몽땅 사업장 목록 전체를 받아 저장한다.
//
//   node seoul-collector/collect-cleanup.js                 # 전체 수집 → data/seoul/cleanup/
//   node seoul-collector/collect-cleanup.js --pages 2 --dry-run --dump-html   # 동작 확인만
//
// 옵션
//   --out <폴더>     저장 위치 (기본 data/seoul/cleanup)
//   --pages <n>      앞에서 n 페이지만 (확인용)
//   --delay <ms>     요청 사이 간격 (기본 1500 — 정부 사이트라 천천히)
//   --dry-run        저장하지 않고 결과만 출력
//   --dump-html      첫 페이지 표의 HTML 일부를 출력 (화면 구조 확인용)
//
// 저장하는 것
//   projects.csv         사업장 목록 (엑셀로 바로 열림)
//   meta.json            수집 시각·건수·단계별 합계
//   changes/<날짜>.json  지난번과 달라진 곳 (신규·삭제·단계 변경) — 달라진 게 있을 때만

const fs = require('fs');
const path = require('path');
const { sleep } = require('./lib/http');
const { toCsv, parseCsv } = require('./lib/csv');
const { compareBy, parseArgs, todayKst, writeSummary } = require('./lib/util');
const {
  fetchListPage, parseListPage, normalizeRow, markDuplicates, diffSnapshots, findListTable,
} = require('./lib/cleanup');

const COLUMNS = [
  '사업장ID', '구역지도ID', '자치구코드', '자치구', '사업구분', '사업장명', '대표지번', '법정동', '산', '본번', '부번',
  '진행단계', '운영상태', '공개자료수', '공개적시성', '자료충실도', '중복의심',
];

async function main() {
  const args = parseArgs(process.argv.slice(2));
  // 기본 저장 위치는 저장소 맨 위의 data/seoul/cleanup — 어느 폴더에서 실행해도 같다
  const outDir = args.out ? path.resolve(args.out) : path.join(__dirname, '..', 'data', 'seoul', 'cleanup');
  const delay = Number(args.delay || 1500);
  const pageLimit = args.pages ? Number(args.pages) : null;
  const dryRun = Boolean(args['dry-run']);

  console.log('정보몽땅 사업장 목록 수집 시작');
  const firstHtml = await fetchListPage(1);
  if (args['dump-html']) dumpHtml(firstHtml);

  const first = parseListPage(firstHtml);
  if (!first.rows.length) throw new Error('첫 페이지에 사업장이 한 곳도 없습니다. 화면 구조가 바뀌었는지 확인하세요.');
  if (!first.total) throw new Error('전체 건수(추진주체구성전·추진위원회·조합·조합청산 합계)를 찾지 못했습니다.');

  const perPage = first.rows.length;
  const totalPages = Math.ceil(first.total / perPage);
  const lastPage = pageLimit ? Math.min(pageLimit, totalPages) : totalPages;
  console.log(`전체 ${first.total}곳 · 한 페이지 ${perPage}곳 · ${totalPages}페이지 (이번에 ${lastPage}페이지까지)`);
  console.log(`단계별: ${JSON.stringify(first.stageTotals)}`);

  const raw = [...first.rows];
  for (let p = 2; p <= lastPage; p++) {
    await sleep(delay);
    const page = parseListPage(await fetchListPage(p));
    if (!page.rows.length) {
      console.warn(`  ${p}페이지가 비어 있어 여기서 멈춥니다.`);
      break;
    }
    raw.push(...page.rows);
    if (p % 20 === 0 || p === lastPage) console.log(`  ${p}/${lastPage}페이지 · ${raw.length}곳`);
  }

  // 수집 도중 목록이 바뀌면 한 곳이 두 페이지에 걸쳐 나올 수 있다 — 같은 행은 한 번만.
  // 번호는 목록이 밀리면 바뀌므로 비교에서 뺀다.
  const seen = new Set();
  const unique = raw.filter((r) => {
    const k = JSON.stringify({ ...r, 번호: '' });
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });

  const rows = markDuplicates(unique.map(normalizeRow)).sort(
    compareBy(['자치구코드', '법정동', '본번', '부번', '사업장명', '사업장ID']),
  );

  printSample(rows);
  const quality = checkQuality(rows);

  if (!pageLimit && rows.length < first.total * 0.98) {
    throw new Error(
      `받은 사업장이 ${rows.length}곳으로 전체 ${first.total}곳보다 너무 적습니다. 저장하지 않습니다.`,
    );
  }

  const meta = {
    출처: '정비사업 정보몽땅 사업장검색 (https://cleanup.seoul.go.kr/cleanup/bsnssttus/lscrMainIndx.do)',
    수집일: todayKst(),
    수집시각: new Date().toISOString(),
    전체: first.total,
    받은행수: rows.length,
    단계별합계: first.stageTotals,
    중복의심행: rows.filter((r) => r.중복의심).length,
    사업장ID있음: rows.filter((r) => r.사업장ID).length,
    구역지도ID있음: rows.filter((r) => r.구역지도ID).length,
    번지못나눈행: quality.noLot.length,
    진행단계별: quality.stages,
    사업구분별: quality.kinds,
  };

  if (dryRun || pageLimit) {
    console.log(`\n[저장 안 함] ${dryRun ? '--dry-run' : '--pages'} 이라 파일을 쓰지 않았습니다.`);
    console.log(JSON.stringify(meta, null, 2));
    return;
  }

  fs.mkdirSync(path.join(outDir, 'changes'), { recursive: true });
  const csvPath = path.join(outDir, 'projects.csv');
  const previous = fs.existsSync(csvPath) ? parseCsv(fs.readFileSync(csvPath, 'utf8')) : null;

  fs.writeFileSync(csvPath, toCsv(COLUMNS, rows));
  fs.writeFileSync(path.join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`\n저장: ${path.relative(process.cwd(), csvPath)} (${rows.length}곳)`);

  if (previous) {
    const diff = diffSnapshots(previous, rows);
    const n = diff.added.length + diff.removed.length + diff.stageChanged.length;
    console.log(`지난번과 비교: 신규 ${diff.added.length} · 삭제 ${diff.removed.length} · 단계변경 ${diff.stageChanged.length}`);
    if (n) {
      const file = path.join(outDir, 'changes', `${meta.수집일}.json`);
      fs.writeFileSync(file, `${JSON.stringify({ 수집일: meta.수집일, ...diff }, null, 2)}\n`);
      console.log(`변경 기록: ${path.relative(process.cwd(), file)}`);
    }
    writeSummary(summaryMarkdown(meta, diff));
  } else {
    console.log('처음 수집이라 비교할 이전 자료가 없습니다.');
    writeSummary(summaryMarkdown(meta, null));
  }
}

function printSample(rows) {
  console.log('\n앞의 3곳:');
  for (const r of rows.slice(0, 3)) {
    console.log(`  ${r.자치구} | ${r.사업구분} | ${r.사업장명} | ${r.대표지번} → ${r.법정동} ${r.산 ? '산' : ''}${r.본번}-${r.부번} | ${r.진행단계 || '(단계 없음)'} | ID=${r.사업장ID || '-'}`);
  }
}

// 받은 자료가 멀쩡한지 숫자로 보여 준다 (실행 기록에 남는다).
function checkQuality(rows) {
  const countBy = (key) => {
    const m = {};
    for (const r of rows) m[r[key] || '(빈칸)'] = (m[r[key] || '(빈칸)'] || 0) + 1;
    return Object.fromEntries(Object.entries(m).sort((a, b) => b[1] - a[1]));
  };
  const noLot = rows.filter((r) => !r.본번);
  const noGu = rows.filter((r) => !r.자치구코드);
  const noId = rows.filter((r) => !r.사업장ID);
  const ids = rows.map((r) => r.사업장ID).filter(Boolean);
  const dupIds = ids.filter((id, i) => ids.indexOf(id) !== i);
  const stages = countBy('진행단계');
  const kinds = countBy('사업구분');

  console.log('\n자료 점검:');
  console.log(`  사업장ID 없는 행 ${noId.length} · 같은 사업장ID 가 두 번 이상 ${new Set(dupIds).size}개 · 자치구코드 못 찾은 행 ${noGu.length}`);
  console.log(`  대표지번에서 번지를 못 나눈 행 ${noLot.length}${noLot.length ? ` — 예: ${noLot.slice(0, 8).map((r) => `"${r.대표지번}"`).join(', ')}` : ''}`);
  console.log(`  진행단계별: ${JSON.stringify(stages)}`);
  console.log(`  사업구분별: ${JSON.stringify(kinds)}`);
  if (noGu.length) console.log(`  자치구 이름 예: ${[...new Set(noGu.map((r) => r.자치구))].slice(0, 5).join(', ')}`);
  return { noLot, stages, kinds };
}

function summaryMarkdown(meta, diff) {
  const lines = [
    '### 정보몽땅 사업장 목록',
    `- 수집일 ${meta.수집일} · ${meta.받은행수}곳 (화면 합계 ${meta.전체}곳)`,
  ];
  if (diff) {
    lines.push(`- 신규 ${diff.added.length} · 삭제 ${diff.removed.length} · 단계변경 ${diff.stageChanged.length}`);
    for (const r of diff.stageChanged.slice(0, 30)) {
      lines.push(`  - ${r.자치구} ${r.사업장명}: ${r.이전단계 || '(없음)'} → **${r.진행단계 || '(없음)'}**`);
    }
  }
  return lines.join('\n');
}

// 화면 구조를 눈으로 확인하는 용도 — 표 머리글과 첫 두 행, 엑셀다운로드 버튼 주변.
function dumpHtml(html) {
  const table = findListTable(html) || '';
  const head = table.slice(0, table.search(/<tbody\b/i) > 0 ? table.search(/<tbody\b/i) : 1500);
  const rows = (table.match(/<tr\b[\s\S]*?<\/tr>/gi) || []).filter((r) => /<td\b/i.test(r)).slice(0, 2);
  console.log('\n----- [dump] 표 머리글 -----');
  console.log(squeeze(head).slice(0, 2500));
  console.log('----- [dump] 첫 두 행 -----');
  for (const r of rows) console.log(squeeze(r).slice(0, 2500));
  const i = html.indexOf('엑셀다운로드');
  console.log('----- [dump] 엑셀다운로드 주변 -----');
  console.log(i >= 0 ? squeeze(html.slice(Math.max(0, i - 600), i + 200)) : '(없음)');
  const scripts = html.match(/<script\b[\s\S]*?<\/script>/gi) || [];
  const hits = scripts.filter((s) => /excel|xls|cpage|lscrMainIndx/i.test(s));
  console.log(`----- [dump] excel·cpage 가 들어 있는 스크립트 ${hits.length}개 -----`);
  for (const s of hits.slice(0, 4)) {
    const lines = s.split('\n').filter((l) => /excel|xls|cpage|action|submit|lscrMainIndx|function/i.test(l));
    console.log(lines.map((l) => l.trim()).join('\n').slice(0, 2500));
    console.log('---');
  }
  console.log('----- [dump] 끝 -----\n');
}

function squeeze(s) {
  return s.replace(/\s+/g, ' ');
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
});
