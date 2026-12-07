// Spielfiguren (Spieler und Bots teilen dieselbe Logik), Bewegung, Waffen, Treffer.
import { MOVE, WEAPONS, ARMOR, SOUND_RANGE, NADES, NADE_CARRY_MAX } from './config.js';
import { moveBody, rayWorldAll, rayBox, raySphere } from './physics.js';
import { siteAt } from './map.js';

const D2R = Math.PI / 180;
let nextId = 1;

export function newInput() {
  return { mx: 0, mz: 0, yaw: 0, pitch: 0, fire: false, scope: false, jump: false, crouch: false, walk: false, reload: false, use: false, slot: null, ability: null, throwNade: false, target: null };
}

export class Actor {
  constructor(o) {
    Object.assign(this, {
      id: nextId++, name: 'Bot', team: 't1', agent: null, isPlayer: false, bot: null,
      pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, onGround: true,
      crouching: false, eyeH: MOVE.eye, hp: 100, armor: 0, alive: true, credits: 800,
      primary: null, secondary: 'funke', slot: 'secondary', ammo: {}, reloadT: 0, drawT: 0, nextShot: 0,
      recoilIdx: 0, lastShot: -9, scoped: false, nades: { smoke: 0, flash: 0, frag: 0, fire: 0, decoy: 0 }, nadeSel: 'smoke',
      charges: { C: 0, Q: 0, E: 1 }, cd: { E: 0, C: 0, Q: 0 }, ult: 0, stepT: 0,
      slowT: 0, blindT: 0, blindMax: 1, revealT: -9, overT: 0, healT: 0, healRate: 0, jammedT: 0,
      using: 0, input: newInput(), dmgFrom: {}, spotted: { t1: -9, t2: -9 }, lastHurt: -9,
      stats: { k: 0, d: 0, a: 0, dmg: 0, hs: 0, shots: 0, hits: 0, plants: 0, defuses: 0, fk: 0, score: 0, roundDmg: 0 },
      boughtThisRound: [],
    }, o);
    this.input.yaw = this.yaw;
  }
  get weapon() { return this.slot === 'primary' && this.primary ? WEAPONS[this.primary] : WEAPONS[this.secondary]; }
  get weaponId() { return this.slot === 'primary' && this.primary ? this.primary : this.secondary; }
  eye() { return { x: this.pos.x, y: this.pos.y + this.eyeH, z: this.pos.z }; }
  dir(yaw = this.yaw, pitch = this.pitch) { const c = Math.cos(pitch); return { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c }; }
  speed() { return Math.hypot(this.vel.x, this.vel.z); }
  giveWeapon(id) {
    const w = WEAPONS[id];
    if (w.slot === 1) { this.primary = id; this.slot = 'primary'; } else { this.secondary = id; if (!this.primary) this.slot = 'secondary'; else this.slot = 'primary'; }
    this.ammo[id] = { mag: w.mag, res: w.reserve }; this.reloadT = 0; this.drawT = 0.5;
  }
  resetLoadout() {
    this.primary = null; this.secondary = 'funke'; this.slot = 'secondary'; this.armor = 0;
    this.ammo = { funke: { mag: WEAPONS.funke.mag, res: WEAPONS.funke.reserve } };
    for (const k in this.nades) this.nades[k] = 0;
    this.charges.C = 0; this.charges.Q = 0;
  }
  nadeCount() { return Object.values(this.nades).reduce((a, b) => a + b, 0); }
}

// Kumulierter Rückstoß (Grad) bis Schuss idx
export function recoilAt(w, idx) {
  let y = 0, p = 0; const n = Math.floor(idx);
  for (let i = 0; i < n && i < w.pat.length; i++) { y += w.pat[i][0]; p += w.pat[i][1]; }
  const f = idx - n, last = w.pat[Math.min(n, w.pat.length - 1)];
  return { yaw: y + last[0] * f, pitch: p + last[1] * f };
}

// Ungenauigkeit in Grad (nur Bewegung/Sprung; Stillstand = exakt)
export function moveError(a) {
  const w = a.weapon, sp = a.speed();
  let e = 0;
  const thr = MOVE.accurateSpeed;
  if (sp > thr) e += w.moveErr * Math.min(1, (sp - thr) / (MOVE.run - thr));
  if (!a.onGround) e += w.airErr;
  if (w.unscopedErr && !a.scoped) e += w.unscopedErr;
  if (a.crouching && a.onGround) e *= w.crouchBonus;
  if (a.overT > 0) e *= 0.5;
  return e;
}

export function updateMovement(a, dt, game) {
  const inp = a.input;
  a.yaw = inp.yaw; a.pitch = Math.max(-1.5, Math.min(1.5, inp.pitch));
  const locked = game.isFrozen(a) || a.using > 0;
  a.crouching = inp.crouch && a.alive;
  const w = a.weapon;
  let max = a.crouching ? MOVE.crouch : inp.walk ? MOVE.walk : MOVE.run;
  max *= (w.speed || 1) * (a.scoped ? 0.55 : 1) * (a.slowT > 0 ? 0.55 : 1);
  let wx = 0, wz = 0;
  if (!locked) {
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
    wx = fx * inp.mz + rx * inp.mx; wz = fz * inp.mz + rz * inp.mx;
    const l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l; }
  }
  const tvx = wx * max, tvz = wz * max;
  if (a.onGround) {
    const has = wx || wz, rate = has ? MOVE.accel : MOVE.decel;
    const dx = tvx - a.vel.x, dz = tvz - a.vel.z, dl = Math.hypot(dx, dz), s = Math.min(dl, rate * dt);
    if (dl > 1e-6) { a.vel.x += dx / dl * s; a.vel.z += dz / dl * s; }
    if (inp.jump && !locked && !a.crouching) { a.vel.y = MOVE.jumpV; a.onGround = false; game.sound(a, 'jump'); }
  } else {
    a.vel.x += (tvx - a.vel.x) * Math.min(1, MOVE.airAccel * dt * 0.15);
    a.vel.z += (tvz - a.vel.z) * Math.min(1, MOVE.airAccel * dt * 0.15);
  }
  if (a.dashT > 0) { a.dashT -= dt; a.vel.x = a.dashV.x; a.vel.z = a.dashV.z; }
  const res = moveBody(a, dt);
  if (res.landed && res.fall > 4.5) game.sound(a, 'land');
  // Startzone in der Kaufphase
  if (game.state === 'buy' && game.spawnRect) {
    const r = game.spawnRect(a); if (r) { a.pos.x = Math.max(r.x0, Math.min(r.x1, a.pos.x)); a.pos.z = Math.max(r.z0, Math.min(r.z1, a.pos.z)); }
  }
  const tEye = a.crouching ? MOVE.crouchEye : MOVE.eye;
  a.eyeH += (tEye - a.eyeH) * Math.min(1, dt * 14);
  // Schritte
  const sp = a.speed();
  if (a.onGround && sp > MOVE.walk + 0.25) {
    a.stepT -= dt * sp / MOVE.run;
    if (a.stepT <= 0) { a.stepT = 0.36; game.sound(a, 'run'); }
  }
  a.slowT = Math.max(0, a.slowT - dt); a.blindT = Math.max(0, a.blindT - dt); a.overT = Math.max(0, a.overT - dt); a.jammedT = Math.max(0, a.jammedT - dt);
  if (a.healT > 0) { a.healT -= dt; a.hp = Math.min(100, a.hp + a.healRate * dt); }
}

export function updateWeapon(a, dt, game) {
  const inp = a.input, now = game.time;
  if (inp.slot) {
    if (inp.slot === 'primary' && a.primary && a.slot !== 'primary') { a.slot = 'primary'; a.drawT = 0.45; a.reloadT = 0; a.scoped = false; }
    if (inp.slot === 'secondary' && a.slot !== 'secondary') { a.slot = 'secondary'; a.drawT = 0.35; a.reloadT = 0; a.scoped = false; }
    inp.slot = null;
  }
  let w = a.weapon, id = a.weaponId, am = a.ammo[id] || (a.ammo[id] = { mag: w.mag, res: w.reserve });
  if (am.mag === 0 && am.res === 0 && a.slot === 'primary' && a.reloadT <= 0 && !game.mode.training) { // leer: auf Pistole wechseln
    a.slot = 'secondary'; a.drawT = 0.35; w = a.weapon; id = a.weaponId; am = a.ammo[id] || (a.ammo[id] = { mag: w.mag, res: w.reserve });
  }
  if (a.drawT > 0) a.drawT -= dt;
  a.scoped = !!(w.scope && inp.scope && a.reloadT <= 0 && a.drawT <= 0);
  if (a.reloadT > 0) {
    a.reloadT -= dt;
    if (a.reloadT <= 0) { const need = w.mag - am.mag, take = game.mode.training ? need : Math.min(need, am.res); am.mag += take; am.res -= game.mode.training ? 0 : take; }
  }
  if (inp.reload && a.reloadT <= 0 && am.mag < w.mag && (am.res > 0 || game.mode.training)) { a.reloadT = w.reload; a.scoped = false; game.sound(a, 'reload'); }
  inp.reload = false;
  // Rückstoß erholt sich
  if (now - a.lastShot > 1 / w.rate * 1.15) a.recoilIdx = Math.max(0, a.recoilIdx - dt / w.recover);
  const canFire = a.alive && !game.isFrozen(a) && a.reloadT <= 0 && a.drawT <= 0 && a.using <= 0 && game.state !== 'buy' && game.state !== 'end' || (game.mode.training && a.alive && a.reloadT <= 0 && a.drawT <= 0);
  if (inp.fire && canFire && now >= a.nextShot) {
    if (am.mag <= 0) { if (am.res > 0 || game.mode.training) { a.reloadT = w.reload; game.sound(a, 'reload'); } else game.audioUi?.('click'); inp.fire = false; return; }
    am.mag--; a.nextShot = now + 1 / w.rate; a.lastShot = now;
    fireShot(a, w, game);
    a.recoilIdx += 1;
    if (!w.auto) inp.fire = false;
    if (w.scope) a.scoped = false;
  }
}

function fireShot(a, w, game) {
  const err = moveError(a) * D2R;
  const rc = recoilAt(w, a.recoilIdx);
  const baseYaw = a.yaw - rc.yaw * D2R, basePitch = a.pitch + rc.pitch * D2R;
  const eye = a.eye();
  a.stats.shots++;
  const pellets = w.pellets || 1;
  for (let i = 0; i < pellets; i++) {
    let yaw = baseYaw, pitch = basePitch;
    if (w.pellets) { // festes, gleichmäßiges Schrotmuster
      const ring = i === 0 ? 0 : (i <= 4 ? 0.5 : 1), ang = i / 4 * Math.PI * 2 + (i > 4 ? Math.PI / 4 : 0);
      yaw += Math.cos(ang) * ring * w.spreadPattern * D2R; pitch += Math.sin(ang) * ring * w.spreadPattern * D2R;
    }
    if (err > 0) { const ang = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * err; yaw += Math.cos(ang) * r; pitch += Math.sin(ang) * r; }
    const c = Math.cos(pitch), d = { x: -Math.sin(yaw) * c, y: Math.sin(pitch), z: -Math.cos(yaw) * c };
    traceShot(a, eye, d, w, game, i === 0);
  }
  game.onShot(a, w);
}

// Trefferzonen eines Gegners
function hitZones(t) {
  const cr = t.crouching, y = t.pos.y;
  const headY = y + (cr ? 1.22 : 1.64);
  return {
    head: { c: { x: t.pos.x, y: headY, z: t.pos.z }, r: 0.15 },
    body: { min: { x: t.pos.x - 0.26, y: y + (cr ? 0.55 : 0.86), z: t.pos.z - 0.26 }, max: { x: t.pos.x + 0.26, y: headY - 0.14, z: t.pos.z + 0.26 } },
    legs: { min: { x: t.pos.x - 0.22, y, z: t.pos.z - 0.22 }, max: { x: t.pos.x + 0.22, y: y + (cr ? 0.55 : 0.86), z: t.pos.z + 0.22 } },
  };
}

const PEN_FACTOR = { wood: 1, rail: 0.15, barrier: 1.4 };
export function traceShot(a, o, d, w, game, primaryPellet) {
  const maxT = 160;
  // Nächster Figurentreffer
  let best = null;
  for (const t of game.actors) {
    if (t === a || !t.alive || (t.team === a.team && !game.friendlyFire)) continue;
    const dx = t.pos.x - o.x, dz = t.pos.z - o.z; if (dx * dx + dz * dz > maxT * maxT) continue;
    const z = hitZones(t);
    const h = raySphere(o, d, z.head.c, z.head.r);
    if (h && (!best || h.t < best.t)) best = { t: h.t, actor: t, zone: 'head' };
    const b = rayBox(o, d, z.body); if (b && (!best || b.t < best.t)) best = { t: b.t, actor: t, zone: 'body' };
    const l = rayBox(o, d, z.legs); if (l && (!best || l.t < best.t)) best = { t: l.t, actor: t, zone: 'legs' };
  }
  // Ziel-Dummies im Training
  const dynamic = game.abilities ? game.abilities.shootables() : [];
  const walls = rayWorldAll(o, d, best ? best.t : maxT);
  let mult = 1, budget = w.pen, endT = best ? best.t : maxT, endHit = null, wallbang = false;
  for (const h of walls) {
    if (h.ground) { endT = h.t; endHit = h; break; }
    const thick = (Math.min(h.tOut, endT) - h.t) * (PEN_FACTOR[h.box.mat] ?? 99);
    if (h.box.dyn && h.box.onHit) h.box.onHit(w.dmg[0][1] * mult, a);
    if (PEN_FACTOR[h.box.mat] !== undefined && thick <= budget) {
      budget -= thick; mult *= h.box.mat === 'rail' ? 0.9 : 0.5; wallbang = true;
      game.fx?.impact?.(pt(o, d, h.t), h.n, h.box.mat === 'rail' ? 'steel' : 'wood');
      continue;
    }
    endT = h.t; endHit = h; break;
  }
  for (const s of dynamic) { const h = raySphere(o, d, s.c, s.r); if (h && h.t < endT) { s.onHit(a); } }
  const end = pt(o, d, endT);
  if (primaryPellet) game.onTracer(a, end);
  if (endHit || !best || endT < best.t - 1e-6) {
    if (endHit && !endHit.ground) game.fx?.impact?.(end, endHit.n, endHit.box.mat === 'steel' || endHit.box.mat === 'rail' ? 'steel' : endHit.box.mat === 'wood' ? 'wood' : 'concrete');
    else if (endHit) game.fx?.impact?.(end, [0, 1, 0], 'concrete');
    return null;
  }
  // Schaden
  const dist = best.t; let dmg = w.dmg[0][1];
  for (const [r, v] of w.dmg) if (dist >= r) dmg = v;
  dmg *= best.zone === 'head' ? w.head : best.zone === 'legs' ? w.legs : 1;
  dmg *= mult;
  game.fx?.impact?.(end, [-d.x, -d.y, -d.z], 'body');
  game.damage(best.actor, dmg, a, { zone: best.zone, weapon: w.id, wallbang });
  return best;
}
const pt = (o, d, t) => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });

// Schaden anwenden (Weste nimmt 70 %, solange sie hält)
export function applyDamage(t, dmg, game) {
  dmg *= game.abilities ? game.abilities.damageFactor(t) : 1;
  const absorbed = Math.min(t.armor, dmg * ARMOR.absorb);
  t.armor -= absorbed; const hpLoss = dmg - absorbed;
  t.hp -= hpLoss; return dmg;
}

// Einkauf
export function buy(a, item, game) {
  if (item.type === 'weapon') {
    const w = WEAPONS[item.id];
    if (a.credits < w.price) return false;
    if ((w.slot === 1 && a.primary === item.id) || (w.slot === 2 && a.secondary === item.id)) return false;
    a.credits -= w.price; a.boughtThisRound.push({ ...item, price: w.price, prev: w.slot === 1 ? a.primary : a.secondary });
    a.giveWeapon(item.id); return true;
  }
  if (item.type === 'armor') {
    const ar = ARMOR[item.id]; if (a.credits < ar.price || a.armor >= ar.points) return false;
    a.credits -= ar.price; a.boughtThisRound.push({ ...item, price: ar.price, prev: a.armor }); a.armor = ar.points; return true;
  }
  if (item.type === 'nade') {
    const n = NADES[item.id]; if (a.credits < n.price || a.nades[item.id] >= n.max || a.nadeCount() >= NADE_CARRY_MAX) return false;
    a.credits -= n.price; a.nades[item.id]++; a.boughtThisRound.push({ ...item, price: n.price }); if (!a.nades[a.nadeSel]) a.nadeSel = item.id; return true;
  }
  if (item.type === 'ability') {
    const ab = a.agent.abilities[item.id]; if (a.credits < ab.price || a.charges[item.id] >= ab.charges) return false;
    a.credits -= ab.price; a.charges[item.id]++; a.boughtThisRound.push({ ...item, price: ab.price }); return true;
  }
  return false;
}
export function sellLast(a, filter) {
  for (let i = a.boughtThisRound.length - 1; i >= 0; i--) {
    const b = a.boughtThisRound[i];
    if (filter && (b.type !== filter.type || b.id !== filter.id)) continue;
    a.boughtThisRound.splice(i, 1); a.credits += b.price;
    if (b.type === 'weapon') { const w = WEAPONS[b.id]; if (w.slot === 1) { a.primary = b.prev; a.slot = b.prev ? 'primary' : 'secondary'; } else a.secondary = b.prev || 'funke'; }
    else if (b.type === 'armor') a.armor = b.prev;
    else if (b.type === 'nade') a.nades[b.id]--;
    else if (b.type === 'ability') a.charges[b.id]--;
    return true;
  }
  return false;
}
export { siteAt, SOUND_RANGE };
