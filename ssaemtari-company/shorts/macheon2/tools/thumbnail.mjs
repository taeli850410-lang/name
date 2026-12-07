// thumbnail/thumb_*.html → thumbnail/thumbnail_*.jpg (유튜브 썸네일, 2MB 아래 JPG)
//   node tools/thumbnail.mjs
// 크기는 파일 이름에서: thumb_9x16 → 1080×1920(쇼츠), thumb_16x9 → 1280×720(일반 썸네일)
import { createRequire } from "node:module";
import { readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "thumbnail");
const SIZE = { "9x16": [1080, 1920], "16x9": [1280, 720] };

const browser = await chromium.launch();
for (const f of readdirSync(dir).filter((n) => /^thumb_.*\.html$/.test(n))) {
  const key = f.replace(/^thumb_|\.html$/g, "");
  const [width, height] = SIZE[key];
  const page = await browser.newPage({ viewport: { width, height } });
  await page.goto("file://" + join(dir, f));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(200);
  const out = join(dir, `thumbnail_${key}.jpg`);
  await page.screenshot({ path: out, type: "jpeg", quality: 92 });
  console.log(out, (statSync(out).size / 1e6).toFixed(2) + " MB");
  await page.close();
}
await browser.close();
