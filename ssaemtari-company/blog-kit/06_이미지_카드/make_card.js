// 쌤태리 블로그 이미지 카드 (사진 1장 + 코드로 얹은 문구 · 숫자) → PNG
// 실행: node make_card.js 카드/<이름>.json 완성카드/<이름>.png [배율=2]
// 카드 JSON 항목과 규칙은 README_카드.txt 참고.
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

function loadPlaywright() {
  try { return require("playwright"); } catch (e) { /* 전역 설치본을 찾는다 */ }
  const root = execSync("npm root -g").toString().trim();
  return require(path.join(root, "playwright"));
}

const THEMES = {
  red: { main: "#B91C1C", soft: "#FEF2F2" },   // 용산
  blue: { main: "#2B6CB0", soft: "#EBF4FF" },
  green: { main: "#047857", soft: "#ECFDF5" },
  navy: { main: "#1F3A5F", soft: "#EEF2F7" },
  // 파스텔: 칩 · 결론 띠를 연한 바탕 + 진한 글씨로 그린다 (2026.12.14 대표님 요청, 빨강이 부담스럽다는 의견)
  pastel: { main: "#B4485F", soft: "#FCEFF2", band: "#FBDDE4", bandInk: "#3B2530", chip: "#FBDDE4", chipInk: "#B4485F" },
};
const AI_CAPTION = "사진은 이해를 돕기 위한 AI 생성 이미지로 실제 구역 · 현장과 다릅니다.";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// **강조** → 카드 색 굵은 글씨, 줄바꿈 \n → <br>
const md = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>");

function check(card) {
  const errs = [];
  if (!card.headline) errs.push("headline(큰 제목)이 없습니다.");
  if (!card.photo || !card.photo.file) errs.push("photo.file(배경 사진)이 없습니다.");
  else if (typeof card.photo.ai !== "boolean") errs.push("photo.ai 를 true(AI 사진) 또는 false(실제 사진)로 꼭 적습니다.");
  if (!Array.isArray(card.rows) || card.rows.length < 2 || card.rows.length > 5) errs.push("rows 는 2~5줄입니다.");
  (card.rows || []).forEach((r, i) => {
    if (!r.tag || !r.main) errs.push(`rows[${i}]: tag 와 main 이 필요합니다.`);
    if (!r.source || !String(r.source).trim()) errs.push(`rows[${i}] (${r.tag || "?"}): source(근거)가 비었습니다. 근거 없는 숫자는 카드에 넣지 않습니다.`);
  });
  if (!card.footnote) errs.push("footnote(출처 각주)가 없습니다.");
  return errs;
}

function html(card, photoUri) {
  const t = typeof card.color === "object" ? card.color : THEMES[card.color || "red"];
  if (!t) throw new Error(`color 는 ${Object.keys(THEMES).join(" / ")} 또는 {main, soft} 입니다.`);
  const chips = (card.chips || []).map((c, i) => `<span class="chip${i ? " ghost" : ""}">${esc(c)}</span>`).join("");
  const rows = card.rows.map((r) => `
    <div class="row"><div class="tag">${esc(r.tag)}</div>
      <div><div class="main">${md(r.main)}</div>${r.sub ? `<div class="sub">${md(r.sub)}</div>` : ""}</div></div>`).join("");
  const foot = [card.footnote, card.photo.ai ? AI_CAPTION : card.photo.credit].filter(Boolean).map(md).join("<br>");
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>
  :root { --c: ${t.main}; --soft: ${t.soft}; --band: ${t.band || t.main}; --bandInk: ${t.bandInk || "#fff"}; --chip: ${t.chip || t.main}; --chipInk: ${t.chipInk || "#fff"}; --ink: #1F2937; --sub: #6B7280; --line: #E5E7EB; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { width: 1200px; background: #fff; color: var(--ink);
    font-family: 'Pretendard', 'Malgun Gothic', 'Apple SD Gothic Neo', 'Noto Sans KR', sans-serif; }
  .card { width: 1200px; }
  .photo { position: relative; width: 1200px; height: 600px; overflow: hidden; }
  .photo img { width: 100%; height: 100%; object-fit: cover; object-position: ${esc(card.photo.position || "center 40%")}; display: block; }
  .shade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(0,0,0,.38) 0%, rgba(0,0,0,0) 38%, rgba(0,0,0,0) 70%, rgba(0,0,0,.30) 100%); }
  .area { position: absolute; left: 56px; top: 48px; display: flex; gap: 12px; }
  .chip { background: var(--chip); color: var(--chipInk); font-weight: 800; font-size: 28px; padding: 10px 22px; border-radius: 999px; letter-spacing: -.5px; }
  .chip.ghost { background: rgba(255,255,255,.92); color: var(--c); }
  .headline { position: absolute; left: 56px; top: 122px; color: #fff; font-weight: 800; font-size: 64px; line-height: 1.18; letter-spacing: -1.5px; text-shadow: 0 2px 14px rgba(0,0,0,.35); }
  .ai { position: absolute; right: 24px; bottom: 20px; background: rgba(17,24,39,.72); color: #fff; font-weight: 600; font-size: 20px; padding: 8px 16px; border-radius: 8px; }
  .rows { padding: 44px 56px 8px; }
  .row { display: grid; grid-template-columns: 132px 1fr; gap: 28px; align-items: center; padding: 28px 0; border-bottom: 2px solid var(--line); }
  .row:last-child { border-bottom: none; }
  .tag { width: 132px; height: 132px; border-radius: 28px; background: var(--soft); border: 3px solid var(--c); color: var(--c); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 38px; letter-spacing: -1px; }
  .main { font-weight: 800; font-size: 42px; letter-spacing: -1px; line-height: 1.25; }
  .main b { color: var(--c); }
  .sub { margin-top: 10px; font-weight: 500; font-size: 27px; color: var(--sub); line-height: 1.4; letter-spacing: -.4px; }
  .banner { margin: 28px 56px 0; background: var(--band); color: var(--bandInk); border-radius: 20px; padding: 30px 36px; font-weight: 800; font-size: 38px; line-height: 1.35; letter-spacing: -.8px; }
  .foot { padding: 26px 56px 44px; font-size: 20px; color: var(--sub); line-height: 1.55; letter-spacing: -.2px; }
</style></head><body><div class="card">
  <div class="photo"><img src="${photoUri}" alt=""><div class="shade"></div>
    <div class="area">${chips}</div>
    <div class="headline">${md(card.headline)}</div>
    ${card.photo.ai ? '<div class="ai">AI 생성 이미지</div>' : ""}
  </div>
  <div class="rows">${rows}</div>
  ${card.banner ? `<div class="banner">${md(card.banner)}</div>` : ""}
  <div class="foot">${foot}</div>
</div></body></html>`;
}

async function main() {
  const [jsonPath, out, scaleArg] = process.argv.slice(2);
  if (!jsonPath || !out) { console.error("사용법: node make_card.js 카드/<이름>.json 완성카드/<이름>.png [배율=2]"); process.exit(1); }
  const card = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const errs = check(card);
  if (errs.length) { console.error("카드를 만들지 않았습니다:\n- " + errs.join("\n- ")); process.exit(1); }

  const photoFile = path.resolve(path.dirname(jsonPath), card.photo.file);
  const ext = path.extname(photoFile).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  const photoUri = `data:${mime};base64,${fs.readFileSync(photoFile).toString("base64")}`;

  const { chromium } = loadPlaywright();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: Number(scaleArg || 2) });
  await page.setContent(html(card, photoUri), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);

  const warn = await page.evaluate(() => {
    const w = [];
    if (!document.fonts.check("800 40px Pretendard")) w.push("Pretendard 폰트가 없어 다른 글꼴로 그렸습니다 (README_카드.txt의 폰트 설치 참고).");
    const h = document.querySelector(".headline");
    if (h.getBoundingClientRect().height > 64 * 1.18 * 2 + 4) w.push("큰 제목이 두 줄을 넘습니다. 줄이거나 \\n 위치를 바꾸세요.");
    if (h.getBoundingClientRect().bottom > 600 - 80) w.push("큰 제목이 사진 아래쪽(AI 표시 자리)까지 내려옵니다.");
    document.querySelectorAll(".main").forEach((m) => {
      if (m.getBoundingClientRect().height > 42 * 1.25 + 4) w.push(`한 줄을 넘는 줄: "${m.textContent.trim()}"`);
    });
    return w;
  });
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  await (await page.$(".card")).screenshot({ path: out, type: /\.jpe?g$/i.test(out) ? "jpeg" : "png", ...( /\.jpe?g$/i.test(out) ? { quality: 90 } : {}) });
  await browser.close();
  warn.forEach((w) => console.warn("주의:", w));
  console.log("wrote", out);
}

main().catch((e) => { console.error(e); process.exit(1); });
