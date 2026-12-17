/* 동네 모형 3D 시뮬레이션 (상담 페이지 · 중개사용 페이지 #district)
   건축 모형처럼 만든 동네 위를 조사 드론이 길을 따라 날며 물건을 하나씩 스캔하고, 결과 표지가 건물 위에 붙는다.
   (사장님 요청 2026-12-17: 장난감 같던 모습을 실사 · 전문가 느낌으로 — 아스팔트 · 유리 · 콘크리트 · 벽돌 재질, 돋보기 대신 드론)
   - 이 파일은 원본이다. 고친 뒤 tools/district3d 에서 `npm install && npm run build` →
     public/assets/js/district3d.js 가 다시 만들어진다(three.js 를 함께 묶는다).
   - district.js 가 WebGL 이 되는 브라우저에서만 이 파일을 부른다. 실패하면 안의 정지 그림(hero-district.webp)이 그대로 보인다.
   - 화면 밖 · 다른 탭에서는 그리지 않는다. '동작 줄이기' 설정이면 다 확인한 모습으로 멈춰 있다. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const TONE = { ok: "#1F9D66", warn: "#D9822B", bad: "#D8483B" };
const TAG = { ok: "verified", warn: "review", bad: "alert" };
const SCAN = 0x7cc7ff;

/* ---------- 살펴볼 물건: 화면 좌표(s: 오른쪽 +, d: 앞쪽 +)로 자리를 잡는다 ---------- */
const STOPS = [   // 키 큰 건물은 뒤에, 낮은 물건은 앞에 둬야 서로 가리지 않는다
  { name: "아파트", check: "실거래가 · 전세가율", tone: "ok", mark: "✓", result: "확인 완료", at: [-2.2, -5.5], kind: "apt" },
  { name: "상가 · 빌딩", check: "임대차 · 공실", tone: "ok", mark: "✓", result: "확인 완료", at: [2.6, -0.55], kind: "shop" },
  { name: "재개발", check: "입주권 · 분담금", tone: "warn", mark: "!", result: "확인 필요", at: [-3.0, -0.55], kind: "redev" },
  { name: "빌라 · 주택", check: "위반건축물 여부", tone: "warn", mark: "!", result: "확인 필요", at: [-3.0, 4.25], kind: "house" },
  { name: "토지", check: "도로에 접했는지", tone: "bad", mark: "✕", result: "위험 발견", at: [2.6, 4.25], kind: "land" }
];
/* 길: 뒤(아파트)에서 시작해 지그재그로 앞(토지)까지 내려온다 */
const ROAD = [
  [0.6, -7.7], [3.6, -7.5], [5.7, -5.9], [4.6, -3.2], [0, -2.95], [-4.6, -3.1], [-6.5, -1.1],
  [-5.0, 1.75], [0, 2.05], [5.0, 1.9], [6.7, 3.9], [4.8, 6.3], [0, 6.6], [-4.4, 6.5], [-6.6, 5.6]
];
const STEP = 3.6, INTRO = 1.4, HOLD = 3.4, FADE = 1.0;
const LOOP = INTRO + STOPS.length * STEP + HOLD + FADE;
const FLY = 2.5;   // 길 위를 날 때 높이

/* ---------- 셈 ---------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const mix = (a, b, k) => a + (b - a) * k;
const R2 = Math.SQRT1_2;
const xz = (s, d) => [(s + d) * R2, (d - s) * R2];   // 화면 좌표 → 바닥 좌표
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const TR = rng(11);   // 그림(텍스처)용

/* ---------- 재질 ---------- */
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...o });
function canvasTex(w, h, draw, repeat) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
function speckle(g, w, h, n, cols, s = 2) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(TR() * cols.length) | 0]; const r = 0.5 + TR() * s; g.fillRect(TR() * w, TR() * h, r, r); } }
function glassGrad(g, x, y, w, h, k = 0) {   // 하늘이 비친 유리
  const gr = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  const a = 108 + k * 26, b = 160 + k * 22;
  gr.addColorStop(0, "rgb(" + (a - 22) + "," + (a - 4) + "," + (a + 12) + ")");
  gr.addColorStop(1, "rgb(" + (b - 18) + "," + (b - 2) + "," + (b + 10) + ")");
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
const cache = {};
const once = (key, make) => cache[key] || (cache[key] = make());

/* 아파트 앞면: 층마다 슬래브 · 발코니 난간 · 유리창, 1층은 필로티 로비 */
const aptFace = (cols, floors) => once("apt" + cols + "x" + floors, () => canvasTex(cols * 44, floors * 30, (g, w, h) => {
  g.fillStyle = "#EAE8E3"; g.fillRect(0, 0, w, h);
  for (let r = 0; r < floors; r++) {
    const y = r * 30;
    if (r === floors - 1) {   // 1층
      g.fillStyle = "#3D464E"; g.fillRect(0, y + 4, w, 26);
      for (let c = 0; c <= cols; c++) { g.fillStyle = "#D9D6D0"; g.fillRect(c * 44 - 3, y + 4, 6, 26); }
      continue;
    }
    g.fillStyle = "#D2CFC8"; g.fillRect(0, y, w, 3);
    for (let c = 0; c < cols; c++) {
      const x = c * 44;
      glassGrad(g, x + 5, y + 7, 34, 17, TR() * 0.5);
      if (TR() < 0.25) { g.fillStyle = "rgba(236,226,206,.75)"; g.fillRect(x + 5 + (TR() < 0.5 ? 0 : 17), y + 7, 17, 17); }
      g.fillStyle = "#56616B"; g.fillRect(x + 21, y + 7, 2, 17);
      g.fillStyle = "rgba(255,255,255,.9)"; g.fillRect(x + 3, y + 20, 38, 2);
      g.fillStyle = "rgba(0,0,0,.08)"; g.fillRect(x + 3, y + 22, 38, 2);
    }
  }
  speckle(g, w, h, w * h / 40, ["rgba(0,0,0,.035)", "rgba(255,255,255,.05)"], 1.5);
}));
const aptSide = (floors) => once("aptS" + floors, () => canvasTex(64, floors * 30, (g, w, h) => {
  g.fillStyle = "#E2DFD9"; g.fillRect(0, 0, w, h);
  g.fillStyle = "#D3D0C9"; g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
  for (let r = 0; r < floors - 1; r++) { glassGrad(g, 26, r * 30 + 9, 12, 13, 0.2); g.fillStyle = "#CFCBC4"; g.fillRect(0, r * 30, w, 2); }
  g.fillStyle = "#3D464E"; g.fillRect(14, h - 26, 36, 26);
}));
/* 유리 커튼월 오피스 */
const curtain = (cols, rows) => once("cw" + cols + "x" + rows, () => canvasTex(cols * 28, rows * 34, (g, w, h) => {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) glassGrad(g, c * 28, r * 34, 28, 34, 0.15 + TR() * 0.6);
  const sky = g.createLinearGradient(0, 0, w, h); sky.addColorStop(0, "rgba(255,255,255,.22)"); sky.addColorStop(0.45, "rgba(255,255,255,0)"); sky.addColorStop(0.7, "rgba(255,255,255,.12)"); sky.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  g.fillStyle = "#39424A";
  for (let c = 0; c <= cols; c++) g.fillRect(c * 28 - 1, 0, 2, h);
  for (let r = 0; r <= rows; r++) g.fillRect(0, r * 34 - 3, w, 6);
}));
/* 저층부: 석재 + 1층 상점 유리 */
const podium = () => once("pod", () => canvasTex(256, 96, (g, w, h) => {
  g.fillStyle = "#CDC7BC"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < 48; y += 12) { g.fillStyle = "rgba(0,0,0,.07)"; g.fillRect(0, y, w, 1); }
  for (let c = 0; c < 8; c++) glassGrad(g, c * 32 + 4, 10, 24, 26, 0.3);
  g.fillStyle = "#2F373E"; g.fillRect(0, 52, w, 44);
  for (let c = 0; c < 6; c++) { glassGrad(g, c * 43 + 4, 56, 36, 40, 0); g.fillStyle = "rgba(255,236,200,.25)"; g.fillRect(c * 43 + 6, 78, 32, 18); }
  g.fillStyle = "#1F252A"; g.fillRect(0, 48, w, 5);
  speckle(g, w, 48, 1500, ["rgba(0,0,0,.05)", "rgba(255,255,255,.08)"], 1.5);
}));
/* 빨간 벽돌 다세대(빌라) */
const brick = (cols, floors) => once("br" + cols + "x" + floors, () => canvasTex(cols * 40, floors * 36, (g, w, h) => {
  g.fillStyle = "#B9AA9A"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 5) for (let x = ((y / 5) % 2) * -6; x < w; x += 12) {
    const v = TR(); g.fillStyle = "rgb(" + (128 + v * 30 | 0) + "," + (70 + v * 16 | 0) + "," + (52 + v * 12 | 0) + ")"; g.fillRect(x + 1, y + 1, 10, 3.4);
  }
  for (let r = 0; r < floors; r++) for (let c = 0; c < cols; c++) {
    const x = c * 40 + 8, y = r * 36 + 8;
    g.fillStyle = "#EFEDE8"; g.fillRect(x - 2, y - 2, 28, 22);
    glassGrad(g, x, y, 24, 18, TR() * 0.4);
    g.fillStyle = "#EFEDE8"; g.fillRect(x + 11, y, 2, 18);
  }
  g.fillStyle = "#3A3F44"; g.fillRect(w / 2 - 10, h - 30, 20, 30);
}));
const stucco = () => once("st", () => canvasTex(128, 64, (g, w, h) => {
  g.fillStyle = "#E4DCCD"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 900, ["rgba(0,0,0,.05)", "rgba(255,255,255,.1)"], 1.5);
  [[14, 18], [74, 18]].forEach(([x, y]) => { g.fillStyle = "#F4F2EE"; g.fillRect(x - 2, y - 2, 40, 26); glassGrad(g, x, y, 36, 22, 0.3); g.fillStyle = "#F4F2EE"; g.fillRect(x + 17, y, 2, 22); });
}));
const roofTile = () => once("rt", () => canvasTex(64, 64, (g, w, h) => {
  g.fillStyle = "#4E545B"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 6) { g.fillStyle = "rgba(0,0,0,.22)"; g.fillRect(0, y, w, 1.5); g.fillStyle = "rgba(255,255,255,.06)"; g.fillRect(0, y + 1.5, w, 1); }
}, true));
const dirt = () => once("dirt", () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#A68A66"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 9000, ["#977B58", "#B29673", "#8C7150", "#BBA07C"], 2.5);
  g.strokeStyle = "rgba(80,60,40,.18)"; g.lineWidth = 5;
  for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, 40 + i * 60); g.bezierCurveTo(90, 10 + i * 60, 160, 90 + i * 50, 256, 60 + i * 55); g.stroke(); }
}));
const grass = () => once("grass", () => canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = "#8D9B78"; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { const x = TR() * w, y = TR() * h, r = 40 + TR() * 120, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, TR() < 0.5 ? "rgba(120,140,100,.35)" : "rgba(170,175,140,.3)"); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
  speckle(g, w, h, 60000, ["#86956F", "#9DAA88", "#7E8D68", "#A7B292", "#8C9A77"], 2);
}));
const asphaltTex = () => once("asp", () => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = "#4A4D52"; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 14000, ["#404348", "#55585D", "#5D6065", "#3C3F43"], 1.6);
}, true));
function blobTex() {   // 건물 · 나무 밑 접지 그림자(가짜 AO)
  return once("blob", () => canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,1)"); r.addColorStop(0.5, "rgba(0,0,0,.55)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }));
}
const latticeTex = () => once("lat", () => { const t = canvasTex(64, 64, (g) => {
  g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
  g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 64); g.moveTo(64, 0); g.lineTo(0, 64); g.stroke();
}, true); t.colorSpace = THREE.NoColorSpace; return t; });

/* ---------- 모양 ---------- */
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; return m;
}
function prism(w, h, d, mat) {   // 박공지붕
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
}
function blob(w, d, op = 0.32) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex(), color: 0x1d1a14, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1; return m;
}
/* 길을 따라 놓이는 띠(옆 a ~ b 사이, 높이 h): 프레네 틀은 굽이마다 뒤집히므로 직접 만든다 */
function band(curve, a, b, y0, h, n, mat) {
  const pts = curve.getSpacedPoints(n), pos = [], nor = [], uv = [], idx = [];
  const side = pts.map((p, i) => {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(p1, p0).setY(0).normalize();
    return new THREE.Vector3(-t.z, 0, t.x);
  });
  const len = curve.getLength();
  function strip(fn) {
    const start = pos.length / 3;
    pts.forEach((p, i) => { const [v0, n0, v1, n1] = fn(i); pos.push(...v0, ...v1); nor.push(...n0, ...n1); uv.push(i / n * len / 2, 0, i / n * len / 2, (b - a) / 2); });
    for (let i = 0; i < pts.length - 1; i++) { const s = start + i * 2; idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2); }
  }
  const top = y0 + h;
  const P = (i, k, y) => [pts[i].x + side[i].x * k, y, pts[i].z + side[i].z * k];
  strip((i) => [P(i, a, top), [0, 1, 0], P(i, b, top), [0, 1, 0]]);
  if (h > 0.001) {
    strip((i) => [P(i, a, top), side[i].clone().negate().toArray(), P(i, a, y0), side[i].clone().negate().toArray()]);
    strip((i) => [P(i, b, y0), side[i].toArray(), P(i, b, top), side[i].toArray()]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  mat.side = THREE.DoubleSide;   // 옆면은 굽이에 따라 안팎이 바뀐다
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
}

/* ---------- 건물들 ---------- */
const M = {};   // 같이 쓰는 재질
function mats() {
  Object.assign(M, {
    roof: std(0x9fa1a2, { roughness: 0.9 }), parapet: std(0xd6d3cd), core: std(0xc9c6bf),
    metal: std(0x8d9399, { metalness: 0.6, roughness: 0.35 }), dark: std(0x2d3238, { roughness: 0.5 }),
    concrete: std(0xbdbab3, { roughness: 0.95 }), slab: std(0xc9c6c0, { roughness: 0.9 }),
    pad: std(0xcdcac3, { roughness: 0.95 }), crane: std(0xe0ad1f, { roughness: 0.5, metalness: 0.2 }),
    craneLat: std(0xe0ad1f, { roughness: 0.5, metalness: 0.2, alphaMap: latticeTex(), alphaTest: 0.5, side: THREE.DoubleSide }),
    net: std(0x4f6e58, { roughness: 0.9, transparent: true, opacity: 0.72 }),
    trunk: std(0x5a4636, { roughness: 0.9 }),
    leaf: [0x5f7a4a, 0x6e8852, 0x52693f, 0x7a8f5a].map((c) => std(c, { roughness: 0.95 })),
    pine: std(0x3f5a3c, { roughness: 0.95 })
  });
}
function tower(w, d, h, floors) {
  const g = new THREE.Group(), face = std(0xffffff, { map: aptFace(3, floors), roughness: 0.55 }), side = std(0xffffff, { map: aptSide(floors) });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, M.roof, M.roof, face, face]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  g.add(box(w + 0.04, 0.12, d + 0.04, M.parapet, 0, h, 0));
  g.add(box(w * 0.34, 0.42, d * 0.5, M.core, -w * 0.15, h, 0));   // 엘리베이터 기계실
  g.add(box(0.16, 0.2, 0.16, M.metal, w * 0.3, h, d * 0.2));
  g.add(blob(w * 2.1, d * 2.3, 0.38));
  return g;
}
function officeBlock() {
  const g = new THREE.Group();
  const pod = std(0xffffff, { map: podium(), roughness: 0.6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.95, 2.0), [pod, pod, M.roof, M.roof, pod, pod]);
  base.position.y = 0.475; base.castShadow = base.receiveShadow = true; g.add(base);
  g.add(box(2.75, 0.06, 2.15, M.dark, 0, 0.36, 0));   // 1층 캐노피
  const glass = std(0xffffff, { map: curtain(7, 7), roughness: 0.12, metalness: 0.45, envMapIntensity: 1.4 });
  const glassS = std(0xffffff, { map: curtain(5, 7), roughness: 0.12, metalness: 0.45, envMapIntensity: 1.4 });
  const tw = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.55, 1.55), [glassS, glassS, M.roof, M.roof, glass, glass]);
  tw.position.y = 0.95 + 1.275; tw.castShadow = tw.receiveShadow = true; g.add(tw);
  g.add(box(2.16, 0.1, 1.61, M.dark, 0, 3.5, 0));
  g.add(box(0.8, 0.32, 0.6, M.core, -0.35, 3.6, 0.1));
  for (let i = 0; i < 3; i++) g.add(box(0.22, 0.18, 0.22, M.metal, 0.35 + i * 0.27, 3.6, -0.35));
  g.add(blob(5.0, 4.0, 0.34));
  return g;
}
function villa(w, d, floors) {
  const g = new THREE.Group(), b = std(0xffffff, { map: brick(2, floors), roughness: 0.9 }), bs = std(0xffffff, { map: brick(2, floors), roughness: 0.9 });
  const h = floors * 0.34;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [bs, bs, M.roof, M.roof, b, b]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  g.add(box(w + 0.04, 0.06, d + 0.04, M.parapet, 0, h, 0));
  g.add(box(0.22, 0.14, 0.22, M.metal, w * 0.25, h + 0.06, -d * 0.2));
  return g;
}
function house(w, d, h, roofH) {
  const g = new THREE.Group(), s = std(0xffffff, { map: stucco() });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [s, s, M.roof, M.roof, s, s]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  const tile = roofTile().clone(); tile.needsUpdate = true; tile.repeat.set(2, 1);
  const roof = prism(w + 0.18, roofH, d + 0.2, std(0xffffff, { map: tile, roughness: 0.75 })); roof.position.y = h; g.add(roof);
  g.add(box(0.12, 0.3, 0.12, std(0x8b8580), w * 0.22, h + roofH * 0.3, -d * 0.2));
  return g;
}
function landPlot(R) {
  const g = new THREE.Group();
  const plot = box(3.1, 0.05, 2.4, std(0xffffff, { map: dirt(), roughness: 1 }), 0, 0, 0); plot.castShadow = false; g.add(plot);
  const white = std(0xf2f2ef), red = std(0xc9433a);
  const corners = [[-1.5, -1.15], [1.5, -1.15], [1.5, 1.15], [-1.5, 1.15]];
  corners.forEach(([x, z]) => { g.add(box(0.05, 0.4, 0.05, white, x, 0.05, z)); g.add(box(0.055, 0.1, 0.055, red, x, 0.4, z)); });
  for (let i = 0; i < 4; i++) {   // 측량 줄
    const [x0, z0] = corners[i], [x1, z1] = corners[(i + 1) % 4], L = Math.hypot(x1 - x0, z1 - z0);
    const rope = new THREE.Mesh(new THREE.BoxGeometry(L, 0.012, 0.012), white);
    rope.position.set((x0 + x1) / 2, 0.36, (z0 + z1) / 2); rope.rotation.y = -Math.atan2(z1 - z0, x1 - x0); g.add(rope);
  }
  for (let i = 0; i < 5; i++) { const t = (i + 1) / 6; g.add(box(0.03, 0.16, 0.03, white, -1.5 + 3 * t, 0.05, -1.15)); }
  const sign = new THREE.Group();   // 안내판
  sign.add(box(0.05, 0.7, 0.05, M.dark, -0.28, 0, 0)); sign.add(box(0.05, 0.7, 0.05, M.dark, 0.28, 0, 0));
  sign.add(box(0.72, 0.4, 0.04, std(0xf4f3ef), 0, 0.5, 0));
  sign.add(box(0.72, 0.08, 0.045, std(0x2f4f7a), 0, 0.82, 0));
  sign.position.set(0.7, 0.05, 0.6); sign.rotation.y = 0.5; g.add(sign);
  for (let i = 0; i < 9; i++) {   // 풀
    const t = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 + R() * 0.08, 0), M.leaf[(R() * 4) | 0]);
    t.position.set(-1.3 + R() * 2.6, 0.08, -1.0 + R() * 2.0); t.scale.y = 0.6; t.castShadow = true; g.add(t);
  }
  return g;
}
function redevelopment(R) {
  const g = new THREE.Group();
  const site = box(3.3, 0.04, 2.9, std(0xffffff, { map: dirt(), roughness: 1 }), 0.1, 0, 0.05); site.castShadow = false; g.add(site);
  /* 짓고 있는 골조: 슬래브 + 기둥, 위 두 층은 덜 지어짐 */
  const fr = new THREE.Group(), floors = 7, fh = 0.36, w = 1.25, d = 1.05;
  for (let f = 0; f < floors; f++) {
    const y = f * fh;
    if (f < floors - 1) fr.add(box(w, 0.06, d, M.slab, 0, y + fh - 0.06, 0));
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]].forEach(([a, b]) => { if (f < floors - 1 || (a + b) % 2 === 0) fr.add(box(0.08, fh - 0.06, 0.08, M.concrete, a * (w / 2 - 0.06), y, b * (d / 2 - 0.06))); });
  }
  fr.add(box(0.42, floors * fh + 0.1, 0.42, M.concrete, 0.25, 0, 0.1));   // 코어
  const net = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.12, fh * 4), M.net);   // 안전망
  net.position.set(0, fh * 2, d / 2 + 0.07); fr.add(net);
  const net2 = net.clone(); net2.rotation.y = Math.PI / 2; net2.position.set(w / 2 + 0.07, fh * 2, 0); net2.scale.x = (d + 0.12) / (w + 0.12); fr.add(net2);
  fr.position.set(-0.65, 0.04, -0.4); g.add(fr);
  fr.add(blob(w * 2, d * 2.2, 0.3));
  /* 철거 전 낡은 건물 */
  const old = box(0.95, 0.7, 0.8, std(0xffffff, { map: brick(2, 2), roughness: 0.95 }), 0.85, 0.04, 0.75); g.add(old);
  g.add(box(0.6, 0.12, 0.4, std(0x8f8a82), -0.1, 0.04, 0.95));   // 자재 더미
  /* 타워크레인(격자 기둥) */
  const crane = new THREE.Group(), H = 4.9;
  crane.add(box(0.24, H, 0.24, M.craneLat, 0, 0, 0));
  crane.add(box(0.5, 0.1, 0.5, M.concrete, 0, 0, 0));
  const jib = new THREE.Group();
  const arm = box(3.6, 0.18, 0.18, M.craneLat, 0.95, 0, 0); jib.add(arm);
  jib.add(box(1.1, 0.14, 0.18, M.craneLat, -0.85, 0, 0));
  jib.add(box(0.36, 0.3, 0.3, M.concrete, -1.25, -0.08, 0));   // 균형추
  jib.add(box(0.28, 0.26, 0.26, std(0xf1efe9), 0.05, -0.3, 0.22));   // 조종실
  const apex = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 4), M.crane); apex.position.y = 0.5; apex.rotation.y = Math.PI / 4; jib.add(apex);
  jib.add(box(0.12, 0.08, 0.22, M.dark, 1.9, -0.08, 0));   // 트롤리
  jib.add(box(0.012, 1.6, 0.012, M.dark, 1.9, -1.68, 0));
  jib.add(box(0.36, 0.08, 0.2, std(0x7c8086, { metalness: 0.4 }), 1.9, -1.78, 0));
  jib.position.y = H; crane.add(jib);
  crane.position.set(1.05, 0.04, -0.75); g.add(crane);
  /* 가설 울타리 */
  const fence = std(0xf0f0ec, { roughness: 0.7 }), stripe = std(0x2f5d8c);
  [[0.1, -1.4, 3.3, 0], [0.1, 1.5, 3.3, 0], [-1.55, 0.05, 2.9, 1], [1.75, 0.05, 2.9, 1]].forEach(([x, z, L, r]) => {
    const f = new THREE.Group(); f.add(box(L, 0.22, 0.03, fence, 0, 0, 0)); f.add(box(L, 0.04, 0.035, stripe, 0, 0.15, 0));
    f.position.set(x, 0.04, z); f.rotation.y = r * Math.PI / 2; g.add(f);
  });
  g.userData.jib = jib;
  return g;
}
const crownGeo = (() => { const gg = new THREE.IcosahedronGeometry(1, 2), p = gg.attributes.position, R = rng(5); for (let i = 0; i < p.count; i++) { const k = 0.88 + R() * 0.24; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } gg.computeVertexNormals(); return gg; })();
function tree(R) {
  const g = new THREE.Group(), crown = new THREE.Group();
  if (R() < 0.25) {   // 침엽수
    g.add(box(0.05, 0.25, 0.05, M.trunk, 0, 0, 0));
    [[0.34, 0.55, 0.42], [0.26, 0.45, 0.72]].forEach(([r, h, y]) => { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), M.pine); c.position.y = y; c.castShadow = true; crown.add(c); });
  } else {
    g.add(box(0.05, 0.42, 0.05, M.trunk, 0, 0, 0));
    const mat = M.leaf[(R() * 4) | 0];
    for (let i = 0; i < 4; i++) {
      const s = 0.2 + R() * 0.1, c = new THREE.Mesh(crownGeo, mat);
      c.scale.set(s, s * 0.9, s); c.position.set((R() - 0.5) * 0.26, 0.62 + R() * 0.18, (R() - 0.5) * 0.26);
      c.castShadow = true; crown.add(c);
    }
  }
  g.add(crown); g.add(blob(0.9, 0.9, 0.3));
  g.userData.top = crown; g.userData.ph = R() * 6;
  return g;
}
function lamp() {
  const g = new THREE.Group();
  g.add(box(0.035, 0.95, 0.035, M.dark, 0, 0, 0));
  g.add(box(0.26, 0.025, 0.03, M.dark, 0.12, 0.93, 0));
  g.add(box(0.11, 0.03, 0.06, std(0xe9eef2, { emissive: 0xfff2d8, emissiveIntensity: 0.25 }), 0.24, 0.9, 0));
  return g;
}
function car(color) {
  const c = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.1 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.15, 0.3, 2, 0.05), paint); body.position.y = 0.11; body.castShadow = true; c.add(body);
  const cab = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.13, 0.26, 2, 0.05), new THREE.MeshPhysicalMaterial({ color: 0x1c232a, metalness: 0.4, roughness: 0.08, clearcoat: 1 }));
  cab.position.set(-0.03, 0.22, 0); cab.castShadow = true; c.add(cab);
  const wheel = std(0x18191b, { roughness: 0.7 }), wg = new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14);
  [[0.19, 0.14], [-0.19, 0.14], [0.19, -0.14], [-0.19, -0.14]].forEach(([x, z]) => { const w = new THREE.Mesh(wg, wheel); w.rotation.x = Math.PI / 2; w.position.set(x, 0.06, z); c.add(w); });
  c.add(blob(0.9, 0.5, 0.35));
  return c;
}
/* 조사 드론: 흑연색 몸체 · 네 프로펠러 · 아래 카메라 · 상태 불빛 */
function drone() {
  const g = new THREE.Group(), body = new THREE.Group();
  const shell = std(0x33373d, { roughness: 0.35, metalness: 0.3 }), light = std(0xdfe2e6, { roughness: 0.4 });
  const core = new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.12, 0.62, 3, 0.05), shell); core.castShadow = true; body.add(core);
  const lid = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.06, 0.44, 3, 0.03), light); lid.position.y = 0.08; body.add(lid);
  const rotors = [];
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz]) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.48), shell);
    arm.position.set(sx * 0.3, 0.02, sz * 0.32); arm.rotation.y = sx * sz * 0.75; arm.castShadow = true; body.add(arm);
    const mot = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.08, 16), shell); mot.position.set(sx * 0.48, 0.05, sz * 0.5); body.add(mot);
    const r = new THREE.Group(); r.position.set(sx * 0.48, 0.1, sz * 0.5);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), new THREE.MeshBasicMaterial({ color: 0x1d2024, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide }));
    disc.rotation.x = -Math.PI / 2; r.add(disc);
    r.add(box(0.52, 0.008, 0.04, shell, 0, 0, 0));
    body.add(r); rotors.push(r);
  });
  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), std(0x1b1e22, { roughness: 0.2, metalness: 0.5 })); gimbal.position.set(0, -0.09, 0.2); body.add(gimbal);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: SCAN })); led.position.set(0, 0.0, -0.32); body.add(led);
  g.add(body); g.scale.setScalar(1.35);
  Object.assign(g.userData, { body, rotors, led });
  return g;
}

/* ---------- 붙이기 ---------- */
export function start(host) {
  const stage = host.querySelector(".district-stage"), still = host.querySelector(".district-still");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = "district-canvas"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", still ? still.alt : "");
  mats();

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.75;
  scene.add(new THREE.HemisphereLight(0xe8eef3, 0x7d7868, 0.85));
  const sun = new THREE.DirectionalLight(0xfff3e0, 2.9);
  sun.position.set(-8, 17, 7); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 3; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 });
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdbe6f0, 0.45); fill.position.set(9, 6, -6); scene.add(fill);

  const R = rng(7);
  const world = new THREE.Group(); scene.add(world);

  /* 받침: 잔디 윗면 · 짙은 석재 옆면 · 가는 황동 띠(건축 모형 받침대처럼) */
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.55, 160), [std(0x2f3135, { roughness: 0.55 }), std(0xffffff, { map: grass(), roughness: 1 }), std(0x2a2c30)]);
  disc.position.y = -0.275; disc.receiveShadow = true; world.add(disc);
  const brass = new THREE.Mesh(new THREE.CylinderGeometry(10.02, 10.02, 0.05, 160, 1, true), std(0xa9874a, { metalness: 0.85, roughness: 0.3 }));
  brass.position.y = -0.08; world.add(brass);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(10.3, 10.4, 0.42, 160), std(0x232528, { roughness: 0.5 }));
  plinth.position.y = -0.76; world.add(plinth);

  /* 길: 아스팔트 · 보도 · 차선 · 횡단보도 */
  const curve = new THREE.CatmullRomCurve3(ROAD.map(([s, d]) => { const [x, z] = xz(s, d); return new THREE.Vector3(x, 0, z); }), false, "centripetal");
  const N = 600, samples = curve.getSpacedPoints(N), len = curve.getLength();
  const asp = asphaltTex(); asp.repeat.set(1, 1);
  world.add(band(curve, -0.78, 0.78, 0, 0.03, N, std(0xffffff, { map: asp, roughness: 0.92 })));
  const walk = std(0xd3d0c9, { roughness: 0.9 });
  world.add(band(curve, 0.78, 1.2, 0, 0.065, N, walk)); world.add(band(curve, -1.2, -0.78, 0, 0.065, N, walk));
  const paint = std(0xf4f4f0, { roughness: 0.6 });
  world.add(band(curve, 0.64, 0.68, 0.031, 0, N, paint)); world.add(band(curve, -0.68, -0.64, 0.031, 0, N, paint));
  const cross = [0.22, 0.5, 0.79];
  const dashG = new THREE.BoxGeometry(0.34, 0.004, 0.05);
  for (let L = 0.5; L < len - 0.3; L += 0.7) {
    const u = L / len; if (cross.some((c) => Math.abs(c - u) < 0.025)) continue;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const m = new THREE.Mesh(dashG, paint); m.position.set(p.x, 0.032, p.z); m.rotation.y = Math.atan2(-t.z, t.x); world.add(m);
  }
  const zebra = new THREE.BoxGeometry(0.42, 0.004, 0.1);
  cross.forEach((u) => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u), sx = -t.z, sz = t.x;
    for (let k = -2.5; k <= 2.5; k++) { const m = new THREE.Mesh(zebra, paint); m.position.set(p.x + sx * k * 0.22, 0.032, p.z + sz * k * 0.22); m.rotation.y = Math.atan2(-t.z, t.x); world.add(m); }
  });

  const nearest = (x, z, from = 0) => { let bi = 0, bd = 1e9; samples.forEach((p, i) => { if (i / N < from) return; const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; bi = i; } }); return { u: bi / N, dist: Math.sqrt(bd) }; };   // 길 순서를 지키려고 앞 물건 뒤에서만 찾는다

  /* 물건 */
  const lots = [];
  const build = {
    apt: () => {
      const g = new THREE.Group();
      g.add(box(4.6, 0.04, 2.1, M.pad, 0.1, 0, -0.1));
      [[-1.2, 0, 4.2, 14], [0.15, -0.25, 5.0, 17], [1.45, 0.05, 3.7, 12]].forEach(([x, z, h, f]) => { const t = tower(1.1, 0.95, h, f); t.position.set(x, 0.04, z); g.add(t); });
      return g;
    },
    house: () => {
      const g = new THREE.Group();
      g.add(box(3.3, 0.04, 2.7, M.pad, 0, 0, 0.05));
      const v1 = villa(1.0, 0.85, 4); v1.position.set(-0.85, 0.04, -0.55); g.add(v1);
      const v2 = villa(0.95, 0.8, 3); v2.position.set(0.55, 0.04, -0.6); g.add(v2);
      [[-0.55, 0.8, 0.05], [0.95, 0.65, -0.08]].forEach(([x, z, r]) => { const h = house(0.9, 0.75, 0.55, 0.42); h.position.set(x, 0.04, z); h.rotation.y = r; g.add(h); });
      g.add(blob(3.6, 3.0, 0.28));
      return g;
    },
    land: () => landPlot(R),
    shop: () => { const g = officeBlock(); g.add(box(3.2, 0.04, 2.6, M.pad, 0, -0.04, 0)); g.children.forEach((c) => { if (c.position.y >= 0) c.position.y += 0.04; }); return g; },
    redev: () => redevelopment(R)
  };
  const ringGeo = new THREE.RingGeometry(1.2, 1.28, 72);
  STOPS.forEach((o, i) => {
    const [x, z] = xz(o.at[0], o.at[1]);
    const g = build[o.kind]();
    const lb = new THREE.Box3().setFromObject(g);   // 돌리기 전 크기(스캔 면을 건물 바닥에 맞춘다)
    if (o.kind === "redev") { lb.min.x = -1.5; lb.max.x = 1.5; lb.min.z = -1.4; lb.max.z = 1.6; }
    g.position.set(x, 0, z); g.rotation.y = o.kind === "land" ? -Math.PI / 4 : o.kind === "shop" ? Math.PI / 4 : 0; world.add(g);
    const bb = new THREE.Box3().setFromObject(g);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: TONE[o.tone], transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.08, z); world.add(ring);
    /* 스캔: 드론에서 내려오는 빛 원뿔 + 건물을 위에서 아래로 훑는 면 */
    const sx = (lb.max.x - lb.min.x) * 0.5 + 0.08, sz = (lb.max.z - lb.min.z) * 0.5 + 0.08;
    const plane = new THREE.Group();
    const pm = new THREE.Mesh(new THREE.PlaneGeometry(sx * 2, sz * 2), new THREE.MeshBasicMaterial({ color: SCAN, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    pm.rotation.x = -Math.PI / 2; plane.add(pm);
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(sx * 2, sz * 2)), new THREE.LineBasicMaterial({ color: SCAN, transparent: true, opacity: 0 }));
    edge.rotation.x = -Math.PI / 2; plane.add(edge);
    plane.position.set((lb.max.x + lb.min.x) / 2, 0, (lb.max.z + lb.min.z) / 2); g.add(plane);
    lots.push({ g, x, z, top: bb.max.y, ring, plane, pm, edge, r: Math.hypot(sx, sz) * 0.8, u: nearest(x, z, i ? lots[i - 1].u + 0.02 : 0).u });
  });
  /* 높이: 재개발은 크레인 끝까지 재면 드론이 너무 높이 뜬다 → 골조 높이로 */
  lots[2].top = 2.7;

  /* 나무 · 가로등 */
  const trees = [];
  const freeAt = (x, z, gap = 2.6) => Math.hypot(x, z) < 9.3 && nearest(x, z).dist > 1.5 && lots.every((l) => Math.hypot(l.x - x, l.z - z) > gap);
  let tries = 0;
  while (trees.length < 46 && tries++ < 4000) {
    const a = R() * Math.PI * 2, r = 1.5 + R() * 7.9, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!freeAt(x, z) || trees.some((t) => Math.hypot(t.position.x - x, t.position.z - z) < 0.7)) continue;
    const t = tree(R); t.position.set(x, 0, z); t.scale.setScalar(0.85 + R() * 0.45); t.rotation.y = R() * 6; world.add(t); trees.push(t);
  }
  for (let L = 1.2, k = 0; L < len - 0.5; L += 2.3, k++) {
    const u = L / len, p = curve.getPointAt(u), t = curve.getTangentAt(u), side = k % 2 ? 1 : -1;
    const x = p.x - t.z * 1.08 * side, z = p.z + t.x * 1.08 * side;
    if (Math.hypot(x, z) > 9.5 || lots.some((l) => Math.hypot(l.x - x, l.z - z) < 1.7)) continue;
    const l = lamp(); l.position.set(x, 0.065, z); l.rotation.y = Math.atan2(-t.x * side, -t.z * side) + Math.PI / 2; world.add(l);
  }

  /* 차 */
  const cars = [0xeeeeec, 0x1f2124, 0xa9adb2, 0x2c3e5a].map((col, i) => {
    const c = car(col); c.userData.off = i % 2 ? 0.34 : -0.34; c.userData.ph = i * 0.27; world.add(c); return c;
  });

  /* 드론 · 스캔 원뿔 · 그림자 */
  const dr = drone(); world.add(dr);
  const coneGeo = new THREE.ConeGeometry(1, 1, 48, 1, true); coneGeo.translate(0, -0.5, 0);
  const cone = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: SCAN, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  world.add(cone);
  const drShadow = blob(1.6, 1.6, 0.25); world.add(drShadow);

  /* ---------- 카메라 ---------- */
  const camera = new THREE.PerspectiveCamera(24, 1.25, 1, 140);
  const target = new THREE.Vector3(0, 1.1, 0.4), look = new THREE.Vector3();

  /* ---------- 글 표지(HTML: 한글이 또렷하게) ---------- */
  const chip = document.createElement("div"); chip.className = "district-chip"; chip.setAttribute("aria-hidden", "true"); chip.innerHTML = "<b></b><span></span><em></em>";
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "district-toggle";
  btn.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true"><path class="i-pause" d="M5.5 3.5v9M10.5 3.5v9"/><path class="i-play" d="m5.5 3.5 7 4.5-7 4.5Z"/></svg>';
  const tagBox = document.createElement("div"); tagBox.className = "d3-tags"; tagBox.setAttribute("aria-hidden", "true");
  const tags = STOPS.map((o) => { const t = document.createElement("span"); t.className = "d3-tag is-" + o.tone; t.innerHTML = "<i>" + o.mark + "</i>" + o.name; tagBox.appendChild(t); return t; });
  stage.appendChild(cv); stage.appendChild(tagBox);
  host.insertBefore(chip, stage.nextSibling); host.querySelector("figcaption").prepend(btn);
  host.classList.add("is-live", "is-3d");

  /* ---------- 시간에 따른 모습 ---------- */
  const tmp = new THREE.Vector3(), q1 = new THREE.Vector3(), q2 = new THREE.Vector3();
  const hoverPoint = (i, out) => out.set(lots[i].x, lots[i].top + 1.35, lots[i].z);
  function roadPoint(u, out) { curve.getPointAt(clamp(u, 0, 1), out); return out.setY(FLY); }
  /* 드론 자리(시간 → 위치): 길을 따라 날다 → 건물 위로 올라가 → 멈춰 스캔 */
  function dronePos(t, out) {
    const u = t - INTRO, endT = STOPS.length * STEP;
    if (u < 0) return roadPoint(0, out);
    if (u >= endT) return hoverPoint(STOPS.length - 1, out);
    const i = clamp(Math.floor(u / STEP), 0, STOPS.length - 1), k = u - i * STEP;
    const fromU = i === 0 ? 0 : lots[i - 1].u, toU = lots[i].u;
    const go = inOut(seg(k, i ? 0.45 : 0, 1.5)), up = inOut(seg(k, 1.1, 1.75));
    roadPoint(mix(fromU, toU, go), out);
    if (i && k < 0.45) hoverPoint(i - 1, out).lerp(roadPoint(fromU, q2), inOut(k / 0.45));   // 앞 건물에서 길로 내려온다
    out.lerp(hoverPoint(i, q2), up);
    return out;
  }
  let shown = -1, W = 0, H = 0;

  function pose(clock) {
    const t = clock % LOOP, u = t - INTRO, endT = STOPS.length * STEP;
    const i = clamp(Math.floor(u / STEP), 0, STOPS.length - 1), k = u - i * STEP;
    const fade = 1 - seg(t, LOOP - FADE, LOOP);
    const p = dronePos(t, tmp).clone(), prev = dronePos(Math.max(0, t - 0.08), q1);
    p.y += Math.sin(clock * 1.9) * 0.05;
    dr.position.copy(p);
    const vx = p.x - prev.x, vz = p.z - prev.z, sp = Math.hypot(vx, vz);
    if (sp > 0.002) dr.rotation.y = Math.atan2(vx, vz) + Math.PI;
    dr.userData.body.rotation.x = -clamp(sp * 1.6, 0, 0.28);   // 앞으로 기울며 난다
    dr.userData.rotors.forEach((r, j) => { r.rotation.y = clock * (j % 2 ? 38 : -38); });
    const appear = seg(t, 0.1, 0.8) * fade;
    dr.scale.setScalar(1.35 * Math.max(0.001, inOut(appear)));
    drShadow.position.set(p.x + 0.5, 0.075, p.z + 0.3); drShadow.material.opacity = 0.22 * appear * clamp(2 / p.y, 0.35, 1);

    /* 스캔: 원뿔 빛이 내려오고, 면이 건물을 위에서 아래로 훑는다 */
    const scanning = u >= 0 && u < endT ? Math.sin(Math.PI * seg(k, 1.55, 2.85)) : 0;
    const L = lots[u >= 0 ? i : 0];
    const ch = Math.max(0.3, p.y - L.top * 0.15);
    cone.position.copy(p); cone.position.y -= 0.12; cone.scale.set(L.r, ch, L.r);
    cone.material.opacity = scanning * 0.16;
    lots.forEach((l, j) => {
      const on = j === i ? scanning : 0, sweep = seg(k, 1.7, 2.7);
      l.plane.position.y = mix(l.top + 0.05, 0.1, sweep);
      l.pm.material.opacity = on * 0.22; l.edge.material.opacity = on * 0.95;
    });
    dr.userData.led.material.color.set(scanning > 0.2 ? TONE[STOPS[i].tone] : SCAN);

    /* 물건마다: 확인 순간 바닥에 결과 색 원이 퍼진다 */
    lots.forEach((l, j) => {
      const at = j * STEP + 2.55, r = u - at;
      l.done = u >= 0 && r >= 0 ? fade : 0;
      const pulse = r >= 0 && r < 1.6 ? seg(r, 0, 1.6) : -1;
      l.ring.material.opacity = pulse >= 0 ? (1 - pulse) * 0.8 : 0;
      l.ring.scale.setScalar(pulse >= 0 ? 1 + pulse * 1.3 : 1);
    });

    /* 덤: 나무 흔들림 · 크레인 · 차 */
    trees.forEach((tr) => { tr.userData.top.rotation.z = Math.sin(clock * 1.1 + tr.userData.ph) * 0.025; });
    const jib = lots[2].g.userData.jib; if (jib) jib.rotation.y = Math.sin(clock * 0.25) * 0.8 + 0.4;
    cars.forEach((c) => {
      const qq = (clock * 0.03 + c.userData.ph) % 1, uu = c.userData.off > 0 ? 1 - qq : qq;
      const pp = curve.getPointAt(uu), tt = curve.getTangentAt(uu);
      c.position.set(pp.x - tt.z * c.userData.off, 0.03, pp.z + tt.x * c.userData.off);
      c.rotation.y = Math.atan2(-tt.z, tt.x) + (c.userData.off > 0 ? Math.PI : 0);
    });

    /* 카메라: 천천히 돌며 지금 보는 물건 쪽으로 조금 다가간다 */
    const focus = u >= 0 && u < endT ? Math.sin(Math.PI * seg(k, 0.6, STEP)) : 0;
    const fx = u >= 0 && u < endT ? lots[i].x : 0, fz = u >= 0 && u < endT ? lots[i].z : 0;
    look.set(mix(target.x, fx * 0.4, focus * 0.3), target.y, mix(target.z, fz * 0.4, focus * 0.3));
    const az = Math.PI / 4 + Math.sin(clock * 0.14) * 0.12, el = 0.66 + Math.sin(clock * 0.1) * 0.03;
    const dist = (W && W / H < 1.1 ? 54 : 50.5) - focus * 0.9;
    camera.position.set(look.x + Math.cos(el) * Math.sin(az) * dist, look.y + Math.sin(el) * dist, look.z + Math.cos(el) * Math.cos(az) * dist);
    camera.lookAt(look);

    return { i: u < 0 ? -1 : i, chip: u < 0 ? 0 : (u >= endT ? 1 : seg(k, 0.2, 0.7)) * fade, revealed: u >= 0 && k >= 2.55 || u >= endT };
  }

  function draw(clock) {
    if (!W) return;
    const s = pose(clock);
    renderer.render(scene, camera);
    /* 결과 표지: 건물 위 3D 자리를 화면 좌표로 옮긴다 */
    lots.forEach((l, j) => {
      tmp.set(l.x, l.top + 0.35, l.z).project(camera);
      const el = tags[j];
      el.style.transform = "translate(" + ((tmp.x + 1) / 2 * W).toFixed(1) + "px," + ((1 - tmp.y) / 2 * H).toFixed(1) + "px) translate(-50%,-100%) scale(" + (0.8 + 0.2 * l.done) + ")";
      el.style.opacity = l.done;
    });
    const idx = s.i < 0 ? 0 : s.i, o = STOPS[idx];
    if (shown !== idx) { shown = idx; chip.children[0].textContent = o.name; chip.children[1].textContent = o.check; chip.children[2].textContent = o.result; chip.children[2].className = "tag tag-" + TAG[o.tone]; }
    chip.children[2].style.visibility = s.revealed ? "visible" : "hidden";
    chip.style.opacity = s.chip; chip.style.transform = "translateY(" + ((1 - s.chip) * 8).toFixed(1) + "px)";
  }

  function size() {
    W = stage.clientWidth; H = stage.clientHeight || Math.round(W / 1.25);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    draw(clock);
  }

  let clock = 0, last = 0, raf = 0, seen = false;
  let playing = document.documentElement.dataset.motion !== "off" && !(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (!playing) clock = INTRO + STOPS.length * STEP + 1.2;   // 멈춘 채로 시작할 때는 다 확인한 모습
  function frame(now) { raf = 0; if (last) clock += Math.min(0.05, (now - last) / 1000); last = now; draw(clock); run(); }
  function run() { if (playing && seen && !document.hidden) { if (!raf) raf = requestAnimationFrame(frame); } else { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; } }
  function label() { btn.setAttribute("aria-label", playing ? "움직임 멈추기" : "움직임 재생"); btn.classList.toggle("is-paused", !playing); }
  btn.addEventListener("click", () => { playing = !playing; label(); run(); });
  document.addEventListener("visibilitychange", run);
  if (window.IntersectionObserver) new IntersectionObserver((e) => { seen = e[0].isIntersecting; run(); }, { threshold: 0.1 }).observe(host); else seen = true;
  if (window.ResizeObserver) new ResizeObserver(size).observe(stage); else window.addEventListener("resize", size);
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); playing = false; run(); });
  label(); size(); run();
  host.seek = (t) => { playing = false; label(); run(); clock = t; draw(clock); };   // 점검용
  host.loop = LOOP;
}

/* 스스로 시작: district.js 가 이 파일을 <script type="module"> 로 붙인다 */
const host = document.getElementById("district");
if (host && !host.classList.contains("is-live")) {
  try { start(host); } catch (e) {
    host.classList.remove("is-3d", "is-live");
    host.querySelectorAll(".district-canvas,.d3-tags,.district-chip,.district-toggle").forEach((n) => n.remove());
  }
}
