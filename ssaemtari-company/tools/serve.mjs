// 로컬 미리 보기 서버 — Vercel 없이 public/ 과 /api/* 를 띄운다. vercel.json 의 rewrites(/admin)도 따른다.
//   node tools/serve.mjs [port]
// (Vercel CLI 가 있으면 `npx vercel dev` 가 더 정확하다.)
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUB = path.join(ROOT, "public");
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml",
  ".png": "image/png", ".ico": "image/x-icon", ".webp": "image/webp", ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
};

const REWRITES = new Map((JSON.parse(await readFile(path.join(ROOT, "vercel.json"), "utf8")).rewrites || []).map((r) => [r.source, r.destination]));

async function api(req, res, name) {
  const file = await tryFile(path.join(ROOT, "api", name + ".js"));
  if (!file) { res.statusCode = 404; return res.end("Not found"); } // Vercel 처럼: 함수 파일이 없으면 404
  const mod = await import(pathToFileURL(file).href + "?t=" + Date.now());
  let raw = "";
  for await (const c of req) raw += c;
  try { req.body = raw ? JSON.parse(raw) : undefined; } catch { req.body = raw; }
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(obj)); return res; };
  await mod.default(req, res);
}

async function tryFile(p) {
  try { const s = await stat(p); return s.isFile() ? p : null; } catch { return null; }
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://x");
    const at = REWRITES.get(url.pathname) || url.pathname;
    if (at.startsWith("/api/")) return await api(req, res, at.slice(5).replace(/[^\w-]/g, ""));
    let p = path.join(PUB, decodeURIComponent(url.pathname));
    if (!p.startsWith(PUB)) { res.statusCode = 403; return res.end(); }
    const file = (await tryFile(p)) || (await tryFile(path.join(p, "index.html"))) || (await tryFile(p + ".html"));
    if (!file) {
      res.statusCode = 404;
      const nf = await tryFile(path.join(PUB, "404.html"));
      res.setHeader("Content-Type", TYPES[".html"]);
      return res.end(nf ? await readFile(nf) : "Not found");
    }
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.end(await readFile(file));
  } catch (e) {
    console.error(e);
    res.statusCode = 500; res.end("error");
  }
}).listen(PORT, () => console.log(`http://localhost:${PORT}`));
