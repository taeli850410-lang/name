#!/usr/bin/env node
'use strict';
// 서울 열린데이터광장 오픈API 수집 — 실거래가·전월세·아파트 단지정보.
//
//   SEOUL_API_KEY=… node seoul-collector/collect-seoul.js --dataset trades            # 최근 60일
//   SEOUL_API_KEY=… node seoul-collector/collect-seoul.js --dataset trades --days 400 # 13개월 다시 받기
//   SEOUL_API_KEY=… node seoul-collector/collect-seoul.js --dataset apts              # 단지정보 전체
//   node seoul-collector/collect-seoul.js --dataset trades --sample                   # 키 없이 동작 확인 (5건)
//
// 옵션
//   --dataset trades|rents|apts   무엇을 받을지 (필수)
//   --days <n>          오늘부터 며칠 전 계약까지 다시 받을지 (실거래·전월세, 기본 60)
//   --keep-months <n>   몇 달치 파일을 남길지 (실거래 25, 전월세 13)
//   --types a,b         건물용도 거르기 (예: 아파트,오피스텔). 전월세 기본은 아파트만, all 이면 전부
//   --out <폴더>        저장 위치 (기본 data/seoul)
//   --max-pages <n>     최대 몇 페이지(1,000건씩)까지 읽을지
//   --delay <ms>        요청 사이 간격 (기본 300)
//   --sample            인증키 대신 'sample' 키로 5건만 받아 출력 (저장 안 함)
//   --dry-run           받기만 하고 저장하지 않음
//
// 인증키는 환경변수 SEOUL_API_KEY 로만 받는다. 코드나 명령줄에 적지 않는다.

const fs = require('fs');
const path = require('path');
const { toCsv } = require('./lib/csv');
const { DATASETS, sourceFields } = require('./lib/datasets');
const { fetchRange, fetchAll, scanRecent } = require('./lib/seoul-api');
const { replaceWindow, countSince } = require('./lib/store');
const { addDays, compareBy, parseArgs, todayKst, writeSummary } = require('./lib/util');

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const ds = DATASETS[args.dataset];
  if (!ds) throw new Error(`--dataset 은 ${Object.keys(DATASETS).join(' | ')} 중 하나여야 합니다.`);

  // 기본 저장 위치는 저장소 맨 위의 data/seoul — 어느 폴더에서 실행해도 같다
  const outRoot = args.out ? path.resolve(args.out) : path.join(__dirname, '..', 'data', 'seoul');
  const delay = Number(args.delay || 300);
  console.log(`${ds.title} (${ds.id} · ${ds.service})`);

  if (args.sample) return runSample(ds);

  const key = process.env.SEOUL_API_KEY;
  if (!key) {
    throw new Error('환경변수 SEOUL_API_KEY 가 없습니다. 서울 열린데이터광장에서 인증키를 받아 넣어 주세요.');
  }

  if (ds.snapshot) return runSnapshot(ds, key, { outRoot, delay, dryRun: args['dry-run'] });
  return runRecent(ds, key, {
    outRoot,
    delay,
    dryRun: args['dry-run'],
    days: Number(args.days || ds.defaultDays),
    keepMonths: Number(args['keep-months'] || ds.defaultKeepMonths),
    maxPages: Number(args['max-pages'] || ds.maxPages),
    types: parseTypes(args.types, ds.defaultTypes),
  });
}

function parseTypes(value, fallback) {
  if (value === 'all') return null;
  if (typeof value === 'string' && value.trim()) return value.split(',').map((s) => s.trim()).filter(Boolean);
  return fallback;
}

async function runSample(ds) {
  const res = await fetchRange(ds.service, 'sample', 1, 5);
  console.log(`[sample] 전체 ${res.total}건 중 ${res.rows.length}건을 받아 변환해 봅니다 (저장 안 함).`);
  if (!res.rows.length) throw new Error('샘플 응답에 행이 없습니다.');
  for (const r of res.rows.slice(0, 2)) console.log(JSON.stringify(ds.map(r)));
  const unknown = ds.columns.filter((c) => !(c in ds.map(res.rows[0])));
  if (unknown.length) throw new Error(`변환 결과에 없는 열: ${unknown.join(', ')}`);
  const missing = sourceFields(ds).filter((f) => !(f in res.rows[0]));
  if (missing.length) throw new Error(`원본 응답에 없는 열(서울시가 열 이름을 바꿨을 수 있음): ${missing.join(', ')}`);
  console.log('[sample] 열 변환 정상');
}

async function runSnapshot(ds, key, { outRoot, delay, dryRun }) {
  const { total, rows } = await fetchAll(ds.service, key, { delay });
  const mapped = rows.map(ds.map).sort(compareBy(ds.sortKeys));
  console.log(`${total}건 받음`);
  if (dryRun) return console.log('[저장 안 함] --dry-run');
  const file = path.join(outRoot, ds.file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, toCsv(ds.columns, mapped));
  writeMeta(outRoot, ds, { 전체: total, 받은행수: mapped.length });
  console.log(`저장: ${path.relative(process.cwd(), file)}`);
  writeSummary(`### ${ds.title}\n- ${mapped.length}건 저장 (${ds.file})`);
}

async function runRecent(ds, key, { outRoot, delay, dryRun, days, keepMonths, maxPages, types }) {
  const today = todayKst();
  const cutoff = addDays(today, -days); // YYYY-MM-DD
  const cutoffCompact = cutoff.replace(/-/g, '');
  console.log(`계약일 ${cutoff} ~ ${today} (${days}일) · 건물용도 ${types ? types.join(',') : '전부'} · 최대 ${maxPages}페이지`);

  const scan = await scanRecent(ds.service, key, {
    dateField: ds.dateField,
    cutoff: cutoffCompact,
    delay,
    maxPages,
    accept: (r) => !types || types.includes(r.BLDG_USG),
  });

  console.log(`읽은 페이지 ${scan.pagesRead} · 데이터셋 전체 ${scan.total}건 · 이번에 쓸 행 ${scan.rows.length}건`);
  console.log(`정렬 확인(페이지별 계약일 범위): ${scan.pageRanges.slice(0, 4).map((p) => `${p.page}p ${p.min}~${p.max}`).join(' / ')}`);
  console.log(scan.stoppedEarly ? '→ 최신순으로 나와서 중간에 멈췄습니다.' : '→ 끝까지 읽었습니다 (최신순이 아니거나 기간이 길어서).');

  if (!scan.complete) {
    throw new Error(
      `최대 ${maxPages}페이지까지 읽었지만 다 못 받았습니다. 저장하지 않습니다 (--max-pages 를 늘리거나 --days 를 줄이세요).`,
    );
  }
  if (!scan.rows.length) throw new Error('기준일 이후 자료가 한 건도 없습니다. 저장하지 않습니다.');

  const fresh = scan.rows.map(ds.map).filter((r) => r.계약일 >= cutoff);
  const dir = path.join(outRoot, ds.folder);

  // 지난번보다 크게 줄었으면(30% 넘게) 응답이 잘렸을 가능성이 커서 덮어쓰지 않는다.
  const existing = fs.existsSync(dir) ? countSince(dir, cutoff, today) : 0;
  if (existing > 500 && fresh.length < existing * 0.7) {
    throw new Error(`새로 받은 ${fresh.length}건이 저장된 ${existing}건보다 너무 적습니다. 덮어쓰지 않습니다.`);
  }

  if (dryRun) return console.log(`[저장 안 함] --dry-run (저장돼 있던 같은 기간 ${existing}건 → 새로 ${fresh.length}건)`);

  const { stats, removed } = replaceWindow({
    dir, columns: ds.columns, sortKeys: ds.sortKeys, fresh, cutoff, today, keepMonths,
  });
  for (const s of stats) console.log(`  ${s.month}: ${s.before} → ${s.after}건`);
  if (removed.length) console.log(`  보관기간(${keepMonths}개월)이 지나 지운 달: ${removed.join(', ')}`);
  writeMeta(outRoot, ds, {
    기간: `${cutoff}~${today}`, 받은행수: fresh.length, 읽은페이지: scan.pagesRead, 최신순멈춤: scan.stoppedEarly,
  });
  writeSummary(
    `### ${ds.title}\n- 계약일 ${cutoff}~${today}: ${fresh.length}건 (${scan.pagesRead}페이지)\n` +
      stats.map((s) => `- ${s.month}: ${s.before} → ${s.after}건`).join('\n'),
  );
}

function writeMeta(outRoot, ds, extra) {
  const file = path.join(outRoot, 'meta.json');
  const meta = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  meta[ds.folder || ds.file] = {
    출처: `서울 열린데이터광장 ${ds.id} ${ds.title}`,
    수집일: todayKst(),
    수집시각: new Date().toISOString(),
    ...extra,
  };
  fs.mkdirSync(outRoot, { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(meta, null, 2)}\n`);
}

main().catch((err) => {
  console.error(`\n❌ ${err.message}`);
  process.exit(1);
});
