/* 동네 모형 3D 시뮬레이션 (상담 페이지 · 메인 #district)
   구불구불한 길을 따라 돋보기가 물건을 하나씩 들여다보고, 결과 표지가 건물 위에 붙는다.
   - 이 파일은 원본이다. 고친 뒤 tools/district3d 에서 `npm install && npm run build` →
     public/assets/js/district3d.js 가 다시 만들어진다(three.js 를 함께 묶는다).
   - district.js 가 WebGL 이 되는 브라우저에서만 이 파일을 부른다. 실패하면 예전 2D 그림으로 돌아간다.
   - 화면 밖 · 다른 탭에서는 그리지 않는다. '동작 줄이기' 설정이면 다 확인한 모습으로 멈춰 있다. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/* ---------- 색 (2D 그림과 같은 팔레트) ---------- */
const C = {
  ink: 0x93491f, gold: 0x9c6b1a, goldD: 0x7e5412, goldL: 0xb98a35, win: 0xc6a057,
  wall: 0xfffdf8, wallR: 0xfbe6cc, cream: 0xfff6e4, pink: 0xf8b4c6, pinkD: 0xf394a6,
  roof: 0x8a5a24, road: 0xecd6a4, roadSide: 0xb98a35, leaf: 0xe6dcae, soil: 0xe2cf9f
};
const TONE = { ok: "#1F9D66", warn: "#D9822B", bad: "#D8483B" };
const TAG = { ok: "verified", warn: "review", bad: "alert" };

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

/* ---------- 셈 ---------- */
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const out = (k) => 1 - Math.pow(1 - k, 3);
const back = (k) => { const c = 1.7; return k <= 0 ? 0 : 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
const mix = (a, b, k) => a + (b - a) * k;
const R2 = Math.SQRT1_2;
const xz = (s, d) => [(s + d) * R2, (d - s) * R2];   // 화면 좌표 → 바닥 좌표
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- 재질 ---------- */
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
function canvasTex(w, h, draw) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  draw(cv.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const winCache = {};
function windows(cols, rows, base = "#FFFDF8", win = "#C6A057") {   // 창문 줄무늬 벽
  const key = cols + "x" + rows + base + win;
  if (!winCache[key]) winCache[key] = canvasTex(cols * 32, rows * 32, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      g.fillStyle = win; g.fillRect(c * 32 + 8, r * 32 + 7, 16, 18);
      g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(c * 32 + 8, r * 32 + 7, 16, 4);
    }
  });
  return winCache[key];
}
const awningTex = () => canvasTex(128, 32, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? "#FFFDF8" : "#F394A6"; g.fillRect(i * 16, 0, 16, 32); } });
function glowTex() {
  return canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.55, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
}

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
/* 길처럼 평평한 띠: 프레네 틀은 굽이마다 뒤집히므로 직접 만든다 */
function ribbon(curve, width, height, n, mat, y0 = 0) {
  const pts = curve.getSpacedPoints(n), pos = [], nor = [], idx = [];
  const side = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = new THREE.Vector3().subVectors(b, a).setY(0).normalize();
    return new THREE.Vector3(-t.z, 0, t.x);
  });
  function strip(fn) {   // fn(i) → [v0, n0, v1, n1]
    const start = pos.length / 3;
    pts.forEach((p, i) => { const [v0, n0, v1, n1] = fn(i); pos.push(...v0, ...v1); nor.push(...n0, ...n1); });
    for (let i = 0; i < pts.length - 1; i++) { const a = start + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const hw = width / 2, top = y0 + height;
  const P = (i, k, y) => [pts[i].x + side[i].x * k, y, pts[i].z + side[i].z * k];
  strip((i) => [P(i, hw, top), [0, 1, 0], P(i, -hw, top), [0, 1, 0]]);
  strip((i) => [P(i, -hw, top), side[i].clone().negate().toArray(), P(i, -hw, y0), side[i].clone().negate().toArray()]);
  strip((i) => [P(i, hw, y0), side[i].toArray(), P(i, hw, top), side[i].toArray()]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; return m;
}

/* ---------- 건물들 ---------- */
function tower(w, d, h, floors) {
  const g = new THREE.Group(), face = std(0xffffff, { map: windows(3, floors), roughness: 0.6 });
  const plain = std(C.wall);
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [face, face, plain, plain, face, face]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  g.add(box(w + 0.12, 0.1, d + 0.12, std(C.goldL), 0, h, 0));
  g.add(box(w * 0.42, 0.42, d * 0.42, std(C.gold, { roughness: 0.4 }), 0, h + 0.1, 0));
  g.add(box(w + 0.3, 0.14, d + 0.3, std(C.wallR), 0, 0, 0));
  return g;
}
function house(w, d, h, roofH) {
  const g = new THREE.Group(), face = std(0xffffff, { map: windows(2, 1, "#FFFDF8", "#B98A35") });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [face, face, std(C.wall), std(C.wall), face, face]);
  body.position.y = h / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  const roof = prism(w + 0.3, roofH, d + 0.3, std(C.roof, { roughness: 0.7 })); roof.position.y = h; g.add(roof);
  g.add(box(0.18, 0.5, 0.18, std(C.wallR), w * 0.25, h + roofH * 0.35, -d * 0.2));
  return g;
}
function shopBlock() {
  const g = new THREE.Group();
  const face = std(0xffffff, { map: windows(4, 5) });
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.6, 1.7), [face, face, std(C.wall), std(C.wall), face, face]);
  body.position.y = 0.9 + 1.3; body.castShadow = body.receiveShadow = true; g.add(body);
  g.add(box(2.6, 0.9, 2.0, std(C.wall), 0, 0, 0));
  g.add(box(2.5, 0.1, 1.9, std(C.goldL), 0, 3.5, 0));
  g.add(box(0.9, 0.45, 0.7, std(C.gold, { roughness: 0.4 }), 0.3, 3.6, 0));
  const aw = std(0xffffff, { map: awningTex() });
  for (let k = 0; k < 4; k++) {   // 1층 가게 줄무늬 차양(네 면)
    const piv = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(k % 2 ? 2.0 : 2.6, 0.05, 0.5), aw);
    a.position.set(0, 0.95, (k % 2 ? 1.3 : 1.0) + 0.2); a.rotation.x = 0.4; a.castShadow = true;
    piv.rotation.y = k * Math.PI / 2; piv.add(a); g.add(piv);
  }
  return g;
}
function landPlot(R) {
  const g = new THREE.Group();
  const soil = canvasTex(128, 128, (c) => { c.fillStyle = "#E7D5A5"; c.fillRect(0, 0, 128, 128); c.strokeStyle = "rgba(156,107,26,.22)"; c.lineWidth = 3; for (let i = -128; i < 128; i += 14) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 128, 128); c.stroke(); } });
  const plot = box(3.1, 0.08, 2.4, std(0xffffff, { map: soil, roughness: 0.9 }), 0, 0, 0); g.add(plot);
  const post = std(C.goldD);
  for (let i = 0; i <= 6; i++) {
    const k = i / 6;
    g.add(box(0.07, 0.45, 0.07, post, -1.5 + 3 * k, 0.05, -1.15));
    g.add(box(0.07, 0.45, 0.07, post, -1.5 + 3 * k, 0.05, 1.15));
  }
  for (let i = 1; i < 4; i++) { g.add(box(0.07, 0.45, 0.07, post, -1.5, 0.05, -1.15 + i * 0.575)); g.add(box(0.07, 0.45, 0.07, post, 1.5, 0.05, -1.15 + i * 0.575)); }
  const rail = std(C.gold);
  g.add(box(3.05, 0.05, 0.05, rail, 0, 0.42, -1.15)); g.add(box(3.05, 0.05, 0.05, rail, 0, 0.42, 1.15));
  g.add(box(0.05, 0.05, 2.35, rail, -1.5, 0.42, 0)); g.add(box(0.05, 0.05, 2.35, rail, 1.5, 0.42, 0));
  const sign = new THREE.Group();   // 매물 표지판
  sign.add(box(0.08, 0.9, 0.08, post, 0, 0, 0));
  sign.add(box(0.75, 0.45, 0.06, std(C.cream), 0, 0.7, 0));
  sign.add(box(0.55, 0.08, 0.07, std(C.pinkD), 0, 0.92, 0));
  sign.position.set(0.6, 0.08, 0.2); sign.rotation.y = 0.6; g.add(sign);
  for (let i = 0; i < 6; i++) {   // 풀 포기
    const t = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 5), std(0xc9c08a, { flatShading: true }));
    t.position.set(-1.1 + R() * 2.2, 0.22, -0.8 + R() * 1.6); t.castShadow = true; g.add(t);
  }
  return g;
}
function redevelopment() {
  const g = new THREE.Group();
  const t1 = tower(1.15, 1.15, 2.2, 5); t1.position.set(-0.75, 0, -0.35); g.add(t1);
  const frame = new THREE.Group();   // 짓고 있는 층: 비계
  const beam = std(C.goldL, { roughness: 0.45 });
  const fy = 2.2;
  [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]].forEach(([x, z]) => frame.add(box(0.07, 1.3, 0.07, beam, x, 0, z)));
  [0.45, 0.9, 1.3].forEach((y) => { frame.add(box(1.17, 0.06, 0.06, beam, 0, y, -0.55)); frame.add(box(1.17, 0.06, 0.06, beam, 0, y, 0.55)); frame.add(box(0.06, 0.06, 1.17, beam, -0.55, y, 0)); frame.add(box(0.06, 0.06, 1.17, beam, 0.55, y, 0)); });
  frame.position.set(-0.75, fy, -0.35); g.add(frame);
  const t2 = new THREE.Group(); t2.add(box(1.0, 1.0, 1.0, std(C.wallR), 0, 0, 0)); t2.add(box(1.04, 0.1, 1.04, std(C.goldL), 0, 1.0, 0));
  t2.position.set(0.75, 0, 0.55); g.add(t2);
  /* 크레인 */
  const crane = new THREE.Group(), yel = std(C.gold, { roughness: 0.35, metalness: 0.2 });
  crane.add(box(0.22, 4.2, 0.22, yel, 0, 0, 0));
  for (let y = 0.4; y < 4.1; y += 0.5) crane.add(box(0.26, 0.04, 0.26, std(C.goldD), 0, y, 0));
  const jib = new THREE.Group();
  jib.add(box(3.4, 0.16, 0.16, yel, 0.9, 0, 0));
  jib.add(box(0.5, 0.3, 0.35, std(C.goldD), -0.65, -0.07, 0));
  jib.add(box(0.36, 0.34, 0.36, std(C.wall), 0.0, -0.36, 0));   // 조종실
  const cable = box(0.02, 1.4, 0.02, std(C.ink), 2.2, -1.4, 0); jib.add(cable);
  jib.add(box(0.5, 0.22, 0.5, std(C.pinkD), 2.2, -1.62, 0));
  jib.position.y = 4.2; crane.add(jib);
  crane.position.set(1.0, 0, -0.75); g.add(crane);
  g.userData.jib = jib;
  return g;
}
function tree(R, pink) {
  const g = new THREE.Group();
  g.add(box(0.08, 0.35, 0.08, std(C.goldD), 0, 0, 0));
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + R() * 0.12, 1), std(pink ? C.pink : C.leaf, { flatShading: true, roughness: 0.7 }));
  top.position.y = 0.6; top.castShadow = true; g.add(top);
  g.userData.top = top; g.userData.ph = R() * 6;
  return g;
}
function magnifier() {
  const g = new THREE.Group(), lens = new THREE.Group();
  const metal = std(C.gold, { metalness: 0.75, roughness: 0.25 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.15, 20, 64), metal); ring.castShadow = true; lens.add(ring);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.92, 48), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.04, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  lens.add(glass);
  const shine = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.68, 32, 1, 2.2, 1.0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  shine.position.z = 0.01; lens.add(shine);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.5, 20), std(C.ink, { roughness: 0.4 }));
  handle.position.set(0, -1.75, 0); handle.castShadow = true; lens.add(handle);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 20), metal); neck.position.y = -1.08; lens.add(neck);
  lens.rotation.z = 0.55;   // 손잡이가 오른쪽 아래로
  g.add(lens); g.userData.lens = lens; return g;
}

/* ---------- 붙이기 ---------- */
export function start(host) {
  const stage = host.querySelector(".district-stage"), still = host.querySelector(".district-still");
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = "district-canvas"; cv.setAttribute("role", "img"); cv.setAttribute("aria-label", still ? still.alt : "");

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.45;
  scene.add(new THREE.HemisphereLight(0xfff6e4, 0xb98a35, 1.1));
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.4);
  sun.position.set(-6, 16, 9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
  scene.add(sun);

  const R = rng(7);
  const world = new THREE.Group(); scene.add(world);

  /* 받침 원판(크림 윗면 · 금색 옆면 두 겹) */
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 0.7, 128), [std(C.goldL, { roughness: 0.4 }), std(0xfbf3e2, { roughness: 0.85 }), std(C.goldD)]);
  disc.position.y = -0.35; disc.receiveShadow = true; world.add(disc);
  const disc2 = new THREE.Mesh(new THREE.CylinderGeometry(10.25, 10.35, 0.45, 128), std(C.goldD, { roughness: 0.4 }));
  disc2.position.y = -0.92; world.add(disc2);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(10, 0.07, 8, 160), std(C.cream)); rim.rotation.x = Math.PI / 2; world.add(rim);

  /* 길 */
  const curve = new THREE.CatmullRomCurve3(ROAD.map(([s, d]) => { const [x, z] = xz(s, d); return new THREE.Vector3(x, 0, z); }), false, "centripetal");
  const N = 600, samples = curve.getSpacedPoints(N);
  world.add(ribbon(curve, 1.95, 0.08, N, std(C.roadSide, { roughness: 0.5 })));
  world.add(ribbon(curve, 1.55, 0.22, N, std(C.road, { roughness: 0.32 })));
  const dash = std(0xffffff, { roughness: 0.4 });
  const len = curve.getLength();
  for (let L = 0.4; L < len - 0.3; L += 0.75) {
    const u = L / len, p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.08), dash);
    m.position.set(p.x, 0.23, p.z); m.rotation.y = Math.atan2(-t.z, t.x); world.add(m);
  }
  const pad = (u, col) => {   // 출발 · 도착 자리
    const p = curve.getPointAt(u);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.15, 0.26, 48), std(col, { roughness: 0.35 }));
    m.position.set(p.x, 0.13, p.z); m.castShadow = m.receiveShadow = true; world.add(m); return p;
  };
  pad(0, C.goldL);
  const endP = pad(1, C.pinkD);
  const flag = new THREE.Group(); flag.add(box(0.06, 1.1, 0.06, std(C.ink), 0, 0, 0));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38, 8, 1), std(C.pink, { side: THREE.DoubleSide }));
  cloth.position.set(0.32, 0.88, 0); flag.add(cloth); flag.position.set(endP.x, 0.26, endP.z); world.add(flag);

  const nearest = (x, z, from = 0) => { let bi = 0, bd = 1e9; samples.forEach((p, i) => { if (i / N < from) return; const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; bi = i; } }); return { u: bi / N, dist: Math.sqrt(bd) }; };   // 길 순서를 지키려고 앞 물건 뒤에서만 찾는다

  /* 물건 */
  const lots = [];
  const build = {
    apt: () => { const g = new THREE.Group(); [[-1.2, 0, 4.2, 9], [0.15, -0.25, 5.0, 11], [1.45, 0.05, 3.7, 8]].forEach(([x, z, h, f]) => { const t = tower(1.05, 1.05, h, f); t.position.set(x, 0, z); g.add(t); }); return g; },
    house: () => { const g = new THREE.Group(); [[-1.0, -0.55, 0.15], [0.35, -0.6, -0.1], [-0.4, 0.75, 0.05], [1.05, 0.55, 0.2]].forEach(([x, z, r], i) => { const h = house(0.95, 0.85, 0.75 + (i % 2) * 0.3, 0.55); h.position.set(x, 0, z); h.rotation.y = Math.PI / 4 + r; g.add(h); }); return g; },
    land: () => landPlot(R),
    shop: () => shopBlock(),
    redev: () => redevelopment()
  };
  const glow = glowTex();
  STOPS.forEach((o, i) => {
    const [x, z] = xz(o.at[0], o.at[1]);
    const g = build[o.kind](); g.position.set(x, 0, z); g.rotation.y = o.kind === "land" ? -Math.PI / 4 : o.kind === "shop" ? Math.PI / 4 : 0; world.add(g);
    const bb = new THREE.Box3().setFromObject(g);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.15, 64), new THREE.MeshBasicMaterial({ color: TONE[o.tone], transparent: true, opacity: 0, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(x, 0.03, z); world.add(ring);
    const spot = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 4.6), new THREE.MeshBasicMaterial({ map: glow, color: 0xfff3c4, transparent: true, opacity: 0, depthWrite: false }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(x, 0.025, z); world.add(spot);
    lots.push({ g, x, z, top: bb.max.y, ring, spot, u: nearest(x, z, i ? lots[i - 1].u + 0.02 : 0).u });
  });

  /* 나무 · 길가 점선 */
  const trees = [];
  const freeAt = (x, z) => Math.hypot(x, z) < 9.2 && nearest(x, z).dist > 1.45 && lots.every((l) => Math.hypot(l.x - x, l.z - z) > 2.5);
  let tries = 0;
  while (trees.length < 26 && tries++ < 2000) {
    const a = R() * Math.PI * 2, r = 2 + R() * 7.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!freeAt(x, z) || trees.some((t) => Math.hypot(t.position.x - x, t.position.z - z) < 1.0)) continue;
    const t = tree(R, R() < 0.45); t.position.set(x, 0, z); t.scale.setScalar(0.85 + R() * 0.4); world.add(t); trees.push(t);
  }

  /* 차 두 대 */
  const cars = [C.pinkD, C.wall].map((col, i) => {
    const c = new THREE.Group();
    c.add(box(0.62, 0.22, 0.34, std(col, { roughness: 0.3 }), 0, 0.05, 0));
    c.add(box(0.34, 0.16, 0.3, std(C.cream, { roughness: 0.2 }), -0.04, 0.27, 0));
    c.userData.off = i ? 0.38 : -0.38; c.userData.ph = i ? 0.5 : 0; world.add(c); return c;
  });

  /* 돋보기 */
  const mag = magnifier(); world.add(mag);
  const magShadow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ color: 0x5a3a0a, transparent: true, opacity: 0.16, depthWrite: false }));
  magShadow.rotation.x = -Math.PI / 2; world.add(magShadow);

  /* ---------- 카메라 ---------- */
  const camera = new THREE.PerspectiveCamera(26, 1.25, 1, 120);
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
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function hoverPoint(i) { const l = lots[i]; return tmp2.set(l.x, l.top + (l.top > 3.5 ? 1.15 : 1.6), l.z); }
  function roadPoint(u) { curve.getPointAt(clamp(u, 0, 1), tmp); return tmp.set(tmp.x, 2.0, tmp.z); }
  let shown = -1, W = 0, H = 0;

  function pose(clock) {
    const t = clock % LOOP, u = t - INTRO, endT = STOPS.length * STEP;
    const i = clamp(Math.floor(u / STEP), 0, STOPS.length - 1), k = u - i * STEP;
    const fade = 1 - seg(t, LOOP - FADE, LOOP);
    /* 돋보기: 길을 따라 가다 → 건물 위로 올라가 → 빙글 살핀다 */
    const fromU = i === 0 ? 0 : lots[i - 1].u, toU = lots[i].u;
    let p;
    if (u < 0) p = roadPoint(0).clone();
    else if (u >= endT) p = hoverPoint(STOPS.length - 1).clone();
    else {
      const go = inOut(seg(k, i ? 0.45 : 0, 1.5)), up = inOut(seg(k, 1.1, 1.75));
      p = roadPoint(mix(fromU, toU, go)).clone();
      if (i && k < 0.45) p = hoverPoint(i - 1).clone().lerp(roadPoint(fromU), inOut(k / 0.45));   // 앞 건물에서 길로 내려온다
      p.lerp(hoverPoint(i), up);
      const scan = seg(k, 1.75, 2.7);
      if (scan > 0 && scan < 1) { const ang = scan * Math.PI * 2; p.x += Math.sin(ang) * 0.45 * Math.sin(scan * Math.PI); p.z += (1 - Math.cos(ang)) * 0.25 * Math.sin(scan * Math.PI); }
      p.y += Math.sin(Math.PI * seg(k, 0, 1.5)) * 0.6;
    }
    p.y += Math.sin(clock * 2.1) * 0.08;
    mag.position.copy(p);
    const lens = mag.userData.lens, lookDown = u >= 0 ? inOut(seg(k, 1.2, 1.8)) * (1 - (u >= endT ? 1 : inOut(seg(k, STEP - 0.4, STEP)))) : 0;
    lens.rotation.x = -0.35 - lookDown * 0.55; lens.rotation.y = Math.sin(clock * 0.9) * 0.15 + 0.6;
    const intro = back(seg(t, 0.1, 0.9)) * fade;
    mag.scale.setScalar(Math.max(0.001, intro));
    magShadow.position.set(p.x + 0.4, 0.26, p.z + 0.2); magShadow.material.opacity = 0.16 * intro * clamp(1.6 / p.y, 0.3, 1);

    /* 물건마다: 확인 순간에 통통 튀고, 바닥에 결과 색 원이 퍼진다 */
    lots.forEach((l, j) => {
      const at = j * STEP + 2.55, r = u - at;
      const done = u >= 0 && r >= 0 ? fade : 0;
      const bounce = r >= 0 && r < 0.6 ? Math.sin(seg(r, 0, 0.6) * Math.PI) * 0.07 : 0;
      l.g.scale.set(1 - bounce * 0.4, 1 + bounce, 1 - bounce * 0.4);
      const pulse = r >= 0 && r < 1.4 ? seg(r, 0, 1.4) : -1;
      l.ring.material.opacity = pulse >= 0 ? (1 - pulse) * 0.85 : 0;
      l.ring.scale.setScalar(pulse >= 0 ? 1 + pulse * 1.6 : 1);
      const active = u >= 0 && j === i && u < endT ? Math.sin(Math.PI * seg(k, 1.3, STEP - 0.2)) : 0;
      l.spot.material.opacity = active * 0.85;
      l.done = done;
    });

    /* 덤: 나무 흔들림 · 크레인 · 깃발 · 차 */
    trees.forEach((tr) => { tr.userData.top.rotation.z = Math.sin(clock * 1.3 + tr.userData.ph) * 0.06; });
    const jib = lots[2].g.userData.jib; if (jib) jib.rotation.y = Math.sin(clock * 0.35) * 0.9 + 0.4;
    cloth.rotation.y = Math.sin(clock * 3) * 0.25;
    cars.forEach((c) => {
      const q = (clock * 0.035 + c.userData.ph) % 1, uu = c.userData.off > 0 ? 1 - q : q;
      const pp = curve.getPointAt(uu), tt = curve.getTangentAt(uu);
      const sx = -tt.z, sz = tt.x;
      c.position.set(pp.x + sx * c.userData.off, 0.22, pp.z + sz * c.userData.off);
      c.rotation.y = Math.atan2(-tt.z, tt.x) + (c.userData.off > 0 ? Math.PI : 0);
    });

    /* 카메라: 천천히 돌며 지금 보는 물건 쪽으로 조금 다가간다 */
    const focus = u >= 0 && u < endT ? Math.sin(Math.PI * seg(k, 0.6, STEP)) : 0;
    const fx = u >= 0 && u < endT ? lots[i].x : 0, fz = u >= 0 && u < endT ? lots[i].z : 0;
    look.set(mix(target.x, fx * 0.4, focus * 0.3), target.y, mix(target.z, fz * 0.4, focus * 0.3));
    const az = Math.PI / 4 + Math.sin(clock * 0.16) * 0.13, el = 0.7 + Math.sin(clock * 0.11) * 0.03;
    const dist = (W && W / H < 1.1 ? 50 : 46.5) - focus * 0.8;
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
    host.classList.remove("is-3d");
    host.querySelectorAll(".district-canvas,.d3-tags,.district-chip,.district-toggle").forEach((n) => n.remove());
    host.classList.remove("is-live");
    if (window.stDistrict2d) window.stDistrict2d();
  }
}
