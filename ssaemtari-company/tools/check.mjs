// 배포 전 점검: node tools/check.mjs
//  1) 글자 대비 4.5:1 — site.css · platform.css 의 기본(블랙 · 골드) · 어두운 · 밝은(아이보리) 화면 변수 값으로 계산
//  2) 컨설팅 홈(consulting/index.html)의 BUILD 구간 5개 + 신청서(consulting/apply)의 FORM-OPTIONS 가 그대로 있는지 (build_landing.py 호환)
//  3) 페이지 안의 /로 시작하는 파일 링크가 실제로 있는지, #앵커가 있는지, 아이콘 이름이 icons.js 에 있는지
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(ROOT, "public");
let fail = 0;
const ok = (m) => console.log("  ✓ " + m);
const bad = (m) => { fail++; console.log("  ✕ " + m); };

// ---------- 1. 대비 ----------
function block(css, selector) {
  const i = css.indexOf(selector + " {");
  if (i < 0) return "";
  return css.slice(i, css.indexOf("}", i));
}
function vars(text) {
  const out = {};
  for (const m of text.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) out[m[1]] = m[2];
  return out;
}
function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const pairs = [
  ["fg", "bg"], ["fg", "panel"], ["fg", "soft"], ["muted", "bg"], ["muted", "panel"], ["muted", "soft"],
  ["faint", "bg"], ["faint", "panel"], ["faint", "soft"],
  ["accent", "bg"], ["accent", "panel"], ["accent", "accent-soft"], ["accent-fg", "accent"], ["point-fg", "point"],
  ["ok", "c-ok-bg"], ["warn", "c-warn-bg"], ["bad", "c-bad-bg"], ["muted", "c-na-bg"], ["bad", "panel"], ["ok", "panel"],
];
console.log("1) 글자 대비 4.5:1");
for (const file of ["site.css", "platform.css"]) {
  const css = await readFile(path.join(PUB, "assets/css", file), "utf8");
  const base = vars(block(css, ":root"));
  const themes = [
    ["기본", base],
    ["어두운", { ...base, ...vars(block(css, ':root[data-theme="dark"]')) }],
    ["밝은", { ...base, ...vars(block(css, ':root[data-theme="light"]')) }],
  ];
  let n = 0;
  for (const [name, t] of themes) {
    for (const [f, b] of pairs) {
      if (!t[f] || !t[b]) { bad(`${file} ${name}: --${f} 또는 --${b} 값 없음`); continue; }
      const r = ratio(t[f], t[b]);
      r >= 4.5 ? n++ : bad(`${file} ${name} --${f} / --${b} = ${r.toFixed(2)}:1`);
    }
  }
  ok(`${file}: ${n}쌍 통과`);
}

// ---------- 2. BUILD 구간 ----------
console.log("2) BUILD 구간 (consulting/index.html)");
const consulting = await readFile(path.join(PUB, "consulting/index.html"), "utf8");
for (const n of ["SERVICE-CARDS", "EDU-STRIP", "PRICING", "FAQ-FILTERS", "FAQ-LIST"]) {
  const s = consulting.includes(`<!-- BUILD:${n}:START -->`), e = consulting.includes(`<!-- BUILD:${n}:END -->`);
  s && e ? ok(n) : bad(`${n} 표시 없음`);
}
const applyHtml = await readFile(path.join(PUB, "consulting/apply/index.html"), "utf8");   // 상담 신청서는 따로 뺀 페이지
applyHtml.includes("<!-- BUILD:FORM-OPTIONS:START -->") && applyHtml.includes("<!-- BUILD:FORM-OPTIONS:END -->") ? ok("FORM-OPTIONS (apply)") : bad("FORM-OPTIONS 표시 없음 (consulting/apply)");
const faqCount = (consulting.match(/class="faq-item"/g) || []).length;
faqCount === 100 ? ok("FAQ 100개") : bad(`FAQ ${faqCount}개`);

// ---------- 3. 링크 ----------
console.log("3) 링크 · 파일");
const pages = [
  "index.html", "pro/index.html", "consulting/check/index.html", "terms/index.html", "privacy/index.html", "refund/index.html", "ai/sites/index.html", "consulting/index.html", "consulting/apply/index.html", "guide/landing-vs-homepage/index.html", "404.html",
  "listing/index.html", "marketing/index.html", "marketing/product.html", "ai/index.html", "ai/tool.html",
  "cart/index.html", "my/index.html", "login/index.html", "checklist/index.html",
];
const vercel = JSON.parse(await readFile(path.join(ROOT, "vercel.json"), "utf8"));
const redirects = new Set([...(vercel.redirects || []), ...(vercel.rewrites || [])].map((r) => r.source));
const exists = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };
const icons = await readFile(path.join(PUB, "assets/js/icons.js"), "utf8");
const idsOf = async (rel) => {
  const html = await readFile(path.join(PUB, rel), "utf8");
  return new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
};
const homeIds = await idsOf("index.html");
for (const page of pages) {
  const html = await readFile(path.join(PUB, page), "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  let n = 0;
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)(?:\?[^"#]*)?(#[^"]*)?"/g)) {
    const p = m[1];
    if (p.startsWith("/api/") || redirects.has(p.replace(/\/$/, ""))) continue;
    const file = path.join(PUB, p);
    const found = (await exists(file)) || (await exists(file + ".html")) || (await exists(path.join(file, "index.html")));
    found ? n++ : bad(`${page}: ${p} 없음`);
  }
  for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) bad(`${page}: #${m[1]} 앵커 없음`);
  for (const m of html.matchAll(/href="\/#([^"]+)"/g)) if (!homeIds.has(m[1])) bad(`${page}: /#${m[1]} 앵커 없음`);
  const names = new Set([...html.matchAll(/class="ms[^"]*"[^>]*>([a-z_]+)</g)].map((m) => m[1]));
  for (const nm of names) if (!icons.includes(`${nm}:`)) bad(`${page}: 아이콘 '${nm}' 이 icons.js 에 없음`);
  ok(`${page}: 파일 링크 ${n}개 · 아이콘 ${names.size}종`);
}
for (const f of ["robots.txt", "sitemap.xml", "favicon.svg", "favicon.ico", "apple-touch-icon.png", "site.webmanifest", "assets/img/og.png"]) {
  (await exists(path.join(PUB, f))) ? ok(f) : bad(`${f} 없음`);
}

// ---------- 4. 관리자 전용 ----------
// 재개발 분석 계산은 /admin 에서만 보인다. 계산기 · 계산 코드 · 장면이 public/ 에 다시 들어오면 알려 준다(FAQ 의 용어 설명은 보지 않는다).
console.log("4) 관리자 전용 내용이 public/ 에 없는지");
const SECRET = [/redev-feasibility/, /stress-test|calc-form/, /case "(feasibility|contribution)"/, /권리가액 구하기|분담금 구하기|분담금 계산기/, /종전 ?감정평가액 × ?비례율/, /admin-page/];
const FAQ = "consulting/index.html";
let clean = 0;
for (const rel of await readdir(PUB, { recursive: true })) {
  if (!/\.(html|js|css|json|txt|xml)$/.test(rel)) continue;
  let text = await readFile(path.join(PUB, rel), "utf8");
  if (rel.replaceAll("\\", "/") === FAQ) text = text.replace(/<!-- BUILD:FAQ-LIST:START -->[\s\S]*<!-- BUILD:FAQ-LIST:END -->/, "");
  const hit = SECRET.find((r) => r.test(text));
  hit ? bad(`${rel}: 관리자 전용 내용(${hit.source})`) : clean++;
}
ok(`${clean}개 파일 확인`);

console.log(fail ? `\n${fail}개 문제` : "\n모두 통과");
process.exit(fail ? 1 : 0);
