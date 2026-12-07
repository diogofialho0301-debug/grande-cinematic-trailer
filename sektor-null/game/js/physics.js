// Kollision, Strahltests und Bewegung. Reine Mathematik ohne Grafik,
// damit Spieler und Bots exakt dieselben Regeln nutzen.
import { mergedRects, cx, cz, CELL, H_OF } from './map.js';
import { MOVE } from './config.js';

export const boxes = []; // {min:{x,y,z}, max:{x,y,z}, mat, pen, dyn?, ref?}

export function buildWorldBoxes() {
  boxes.length = 0;
  const half = CELL / 2;
  for (const r of mergedRects(['#', 't', 'C', 'p', 'w', '1', '2', '3'])) {
    const x0 = cx(r.c0) - half, x1 = cx(r.c1) + half, z0 = cz(r.r0) - half, z1 = cz(r.r1) + half;
    const h = H_OF[r.ch];
    if (r.ch === 'p') { // Säulen: schmaler
      for (let c = r.c0; c <= r.c1; c++) for (let rr = r.r0; rr <= r.r1; rr++)
        boxes.push(mk(cx(c) - 0.6, 0, cz(rr) - 0.6, cx(c) + 0.6, h, cz(rr) + 0.6, 'concrete', r));
      continue;
    }
    if (r.ch === 't') { boxes.push(mk(x0 + 0.3, 0, z0 + 0.3, x1 - 0.3, h, z1 - 0.3, 'steel', r)); continue; }
    const mat = r.ch === '#' ? 'concrete' : r.ch === 'C' || r.ch === 't' ? 'steel' : r.ch === 'w' ? 'rail' : 'concrete';
    boxes.push(mk(x0, 0, z0, x1, h, z1, mat, r));
  }
  for (const r of mergedRects(['c'])) for (let c = r.c0; c <= r.c1; c++) for (let rr = r.r0; rr <= r.r1; rr++)
    boxes.push(mk(cx(c) - 0.8, 0, cz(rr) - 0.8, cx(c) + 0.8, H_OF.c, cz(rr) + 0.8, 'wood', { ch: 'c', c0: c, r0: rr, c1: c, r1: rr }));
  return boxes;
}
function mk(x0, y0, z0, x1, y1, z1, mat, rect) {
  return { min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, mat, pen: mat === 'wood' || mat === 'rail' || mat === 'barrier', rect };
}
export function addBox(b) { boxes.push(b); return b; }
export function removeBox(b) { const i = boxes.indexOf(b); if (i >= 0) boxes.splice(i, 1); }

// Strahl gegen Quader (Slab-Methode). Gibt Eintritt, Austritt und Normale zurück.
export function rayBox(o, d, b) {
  let tmin = -Infinity, tmax = Infinity, nAxis = 0, nSign = 0;
  for (let a = 0; a < 3; a++) {
    const k = a === 0 ? 'x' : a === 1 ? 'y' : 'z';
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < b.min[k] || o[k] > b.max[k]) return null; continue; }
    let t1 = (b.min[k] - o[k]) / d[k], t2 = (b.max[k] - o[k]) / d[k], s = -1;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; s = 1; }
    if (t1 > tmin) { tmin = t1; nAxis = a; nSign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return null;
  }
  if (tmax < 0) return null;
  return { t: Math.max(0, tmin), tOut: tmax, n: [nAxis === 0 ? nSign : 0, nAxis === 1 ? nSign : 0, nAxis === 2 ? nSign : 0] };
}

// Alle Welttreffer entlang eines Strahls, sortiert (für Durchschuss).
export function rayWorldAll(o, d, maxT) {
  const out = [];
  for (const b of boxes) { const h = rayBox(o, d, b); if (h && h.t <= maxT) out.push({ ...h, box: b }); }
  if (d.y < 0) { const t = -o.y / d.y; if (t <= maxT) out.push({ t, tOut: t + 100, n: [0, 1, 0], box: null, ground: true }); }
  out.sort((a, b) => a.t - b.t);
  return out;
}
export function rayWorld(o, d, maxT) {
  let best = null;
  for (const b of boxes) { const h = rayBox(o, d, b); if (h && h.t <= maxT && (!best || h.t < best.t)) { best = h; best.box = b; } }
  if (d.y < 0) { const t = -o.y / d.y; if (t <= maxT && (!best || t < best.t)) best = { t, n: [0, 1, 0], box: null, ground: true }; }
  return best;
}
export function segmentClear(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz);
  if (L < 1e-6) return true;
  const d = { x: dx / L, y: dy / L, z: dz / L };
  for (const bx of boxes) { if (bx.mat === 'rail' && Math.min(a.y, b.y) > bx.max.y) continue; const h = rayBox(a, d, bx); if (h && h.t < L - 0.05) return false; }
  return true;
}
// Strahl gegen Kugel
export function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc; if (disc < 0) return null;
  const s = Math.sqrt(disc), t0 = -b - s, t1 = -b + s;
  if (t1 < 0) return null; return { t: Math.max(0, t0), tOut: t1 };
}

// Bewegung eines stehenden Zylinders mit Stufen, Schwerkraft und Decke.
export function moveBody(e, dt) {
  const r = MOVE.radius, hgt = e.crouching ? MOVE.crouchHeight : MOVE.height;
  e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt;
  e.vel.y -= MOVE.gravity * dt; e.pos.y += e.vel.y * dt;
  const step = e.onGround ? MOVE.stepH : 0.06;
  // horizontal
  for (let it = 0; it < 2; it++) for (const b of boxes) {
    if (b.noCollide) continue;
    if (b.max.y <= e.pos.y + step || b.min.y >= e.pos.y + hgt) continue;
    const qx = Math.max(b.min.x, Math.min(e.pos.x, b.max.x)), qz = Math.max(b.min.z, Math.min(e.pos.z, b.max.z));
    let dx = e.pos.x - qx, dz = e.pos.z - qz; const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    if (d2 > 1e-10) { const d = Math.sqrt(d2); e.pos.x += dx / d * (r - d); e.pos.z += dz / d * (r - d); const vn = (e.vel.x * dx + e.vel.z * dz) / d; if (vn < 0) { e.vel.x -= vn * dx / d; e.vel.z -= vn * dz / d; } }
    else {
      const o = [e.pos.x - b.min.x, b.max.x - e.pos.x, e.pos.z - b.min.z, b.max.z - e.pos.z], m = Math.min(...o);
      if (m === o[0]) e.pos.x = b.min.x - r; else if (m === o[1]) e.pos.x = b.max.x + r; else if (m === o[2]) e.pos.z = b.min.z - r; else e.pos.z = b.max.z + r;
    }
  }
  // vertikal: Boden
  let ground = 0;
  for (const b of boxes) {
    if (b.noCollide) continue;
    if (e.pos.x + r * 0.7 <= b.min.x || e.pos.x - r * 0.7 >= b.max.x || e.pos.z + r * 0.7 <= b.min.z || e.pos.z - r * 0.7 >= b.max.z) continue;
    if (b.max.y <= e.pos.y + (e.onGround ? MOVE.stepH : 0.06) + Math.max(0, -e.vel.y * dt)) ground = Math.max(ground, b.max.y);
    else if (e.vel.y > 0 && b.min.y > e.pos.y && b.min.y < e.pos.y + hgt) { e.vel.y = 0; e.pos.y = b.min.y - hgt; }
  }
  const was = e.onGround;
  if (e.pos.y <= ground || (was && e.vel.y <= 0 && e.pos.y - ground < MOVE.stepH)) {
    const fall = was ? 0 : -e.vel.y;
    e.pos.y = ground; e.vel.y = 0; e.onGround = true;
    return { landed: !was, fall };
  }
  e.onGround = false;
  return { landed: false, fall: 0 };
}
