// 배포 전 점검: node tools/check.mjs
//  1) 글자 대비 4.5:1 (DESIGN.md 원칙 6) — 밝은·어두운 화면 변수 값으로 계산
//  2) BUILD 구간 6개가 index.html 에 그대로 있는지 (build_landing.py 호환)
//  3) 페이지 안의 /로 시작하는 파일 링크가 실제로 있는지, #앵커가 있는지
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(ROOT, "public");
let fail = 0;
const ok = (m) => console.log("  ✓ " + m);
const bad = (m) => { fail++; console.log("  ✕ " + m); };

// ---------- 1. 대비 ----------
const css = await readFile(path.join(PUB, "assets/css/site.css"), "utf8");
function vars(block) {
  const out = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) out[m[1]] = m[2];
  return out;
}
const light = vars(css.slice(css.indexOf(":root {"), css.indexOf(':root[data-theme="dark"]')));
const dark = { ...light, ...vars(css.slice(css.indexOf(':root[data-theme="dark"]'), css.indexOf("@media (prefers-color-scheme: dark)"))) };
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
for (const [name, t] of [["밝은", light], ["어두운", dark]]) {
  for (const [f, b] of pairs) {
    const r = ratio(t[f], t[b]);
    const msg = `${name} --${f} / --${b} = ${r.toFixed(2)}:1`;
    r >= 4.5 ? ok(msg) : bad(msg);
  }
}

// ---------- 2. BUILD 구간 ----------
console.log("2) BUILD 구간");
const index = await readFile(path.join(PUB, "index.html"), "utf8");
for (const n of ["SERVICE-CARDS", "EDU-STRIP", "PRICING", "FAQ-FILTERS", "FAQ-LIST", "FORM-OPTIONS"]) {
  const s = index.includes(`<!-- BUILD:${n}:START -->`), e = index.includes(`<!-- BUILD:${n}:END -->`);
  s && e ? ok(n) : bad(`${n} 표시 없음`);
}
const faqCount = (index.match(/class="faq-item"/g) || []).length;
faqCount === 100 ? ok("FAQ 100개") : bad(`FAQ ${faqCount}개`);

// ---------- 3. 링크 ----------
console.log("3) 링크 · 파일");
const pages = ["index.html", "guide/landing-vs-homepage/index.html", "404.html"];
const exists = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };
const icons = await readFile(path.join(PUB, "assets/js/icons.js"), "utf8");
for (const page of pages) {
  const html = await readFile(path.join(PUB, page), "utf8");
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  let n = 0;
  for (const m of html.matchAll(/(?:href|src)="(\/[^"#?]*)(#[^"]*)?"/g)) {
    let p = m[1];
    if (p.startsWith("/api/")) continue;
    let file = path.join(PUB, p);
    if (p.endsWith("/")) file = path.join(file, "index.html");
    if (!(await exists(file)) && !(await exists(file + ".html"))) bad(`${page}: ${p} 없음`);
    else n++;
  }
  for (const m of html.matchAll(/href="#([^"]+)"/g)) if (!ids.has(m[1])) bad(`${page}: #${m[1]} 앵커 없음`);
  for (const m of html.matchAll(/href="\/#([^"]+)"/g)) if (!index.includes(`id="${m[1]}"`)) bad(`${page}: /#${m[1]} 앵커 없음`);
  const names = new Set([...html.matchAll(/class="ms[^"]*"[^>]*>([a-z_]+)</g)].map((m) => m[1]));
  for (const nm of names) if (!icons.includes(`${nm}:`)) bad(`${page}: 아이콘 '${nm}' 이 icons.js 에 없음`);
  ok(`${page}: 파일 링크 ${n}개 · 아이콘 ${names.size}종`);
}
for (const f of ["robots.txt", "sitemap.xml", "favicon.svg", "favicon.ico", "apple-touch-icon.png", "site.webmanifest", "assets/img/og.png"]) {
  (await exists(path.join(PUB, f))) ? ok(f) : bad(`${f} 없음`);
}

console.log(fail ? `\n${fail}개 문제` : "\n모두 통과");
process.exit(fail ? 1 : 0);
