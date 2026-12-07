// Grafik der Karte "Talsperre": Beton, Stahl, Wasser, Himmel, Licht.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import * as TX from './textures.js';
import { W, H, CELL, cx, cz, mergedRects, H_OF, SITES, SPAWN, at, walkable } from './map.js';

// Quader mit weltbezogenen UVs (Texturen laufen über Kanten durch)
export function boxGeo(w, h, d, x, y, z, ts = 4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const x0 = x - w / 2, y0 = y - h / 2, z0 = z - d / 2;
  const dims = [[d, h, z0, y0], [d, h, z0, y0], [w, d, x0, z0], [w, d, x0, z0], [w, h, x0, y0], [w, h, x0, y0]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k, [du, dv, ou, ov] = dims[f];
    uv.setXY(i, (uv.getX(i) * du + ou) / ts, (uv.getY(i) * dv + ov) / ts);
  }
  g.translate(x, y, z);
  return g;
}

export function buildWorld(renderer, quality) {
  const scene = new THREE.Scene();
  const half = CELL / 2;

  // --- Materialien ---
  const cw = TX.concreteWall(512), cf = TX.concreteFloor(512), dp = TX.diamondPlate(256), cor = TX.corrugated(256), pl = TX.planks(256), ps = TX.paintedSteel(256);
  const std = (t, o) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, ...o });
  const M = {
    wall: std(cw, { color: 0xd9d5cc, normalScale: new THREE.Vector2(1.2, 1.2) }),
    cap: std(cw, { color: 0xb8b3a9 }),
    floor: std(cf, { color: 0xc9c5bc }),
    plate: std(dp, { color: 0xb5bcc4, metalness: 0.75 }),
    wood: std(pl, { color: 0xffffff }),
    turb: std(ps, { color: 0xc88a2a, metalness: 0.35 }),
    turbDark: std(ps, { color: 0x3a3f45, metalness: 0.6 }),
    rail: std(ps, { color: 0xe0b322, metalness: 0.3 }),
    pipe: std(ps, { color: 0x6f7a80, metalness: 0.7 }),
    hazard: new THREE.MeshStandardMaterial({ map: TX.hazard(128), roughness: 0.7 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xffc27a, emissiveIntensity: 6 }),
  };
  const containerColors = [0x8e3a26, 0x2e6372, 0x6f6b35, 0x8a5a24, 0x40566e];
  const contMats = containerColors.map(c => std(cor, { color: c, metalness: 0.45 }));

  const geos = { wall: [], cap: [], floor: [], wood: [], pipe: [], rail: [], turbDark: [] };

  // --- Wände ---
  for (const r of mergedRects(['#'])) {
    const w = (r.c1 - r.c0 + 1) * CELL, d = (r.r1 - r.r0 + 1) * CELL, x = cx(r.c0) - half + w / 2, z = cz(r.r0) - half + d / 2;
    geos.wall.push(boxGeo(w, 7, d, x, 3.5, z, 4));
    geos.cap.push(boxGeo(w + 0.24, 0.35, d + 0.24, x, 7.1, z, 4));
  }
  // --- Säulen ---
  for (const r of mergedRects(['p'])) for (let c = r.c0; c <= r.c1; c++) for (let rr = r.r0; rr <= r.r1; rr++) {
    geos.wall.push(boxGeo(1.2, 7, 1.2, cx(c), 3.5, cz(rr), 4));
    geos.pipe.push(boxGeo(1.4, 0.3, 1.4, cx(c), 2.2, cz(rr), 2));
  }
  // --- Kisten ---
  for (const r of mergedRects(['c'])) for (let c = r.c0; c <= r.c1; c++) for (let rr = r.r0; rr <= r.r1; rr++) {
    geos.wood.push(boxGeo(1.6, 1.1, 1.6, cx(c), 0.55, cz(rr), 1.6));
  }
  // --- Container ---
  let ci = 0;
  const contGroup = new THREE.Group();
  for (const r of mergedRects(['C'])) {
    const w = (r.c1 - r.c0 + 1) * CELL, d = (r.r1 - r.r0 + 1) * CELL, x = cx(r.c0) - half + w / 2, z = cz(r.r0) - half + d / 2;
    const m = new THREE.Mesh(boxGeo(w - 0.04, 2.4, d - 0.04, x, 1.2, z, 2.4), contMats[(ci++ * 3 + r.c0) % contMats.length]);
    m.castShadow = m.receiveShadow = true; contGroup.add(m);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) geos.turbDark.push(boxGeo(0.14, 2.42, 0.14, x + sx * (w / 2 - 0.07), 1.2, z + sz * (d / 2 - 0.07), 1));
  }
  scene.add(contGroup);
  // --- Turbinen ---
  for (const r of mergedRects(['t'])) {
    const x = (cx(r.c0) + cx(r.c1)) / 2, z = (cz(r.r0) + cz(r.r1)) / 2;
    const grp = new THREE.Group(); grp.position.set(x, 0, z);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.0, 0.6, 40), M.turbDark); base.position.y = 0.3;
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 3.4, 48), M.turb); body.position.y = 2.3;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.5, 0.5, 40), M.turbDark); top.position.y = 4.25;
    grp.add(base, body, top);
    for (const y of [1.2, 2.3, 3.4]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.07, 8, 48), M.turbDark); ring.rotation.x = Math.PI / 2; ring.position.y = y; grp.add(ring); }
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 3, 20), M.pipe); pipe.rotation.z = Math.PI / 2; pipe.position.set(-2.2, 1.4, 0); grp.add(pipe);
    grp.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
    scene.add(grp);
  }
  // --- Erhöhte Böden / Stufen ---
  for (const r of mergedRects(['1', '2', '3'])) {
    const w = (r.c1 - r.c0 + 1) * CELL, d = (r.r1 - r.r0 + 1) * CELL, x = cx(r.c0) - half + w / 2, z = cz(r.r0) - half + d / 2, h = H_OF[r.ch];
    const g = boxGeo(w, h, d, x, h / 2, z, 2);
    const m = new THREE.Mesh(g, [M.hazard, M.hazard, M.plate, M.plate, M.hazard, M.hazard]);
    m.castShadow = m.receiveShadow = true; scene.add(m);
  }
  // --- Wasserkanäle mit Geländer ---
  const waterN = TX.waterNormal(256);
  const water = new THREE.MeshPhysicalMaterial({ color: 0x163f47, roughness: 0.06, metalness: 0.0, normalMap: waterN, normalScale: new THREE.Vector2(0.6, 0.6), clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 1.2 });
  for (const r of mergedRects(['w'])) {
    const w = (r.c1 - r.c0 + 1) * CELL, d = (r.r1 - r.r0 + 1) * CELL, x = cx(r.c0) - half + w / 2, z = cz(r.r0) - half + d / 2;
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), water); wm.rotation.x = -Math.PI / 2; wm.position.set(x, 0.03, z); wm.receiveShadow = true; scene.add(wm);
  }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    if (at(c, r) !== 'w') continue;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!walkable(c + dc, r + dr)) continue;
      const ex = cx(c) + dc * (half - 0.05), ez = cz(r) + dr * (half - 0.05);
      const along = dc === 0; // Geländer verläuft entlang x
      for (const y of [0.5, 0.92]) geos.rail.push(along ? boxGeo(CELL, 0.06, 0.06, ex, y, ez, 1) : boxGeo(0.06, 0.06, CELL, ex, y, ez, 1));
      geos.rail.push(boxGeo(0.08, 0.95, 0.08, ex - (along ? half - 0.1 : 0), 0.475, ez - (along ? 0 : half - 0.1), 1));
    }
  }
  // --- Rohrleitungen in den Gängen ---
  const pipeRun = (x0, z0, x1, z1, y, rad = 0.28) => {
    const L = Math.hypot(x1 - x0, z1 - z0), g = new THREE.CylinderGeometry(rad, rad, L, 16);
    g.rotateZ(Math.PI / 2); g.rotateY(-Math.atan2(z1 - z0, x1 - x0)); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); geos.pipe.push(g);
    for (let t = 0; t <= L; t += 3) { const px = x0 + (x1 - x0) * t / L, pz = z0 + (z1 - z0) * t / L; geos.turbDark.push(boxGeo(0.2, rad * 2 + 0.25, 0.2, px, y, pz, 1)); }
  };
  pipeRun(cx(3) - 0.6, cz(19), cx(3) - 0.6, cz(27), 4.2); pipeRun(cx(3) - 0.6, cz(19), cx(3) - 0.6, cz(27), 3.4, 0.18);
  pipeRun(cx(8) + 0.6, cz(31), cx(8) + 0.6, cz(35), 4.6);
  pipeRun(cx(35) - 0.6, cz(19), cx(35) - 0.6, cz(35), 4.4); pipeRun(cx(35) - 0.6, cz(19), cx(35) - 0.6, cz(35), 3.6, 0.16);
  pipeRun(cx(19) - 0.6, cz(23), cx(19) - 0.6, cz(37), 5.0, 0.22);
  pipeRun(cx(2) - 0.6, cz(9), cx(2) - 0.6, cz(18), 5.2, 0.4);

  for (const k in geos) {
    if (!geos[k].length) continue;
    const m = new THREE.Mesh(mergeGeometries(geos[k]), M[k]);
    m.castShadow = k !== 'rail'; m.receiveShadow = true; scene.add(m);
  }

  // --- Boden ---
  const fw = W * CELL, fh = H * CELL;
  const fg = new THREE.PlaneGeometry(fw, fh); const fuv = fg.attributes.uv;
  for (let i = 0; i < fuv.count; i++) fuv.setXY(i, fuv.getX(i) * fw / 6, fuv.getY(i) * fh / 6);
  const floor = new THREE.Mesh(fg, M.floor); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  // Riffelblech in der Turbinenhalle (A)
  { const s = SITES.A, w = (s.c1 - s.c0 + 3) * CELL, d = (s.r1 - s.r0 + 3) * CELL; const g = new THREE.PlaneGeometry(w, d); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w / 2, u.getY(i) * d / 2);
    const m = new THREE.Mesh(g, M.plate); m.rotation.x = -Math.PI / 2; m.position.set(cx(s.c0 - 1) - half + w / 2, 0.006, cz(s.r0 - 1) - half + d / 2); m.receiveShadow = true; scene.add(m); }
  // Bodenmarkierungen der Zielorte
  for (const k of ['A', 'B']) {
    const s = SITES[k], x0 = cx(s.c0) - half, x1 = cx(s.c1) + half, z0 = cz(s.r0) - half, z1 = cz(s.r1) + half;
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xe8b51e, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [x, z, w, d] of [[(x0 + x1) / 2, z0, x1 - x0, 0.18], [(x0 + x1) / 2, z1, x1 - x0, 0.18], [x0, (z0 + z1) / 2, 0.18, z1 - z0], [x1, (z0 + z1) / 2, 0.18, z1 - z0]]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lineMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); scene.add(m);
    }
    const lt = TX.label(k, { size: 420, color: '#e8b51e', worn: true });
    const lm = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshStandardMaterial({ map: lt, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3 }));
    lm.rotation.x = -Math.PI / 2; lm.position.set(s.center.x, 0.014, s.center.z); scene.add(lm);
  }
  // --- Wandschilder zur Orientierung ---
  const sign = (text, x, y, z, faceNorth, sub, w = 3.2) => {
    const t = TX.label(text, { size: 300, color: '#f1ede4', bg: '#1d2a31', sub, subSize: 64, dy: -20 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    m.position.set(x, y, z); m.rotation.y = faceNorth ? Math.PI : 0; scene.add(m);
  };
  sign('A', cx(4.5), 4.6, cz(6) + half + 0.03, false, 'TURBINENHALLE');
  sign('B', cx(38.5), 4.6, cz(6) + half + 0.03, false, 'SCHLEUSENHOF');
  sign('◄ A', cx(17.5), 3.6, cz(14) + half + 0.03, false, 'KONTROLLHOF', 2.6);
  sign('B ►', cx(25.5), 3.6, cz(14) + half + 0.03, false, 'KONTROLLHOF', 2.6);
  sign('◄ A', cx(16.5), 3.4, cz(37) + half + 0.03, false, 'ZUFAHRT', 2.4);
  sign('B ►', cx(27), 3.4, cz(37) + half + 0.03, false, 'ZUFAHRT', 2.4);
  sign('A ►', cx(17), 3.4, cz(7) - half - 0.03, true, 'WÄRTERHAUS', 2.4);
  sign('◄ B', cx(26), 3.4, cz(7) - half - 0.03, true, 'WÄRTERHAUS', 2.4);
  sign('MITTE', cx(21.5), 3.6, cz(30) + half + 0.03, false, 'LEITSTAND', 2.4);

  // --- Lampen ---
  const lights = [];
  const lamp = (x, y, z, light = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), M.lamp); m.position.set(x, y, z); scene.add(m);
    if (light && quality !== 'low') { const l = new THREE.PointLight(0xffb46b, 25, 18, 2); l.position.set(x, y - 0.3, z); scene.add(l); lights.push(l); }
  };
  lamp(cx(8), 6.5, cz(12)); lamp(cx(5.5), 5.5, cz(24)); lamp(cx(21.5), 5.5, cz(18)); lamp(cx(21.5), 5.5, cz(10));
  lamp(cx(37.5), 5.5, cz(26)); lamp(cx(33), 6, cz(14)); lamp(cx(21.5), 5.5, cz(33)); lamp(cx(8), 5.5, cz(38), false);
  lamp(cx(35), 5.5, cz(38), false); lamp(cx(21.5), 5.5, cz(4), false);

  // --- Kulisse: Bogenstaumauer, Berge, Wald ---
  const damTex = TX.concreteWall(512);
  for (const k of ['map', 'normalMap', 'roughnessMap']) damTex[k].repeat.set(60, 12);
  const dam = new THREE.Mesh(new THREE.CylinderGeometry(420, 420, 70, 96, 1, true, Math.PI - 0.42, 0.84),
    new THREE.MeshStandardMaterial({ ...damTex, color: 0xcfcac0, side: THREE.DoubleSide }));
  dam.position.set(0, 30, 345); scene.add(dam);
  const crest = new THREE.Mesh(new THREE.CylinderGeometry(421, 421, 2, 96, 1, true, Math.PI - 0.42, 0.84), M.turbDark);
  crest.position.set(0, 65.5, 345); scene.add(crest);
  for (let i = 0; i < 24; i++) { const a = Math.PI - 0.4 + i / 23 * 0.8, x = Math.sin(a) * 418, z = 345 + Math.cos(a) * 418; const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), M.lamp); b.position.set(x, 67, z); scene.add(b); }
  const mtnMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 });
  let sd = 7;
  const r2 = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2 + r2() * 0.2, dist = 260 + r2() * 160, hgt = 80 + r2() * 140;
    const g = new THREE.ConeGeometry(80 + r2() * 90, hgt, 9, 6); const pos = g.attributes.position, col = [];
    for (let k = 0; k < pos.count; k++) {
      const y = pos.getY(k), f = (y + hgt / 2) / hgt;
      if (f > 0.02 && f < 0.98) { pos.setX(k, pos.getX(k) * (0.8 + r2() * 0.4)); pos.setZ(k, pos.getZ(k) * (0.8 + r2() * 0.4)); pos.setY(k, y + (r2() - 0.5) * 10); }
      const snow = f > 0.72 + r2() * 0.08; const c = snow ? [0.9, 0.92, 0.95] : f < 0.3 ? [0.2, 0.26, 0.2] : [0.36, 0.35, 0.33];
      col.push(...c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mtnMat); m.position.set(Math.cos(a) * dist, hgt / 2 - 8, Math.sin(a) * dist);
    if (Math.sin(a) * dist < -150 || Math.abs(Math.cos(a) * dist) > 150 || Math.sin(a) * dist > 0) scene.add(m);
  }
  const treeG = new THREE.ConeGeometry(2.2, 9, 7); treeG.translate(0, 4.5, 0);
  const trees = new THREE.InstancedMesh(treeG, new THREE.MeshStandardMaterial({ color: 0x24362a, roughness: 1, flatShading: true }), 420);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < 420; i++) {
    let x, z; do { x = (r2() - 0.5) * 360; z = (r2() - 0.5) * 360; } while (Math.abs(x) < 52 && Math.abs(z) < 54 || z < -80);
    const s = 0.7 + r2() * 0.9; mtx.makeScale(s, s * (0.8 + r2() * 0.5), s); mtx.setPosition(x, 0, z); trees.setMatrixAt(i, mtx);
  }
  trees.castShadow = false; scene.add(trees);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(700, 48), new THREE.MeshStandardMaterial({ color: 0x3b4636, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05; scene.add(ground);

  // --- Himmel, Sonne, Umgebungslicht ---
  const sky = new Sky(); sky.scale.setScalar(4000);
  const u = sky.material.uniforms; u.turbidity.value = 7; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.006; u.mieDirectionalG.value = 0.82;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 21), THREE.MathUtils.degToRad(215));
  u.sunPosition.value.copy(sunDir);
  scene.add(sky);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene(); const sky2 = new Sky(); sky2.scale.setScalar(4000); sky2.material.uniforms.sunPosition.value.copy(sunDir);
  for (const k of ['turbidity', 'rayleigh', 'mieCoefficient', 'mieDirectionalG']) sky2.material.uniforms[k].value = u[k].value;
  skyScene.add(sky2);
  scene.environment = pmrem.fromScene(skyScene, 0.02).texture;
  scene.environmentIntensity = 0.55;
  scene.fog = new THREE.FogExp2(0xc9b9a6, 0.0042);

  const sun = new THREE.DirectionalLight(0xffdcb0, 3.2);
  sun.position.copy(sunDir).multiplyScalar(120); sun.castShadow = true;
  const sm = quality === 'low' ? 2048 : 4096;
  sun.shadow.mapSize.set(sm, sm);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 10, far: 300 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0xbcd2ec, 0x5a4c3e, 0.55));

  // --- Startzonen-Barrieren (nur in der Kaufphase sichtbar) ---
  const barriers = {};
  const hex = TX.hexGrid(256);
  for (const side of ['atk', 'def']) {
    const s = SPAWN[side], grp = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: side === 'atk' ? 0xff9a3c : 0x4fd1ff, map: hex, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let r = s.r0; r <= s.r1; r++) for (let c = s.c0; c <= s.c1; c++) for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nc >= s.c0 && nc <= s.c1 && nr >= s.r0 && nr <= s.r1) continue;
      if (!walkable(nc, nr)) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(CELL, 4), mat);
      m.position.set(cx(c) + dc * half, 2, cz(r) + dr * half); if (dc) m.rotation.y = Math.PI / 2; grp.add(m);
    }
    grp.visible = false; scene.add(grp); barriers[side] = grp;
  }

  let t = 0;
  return {
    scene, sun, barriers, lights,
    update(dt) {
      t += dt; waterN.offset.set(t * 0.03, t * 0.017);
      for (const k in barriers) barriers[k].children.forEach(m => { m.material.opacity = 0.28 + Math.sin(t * 3) * 0.07; });
      hex.offset.y = t * 0.1;
    },
  };
}
