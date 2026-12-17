// 상담 챗봇이 참고하는 FAQ 를 함수용 모듈로 만든다: node tools/build_chat_kb.mjs
//   faq.md(원문) → lib/chat-kb.js (자동 생성 — 직접 고치지 말고 faq.md 를 고친 뒤 다시 만든다)
// .vercelignore 가 *.md 를 배포에서 빼므로 함수가 faq.md 를 직접 읽을 수 없다. 그래서 글자만 모듈로 옮긴다.
// 11장(신청·계약·결제·환불)은 가격·환불 조건이라 챗봇이 말하지 않고 전문가 상담으로 넘긴다 — 넣지 않는다.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const md = await readFile(path.join(ROOT, "faq.md"), "utf8");
const date = (md.match(/문서 기준일:\s*([0-9-]+)/) || [])[1] || "";
const field = (block, name) => ((block.match(new RegExp("\\*\\*" + name + ":\\*\\*\\s*([^\\n]+)")) || [])[1] || "").trim();

const out = [];
for (const block of md.split(/\n(?=#### FAQ-\d{3}\. )/).slice(1)) {
  const id = Number(block.match(/^#### FAQ-(\d{3})/)[1]);
  if (id >= 91) continue;
  const q = field(block, "질문") || block.split("\n")[0].replace(/^#### FAQ-\d{3}\.\s*/, "");
  const a = field(block, "답변");
  if (!a) continue;
  const check = field(block, "추가 확인 필요 여부"), link = field(block, "상담 연결");
  out.push(`[FAQ-${String(id).padStart(3, "0")}] Q: ${q}\nA: ${a}` + (check && check !== "없음" ? `\n(추가 확인: ${check})` : "") + (link ? ` (상담 연결: ${link})` : ""));
}
const text = `쌤태리 FAQ (기준일 ${date}, ${out.length}문항)\n\n` + out.join("\n\n");
await writeFile(path.join(ROOT, "lib/chat-kb.js"),
  "// 자동 생성: node tools/build_chat_kb.mjs (원문 faq.md) — 직접 고치지 않는다\nexport const FAQ_DATE = " + JSON.stringify(date) + ";\nexport const FAQ_TEXT = " + JSON.stringify(text) + ";\n");
console.log(`lib/chat-kb.js — ${out.length}문항, ${text.length}자`);
