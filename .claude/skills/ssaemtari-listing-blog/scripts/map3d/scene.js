// three.js 장면 빌더 (브라우저 안에서 실행). window.CFG 로 바닥·한강 면·도로 리본·건물(층수 높이)·강조 단지 색을 그리고 window.ANCH 에 라벨 좌표를 남긴 뒤 window.DONE = true
(function () {
  const CFG = window.CFG;
  const W = CFG.width, H = CFG.height;
  const canvas = document.getElementById("c");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(CFG.dpr || 2);
  renderer.setSize(W, H, false);
  canvas.style.width = W + "px"; canvas.style.height = H + "px";
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = CFG.exposure || 1.05;
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  if (CFG.fog) scene.fog = new THREE.Fog(CFG.fog.color, CFG.fog.near, CFG.fog.far);
  const cam = new THREE.PerspectiveCamera(CFG.cam.fov, W / H, 1, 20000);
  cam.position.set(...CFG.cam.pos);
  cam.lookAt(new THREE.Vector3(...CFG.cam.target));

  scene.add(new THREE.HemisphereLight(CFG.light.sky, CFG.light.ground, CFG.light.hemi));
  const sun = new THREE.DirectionalLight(CFG.light.sun, CFG.light.sunI);
  sun.position.set(...CFG.light.sunPos);
  sun.target.position.set(...CFG.cam.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = CFG.light.shadowSize || 1000;
  Object.assign(sun.shadow.camera, { left: -sc, right: sc, top: sc, bottom: -sc, near: 10, far: 6000 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun); scene.add(sun.target);

  const LON0 = CFG.origin[0], LAT0 = CFG.origin[1], KX = 88320, KY = 110950;
  const P = (lon, lat) => [(lon - LON0) * KX, -(lat - LAT0) * KY]; // x, z (북쪽 = -z)

  // 바닥
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: CFG.groundColor, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // 리본(도로·하천)
  function ribbon(lines, width, color, y, opacity) {
    const pos = [], idx = []; let v = 0;
    for (const line of lines) {
      for (let i = 0; i < line.length - 1; i++) {
        const [x1, z1] = P(...line[i]), [x2, z2] = P(...line[i + 1]);
        const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz) || 1;
        const nx = (-dz / L) * width / 2, nz = (dx / L) * width / 2;
        pos.push(x1 + nx, y, z1 + nz, x1 - nx, y, z1 - nz, x2 + nx, y, z2 + nz, x2 - nx, y, z2 - nz);
        idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3); v += 4;
        // 이음부 원판
        const seg = 8;
        const cIdx = v; pos.push(x2, y, z2); v++;
        for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; pos.push(x2 + Math.cos(a) * width / 2, y, z2 + Math.sin(a) * width / 2); v++; }
        for (let k = 0; k < seg; k++) idx.push(cIdx, cIdx + 1 + k + 1, cIdx + 1 + k);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.9, transparent: opacity < 1, opacity, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
    m.receiveShadow = true; scene.add(m);
  }
  if (CFG.water) for (const wp of CFG.water.polys) {
    const toV = (r) => r.map(([lo, la]) => { const [x, z] = P(lo, la); return new THREE.Vector2(x, z); });
    const sh = new THREE.Shape(toV(wp.outer));
    for (const h of wp.holes || []) sh.holes.push(new THREE.Path(toV(h)));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: CFG.water.color, roughness: 0.35, metalness: 0.05, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.position.y = 0.08; m.receiveShadow = true; scene.add(m);
  }
  if (CFG.river) ribbon(CFG.river.lines, CFG.river.width, CFG.river.color, 0.06, CFG.river.opacity || 1);
  if (CFG.roads) for (const r of CFG.roads) ribbon(r.lines, r.width, r.color, r.y || 0.1, r.opacity || 1);

  // 구역 바닥 하이라이트
  if (CFG.zonePoly) {
    const sh = new THREE.Shape(CFG.zonePoly.pts.map(([lo, la]) => { const [x, z] = P(lo, la); return new THREE.Vector2(x, z); }));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: CFG.zonePoly.color, transparent: true, opacity: CFG.zonePoly.opacity, side: THREE.DoubleSide, depthWrite: false }));
    m.position.y = 0.2; scene.add(m);
    const ptsL = CFG.zonePoly.pts.concat([CFG.zonePoly.pts[0]]);
    ribbon([ptsL], CFG.zonePoly.edge || 6, CFG.zonePoly.edgeColor, 0.25, 1);
  }

  // 건물
  function inPoly(pt, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if (((yi > pt[1]) !== (yj > pt[1])) && (pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi)) c = !c;
    }
    return c;
  }
  const mats = {};
  const VAR = [1.0, 0.975, 0.95, 1.015, 0.99, 0.96];
  function shade(hex, f) { const c = new THREE.Color(hex); c.r = Math.min(1, c.r * f); c.g = Math.min(1, c.g * f); c.b = Math.min(1, c.b * f); return c; }
  function matPair(key, color, v, opt) {
    const k = key + v;
    if (!mats[k]) {
      const o = opt || {};
      const wall = new THREE.MeshStandardMaterial({ color: shade(color, VAR[v]), roughness: o.rough ?? 0.84, metalness: o.metal ?? 0.02, emissive: o.emissive || 0x000000, emissiveIntensity: o.ei || 0 });
      const roof = new THREE.MeshStandardMaterial({ color: shade(color, VAR[v] * 0.88), roughness: 0.92, metalness: 0.0, emissive: o.emissive || 0x000000, emissiveIntensity: (o.ei || 0) * 0.7 });
      mats[k] = [roof, wall];
    }
    return mats[k];
  }
  const bb = CFG.bbox;
  let idx = 0;
  for (const b of CFG.buildings) {
    idx++;
    const ring = b.p[0]; if (!ring || ring.length < 4) continue;
    let cx = 0, cy = 0; for (const [lo, la] of ring) { cx += lo; cy += la; } cx /= ring.length; cy /= ring.length;
    if (cx < bb[0] || cx > bb[2] || cy < bb[1] || cy > bb[3]) continue;
    const pts = ring.map(([lo, la]) => { const [x, z] = P(lo, la); return new THREE.Vector2(x, -z); });
    const sh = new THREE.Shape(pts);
    const h = Math.max(b.f, 1) * 3.1 + 0.5;
    const g = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    const v = (idx * 7919) % VAR.length;
    let m;
    const grp = (CFG.groups || []).find((G) => G.names.includes(b.n));
    if (CFG.listing && CFG.listing.name && b.n === CFG.listing.name) m = matPair("listing", CFG.listing.color, 0, { emissive: CFG.listing.color, ei: 0.35 });
    else if (grp) m = matPair("g_" + grp.key, grp.color, v % 3, { emissive: grp.emissive || 0, ei: grp.ei || 0 });
    else if (CFG.listing && CFG.listing.pt && inPoly(CFG.listing.pt, ring)) m = matPair("listing", CFG.listing.color, 0, { emissive: CFG.listing.color, ei: 0.35 });
    else if (CFG.school && inPoly(CFG.school.pt, ring)) m = matPair("school", CFG.school.color, 0);
    else if (CFG.zonePoly && CFG.zoneTint && inPoly([cx, cy], CFG.zonePoly.pts)) m = matPair("zone", CFG.zoneTint.color, v, { emissive: CFG.zoneTint.emissive, ei: CFG.zoneTint.ei });
    else if (b.f >= 15) m = matPair("tall", CFG.tallColor || CFG.bColor, v % 3, { rough: 0.5, metal: 0.12 });
    else m = matPair("base", CFG.bColor, v);
    const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
  }

  // 막대·블록 (차트용)
  if (CFG.bars) for (const b of CFG.bars) {
    const g = new THREE.BoxGeometry(b.w, b.h, b.d);
    const m = new THREE.MeshStandardMaterial({ color: b.color, roughness: b.rough ?? 0.55, metalness: b.metal ?? 0.05, transparent: b.opacity < 1, opacity: b.opacity ?? 1, emissive: b.emissive || 0x000000, emissiveIntensity: b.ei || 0 });
    const mesh = new THREE.Mesh(g, m); mesh.position.set(b.x, (b.y0 || 0) + b.h / 2, b.z); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    if (b.edge) { const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: b.edge })); e.position.copy(mesh.position); scene.add(e); }
  }
  if (CFG.plate) { const p = CFG.plate; const g = new THREE.BoxGeometry(p.w, p.h, p.d); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: p.color, roughness: 0.9 })); m.position.set(p.x || 0, -p.h / 2, p.z || 0); m.receiveShadow = true; scene.add(m); }

  renderer.render(scene, cam);

  // 라벨 위치 계산 (지리 좌표 또는 3D 좌표)
  const out = {};
  for (const [k, a] of Object.entries(CFG.anchors || {})) {
    let v;
    if (a.ll) { const [x, z] = P(a.ll[0], a.ll[1]); v = new THREE.Vector3(x, a.y || 0, z); } else v = new THREE.Vector3(...a.xyz);
    v.project(cam);
    out[k] = [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
  }
  window.ANCH = out;
  window.DONE = true;
})();
