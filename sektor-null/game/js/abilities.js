// Granaten und Fähigkeiten: Wurfkörper, Zonen, Wände, Fallen, Aufklärung.
import { NADES, SOUND_RANGE } from './config.js';
import { rayWorld, segmentClear, raySphere, addBox, removeBox } from './physics.js';

const G = 14; // Schwerkraft für Wurfkörper

export class Abilities {
  constructor(game) { this.game = game; this.proj = []; this.zones = []; this.walls = []; this.traps = []; this.targets = []; }
  reset() {
    for (const z of this.zones) if (z.vis) this.game.fx?.remove?.(z.vis);
    for (const w of this.walls) { removeBox(w.box); if (w.mesh) this.game.fx?.remove(w.mesh); }
    for (const t of this.traps) if (t.line) this.game.fx?.remove(t.line);
    for (const p of this.proj) if (p.mesh) this.game.fx?.remove(p.mesh);
    this.proj = []; this.zones = []; this.walls = []; this.traps = [];
  }

  // ---------- Wurf ----------
  launchVel(a, target, speed = 17) {
    const o = a.eye();
    if (target) { // ballistisch auf Zielpunkt (für Bots)
      const dx = target.x - o.x, dz = target.z - o.z, dist = Math.hypot(dx, dz), dy = target.y - o.y;
      const t = Math.max(0.5, Math.min(2.2, dist / speed * 1.15));
      return { x: dx / t, y: (dy + 0.5 * G * t * t) / t, z: dz / t };
    }
    const d = a.dir(a.yaw, a.pitch + 0.08);
    return { x: d.x * speed + a.vel.x * 0.5, y: d.y * speed + 1.5, z: d.z * speed + a.vel.z * 0.5 };
  }
  throwObj(a, kind, opts) {
    const o = a.eye(), v = this.launchVel(a, opts.target, opts.speed);
    const p = { kind, owner: a, team: a.team, pos: { x: o.x, y: o.y - 0.15, z: o.z }, vel: v, t: 0, fuse: opts.fuse, onLand: opts.onLand, landed: false, opts, bounces: 0 };
    p.mesh = this.game.fx?.projectile?.(kind, opts.color);
    this.proj.push(p);
    this.game.sound(a, 'ability', 0.5);
    return p;
  }
  updateProjectiles(dt) {
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const p = this.proj[i]; p.t += dt;
      if (!p.landed) {
        p.vel.y -= G * dt;
        const sp = Math.hypot(p.vel.x, p.vel.y, p.vel.z), step = sp * dt;
        if (step > 1e-4) {
          const d = { x: p.vel.x / sp, y: p.vel.y / sp, z: p.vel.z / sp };
          const h = rayWorld(p.pos, d, step + 0.08);
          if (h && h.t <= step + 0.08) {
            p.pos.x += d.x * Math.max(0, h.t - 0.06); p.pos.y += d.y * Math.max(0, h.t - 0.06); p.pos.z += d.z * Math.max(0, h.t - 0.06);
            const n = h.n, vn = p.vel.x * n[0] + p.vel.y * n[1] + p.vel.z * n[2];
            p.vel.x = (p.vel.x - 2 * vn * n[0]) * 0.45; p.vel.y = (p.vel.y - 2 * vn * n[1]) * 0.35; p.vel.z = (p.vel.z - 2 * vn * n[2]) * 0.45;
            p.bounces++;
            if (p.onLand && n[1] > 0.5) { p.landed = true; p.t = Math.max(p.t, p.fuse - 0.6); }
            if (n[1] > 0.5 && Math.hypot(p.vel.x, p.vel.y, p.vel.z) < 1.2) { p.landed = true; }
            if (p.opts.stick || (p.opts.onFirstHit)) { p.landed = true; p.t = p.fuse; }
          } else { p.pos.x += p.vel.x * dt; p.pos.y += p.vel.y * dt; p.pos.z += p.vel.z * dt; }
        }
      }
      if (p.mesh) p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);
      if (p.t >= p.fuse) { this.proj.splice(i, 1); if (p.mesh) this.game.fx?.remove(p.mesh); this.detonate(p); }
    }
  }
  detonate(p) {
    const pos = { x: p.pos.x, y: Math.max(0.05, p.pos.y), z: p.pos.z }, o = p.opts, g = this.game;
    switch (p.kind) {
      case 'smoke': this.addSmoke(pos, o.radius, o.duration); g.soundAt(pos, 'hiss', SOUND_RANGE.ability); break;
      case 'flash': this.flashAt(pos, o.blind || 2.6, p.owner); break;
      case 'frag': this.explode(pos, o.radius, o.dmg, p.owner); break;
      case 'fire': this.addZone({ kind: 'fire', pos, radius: o.radius, until: g.time + o.duration, dps: o.dps, owner: p.owner, team: p.team, vis: g.fx?.fire?.(v3(pos), o.radius, o.duration) }); g.soundAt(pos, 'pop', SOUND_RANGE.ability); break;
      case 'decoy': this.addZone({ kind: 'decoy', pos, until: g.time + o.duration, team: p.team, next: 0, owner: p.owner }); break;
      case 'slow': this.addZone({ kind: 'slow', pos, radius: 4, until: g.time + 4, team: p.team, owner: p.owner, vis: g.fx?.dome?.(v3(pos), 4, 0x9ad8ff, 4, 0.25) }); g.soundAt(pos, 'pulse', SOUND_RANGE.ability); break;
      case 'pulse': this.addZone({ kind: 'pulser', pos, radius: 12, needLOS: true, dur: 1, owner: p.owner, team: p.team, next: g.time, left: 2, interval: 1.5, until: g.time + 5 }); break;
      case 'bulwark': this.addZone({ kind: 'bulwark', pos, radius: 8, until: g.time + 8, team: p.team, vis: g.fx?.dome?.(v3(pos), 8, 0x52c7d8, 8, 0.14) }); break;
    }
  }
  addZone(z) { this.zones.push(z); return z; }
  addSmoke(pos, r, dur) { return this.addZone({ kind: 'smoke', pos: { x: pos.x, y: pos.y, z: pos.z }, radius: r, until: this.game.time + dur, born: this.game.time, vis: this.game.fx?.smoke?.(v3(pos), r, dur) }); }

  flashAt(pos, blind, owner) {
    const g = this.game; g.fx?.flashPop?.(v3(pos)); g.soundAt(pos, 'pop', SOUND_RANGE.ability);
    for (const t of g.actors) {
      if (!t.alive) continue;
      const e = t.eye(), dx = pos.x - e.x, dy = pos.y - e.y, dz = pos.z - e.z, dist = Math.hypot(dx, dy, dz);
      if (dist > 28 || !segmentClear(e, pos) || this.smokeBlocks(e, pos)) continue;
      const f = t.dir(), facing = (dx * f.x + dy * f.y + dz * f.z) / (dist || 1);
      let k = facing > 0.5 ? 1 : facing > 0 ? 0.55 : 0.18;
      k *= Math.max(0.25, 1 - dist / 30);
      const dur = blind * k; if (dur < 0.25) continue;
      t.blindT = Math.max(t.blindT, dur); t.blindMax = Math.max(t.blindT, 0.01);
      if (t.isPlayer) g.onPlayerBlind?.(dur);
    }
  }
  explode(pos, radius, dmg, owner) {
    const g = this.game; g.fx?.explosion?.(v3(pos), radius); g.soundAt(pos, 'boom', SOUND_RANGE.explosion);
    for (const t of g.actors) {
      if (!t.alive) continue;
      const c = { x: t.pos.x, y: t.pos.y + 1, z: t.pos.z }, d = Math.hypot(c.x - pos.x, c.y - pos.y, c.z - pos.z);
      if (d > radius || !segmentClear({ x: pos.x, y: pos.y + 0.3, z: pos.z }, c)) continue;
      if (t.team === owner.team && t !== owner && !g.friendlyFire) continue;
      g.damage(t, dmg * (1 - d / radius) ** 1.2, owner, { zone: 'body', weapon: 'Splitter', explosive: true });
    }
  }
  pulse(pos, radius, owner, needLOS, dur) {
    const g = this.game; g.fx?.pulseRing?.(v3(pos), radius, 0x7bd88f); g.soundAt(pos, 'pulse', SOUND_RANGE.ability);
    for (const t of g.actors) {
      if (!t.alive || t.team === owner.team) continue;
      const c = { x: t.pos.x, y: t.pos.y + 1.2, z: t.pos.z };
      if (Math.hypot(c.x - pos.x, c.z - pos.z) > radius) continue;
      if (needLOS && !segmentClear({ x: pos.x, y: pos.y + 0.5, z: pos.z }, c)) continue;
      g.reveal(t, owner.team, dur);
    }
  }

  // ---------- Fähigkeit auslösen ----------
  use(a, key, target) {
    const g = this.game, ab = a.agent.abilities[key];
    if (!ab || !a.alive || g.state === 'end' || a.using > 0) return false;
    if (a.jammedT > 0) { if (a.isPlayer) g.ui?.toast('Gestört – Fähigkeiten blockiert'); return false; }
    if (g.state === 'buy' && !['wall', 'trap'].includes(ab.kind)) return false;
    if (key === 'X') { if (a.ult < ab.cost) return false; }
    else if (key === 'E') { if (a.charges.E <= 0) return false; }
    else if (a.charges[key] <= 0) return false;
    const ok = this.cast(a, ab, target, key);
    if (!ok) return false;
    if (key === 'X') a.ult = 0;
    else { a.charges[key]--; if (key === 'E' && ab.recharge) a.cd.E = ab.recharge; }
    g.onAbility?.(a, key, ab);
    return true;
  }
  cast(a, ab, target, key) {
    const g = this.game, col = a.agent.color, e = a.eye();
    const aimPoint = (maxD) => { const d = a.dir(); const h = rayWorld(e, d, maxD); const t = h ? h.t - 0.3 : maxD; return { x: e.x + d.x * t, y: Math.max(0.05, e.y + d.y * t - (h ? 0 : 0)), z: e.z + d.z * t }; };
    switch (ab.kind) {
      case 'flash': this.throwObj(a, 'flash', { fuse: 0.9, blind: 2.4, target, color: col, speed: 20 }); return true;
      case 'slow': this.throwObj(a, 'slow', { fuse: 1.2, onLand: true, target, color: col }); return true;
      case 'dash': {
        const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
        let dx = fx * a.input.mz + rx * a.input.mx, dz = fz * a.input.mz + rz * a.input.mx; const l = Math.hypot(dx, dz);
        if (l < 0.1) { dx = fx; dz = fz; } else { dx /= l; dz /= l; }
        a.dashT = 0.24; a.dashV = { x: dx * 29, z: dz * 29 }; g.sound(a, 'ability', 1, 'whoosh'); return true;
      }
      case 'overdrive': a.overT = 10; g.sound(a, 'ability', 1, 'pulse'); return true;
      case 'trap': {
        const d = a.dir(a.yaw, 0), o = { x: a.pos.x, y: a.pos.y + 0.35, z: a.pos.z };
        const h = rayWorld({ x: o.x, y: o.y, z: o.z }, { x: d.x, y: 0, z: d.z }, 3);
        if (!h) { if (a.isPlayer) g.ui?.toast('Sperrdraht braucht eine Wand vor dir (max. 3 m)'); return false; }
        const p0 = { x: o.x + d.x * (h.t - 0.05), y: o.y, z: o.z + d.z * (h.t - 0.05) };
        const n = { x: h.n[0], z: h.n[2] };
        const h2 = rayWorld({ x: p0.x + n.x * 0.1, y: o.y, z: p0.z + n.z * 0.1 }, { x: n.x, y: 0, z: n.z }, 6.5);
        const len = h2 ? h2.t + 0.1 : 6.5;
        const p1 = { x: p0.x + n.x * len, y: o.y, z: p0.z + n.z * len };
        const tr = { a: p0, b: p1, owner: a, team: a.team, slowing: !!ab.slowing, hp: 1, line: g.fx?.wire?.(v3(p0), v3(p1), col) };
        this.traps.push(tr); g.sound(a, 'ability', 0.4); return true;
      }
      case 'smallsmoke': this.throwObj(a, 'smoke', { fuse: 1.3, radius: 3.5, duration: 9, target, onLand: true }); return true;
      case 'smoke': this.throwObj(a, 'smoke', { fuse: 1.5, radius: 4, duration: 12, target, onLand: true }); return true;
      case 'pulse': this.throwObj(a, 'pulse', { fuse: 3, stick: true, target, color: 0x7bd88f, speed: 30 }); return true;
      case 'wide': this.addZone({ kind: 'pulser', follow: a, radius: 45, needLOS: false, dur: 1, owner: a, team: a.team, next: g.time, left: 3, interval: 2, until: g.time + 7 }); return true;
      case 'fire': this.throwObj(a, 'fire', { fuse: 1.4, radius: 4, duration: 7, dps: 30, target, onLand: true }); return true;
      case 'decoy': this.throwObj(a, 'decoy', { fuse: 1.0, duration: 7, target, onLand: true }); return true;
      case 'aimsmoke': { const p = target || aimPoint(45); this.addSmoke({ x: p.x, y: 0.05, z: p.z }, 4.5, 16); g.sound(a, 'ability', 0.6, 'whoosh'); g.soundAt(p, 'hiss', 24); return true; }
      case 'smokewall': {
        const d = a.dir(a.yaw, 0);
        for (let i = 0; i < 6; i++) { const t = 3 + i * 3.4, p = { x: a.pos.x + d.x * t, y: 0.05, z: a.pos.z + d.z * t }; const h = rayWorld(a.eye(), { x: d.x, y: 0, z: d.z }, t); if (h && h.t < t - 1) break; this.addSmoke(p, 2.6, 14); }
        g.sound(a, 'ability', 1, 'hiss'); return true;
      }
      case 'heal': {
        let t = a;
        const d = a.dir();
        for (const f of g.actors) if (f !== a && f.alive && f.team === a.team) { const dx = f.pos.x - a.pos.x, dz = f.pos.z - a.pos.z, dist = Math.hypot(dx, dz); if (dist < 20 && (dx * d.x + dz * d.z) / dist > 0.95 && segmentClear(a.eye(), f.eye())) t = f; }
        if (t.hp >= 100) { if (a.isPlayer) g.ui?.toast('Volles Leben'); return false; }
        t.healT = 4; t.healRate = 12.5; g.sound(a, 'ability', 0.5, 'pulse'); return true;
      }
      case 'wall': {
        const d = a.dir(a.yaw, 0), c = { x: a.pos.x + d.x * 3, z: a.pos.z + d.z * 3 };
        const along = Math.abs(d.z) > Math.abs(d.x); const w = 2.5, th = 0.25;
        const box = { min: { x: c.x - (along ? w : th), y: a.pos.y, z: c.z - (along ? th : w) }, max: { x: c.x + (along ? w : th), y: a.pos.y + 3, z: c.z + (along ? th : w) }, mat: 'barrier', pen: true, dyn: true };
        for (const f of g.actors) if (f.alive && f.pos.x > box.min.x - 0.4 && f.pos.x < box.max.x + 0.4 && f.pos.z > box.min.z - 0.4 && f.pos.z < box.max.z + 0.4) { if (a.isPlayer) g.ui?.toast('Kein Platz für die Barriere'); return false; }
        const wall = { box, hp: 600, until: g.time + 30, team: a.team };
        box.onHit = (dmg) => { wall.hp -= dmg; if (wall.hp <= 0) wall.until = 0; };
        addBox(box); wall.mesh = g.fx?.energyWall?.(box, 0x52c7d8); this.walls.push(wall); g.sound(a, 'ability', 1, 'whoosh'); return true;
      }
      case 'bulwark': this.addZone({ kind: 'bulwark', pos: { ...a.pos }, radius: 8, until: g.time + 8, team: a.team, vis: g.fx?.dome?.(v3(a.pos), 8, 0x52c7d8, 8, 0.14) }); g.sound(a, 'ability', 1, 'pulse'); return true;
      case 'frag': this.throwObj(a, 'frag', { fuse: 1.6, radius: 5, dmg: 80, target }); return true;
      case 'selfpulse': this.pulse(a.eye(), 15, a, true, 1.5); return true;
      case 'jammer': this.addZone({ kind: 'jammer', pos: { ...a.pos }, radius: 22, until: g.time + 8, team: a.team, vis: g.fx?.dome?.(v3(a.pos), 22, 0xf2d35b, 8, 0.08) }); g.soundAt(a.pos, 'pulse', 40); return true;
    }
    return false;
  }

  throwNade(a, kind, target) {
    const n = NADES[kind]; if (!n || a.nades[kind] <= 0 || !a.alive) return false;
    if (a.jammedT > 0) return false;
    a.nades[kind]--;
    const opts = { fuse: n.fuse, radius: n.radius, duration: n.duration, dmg: n.dmg, dps: n.dps, blind: n.blind, target, onLand: kind === 'smoke' || kind === 'fire' || kind === 'decoy' };
    this.throwObj(a, kind, opts);
    if (!a.nades[a.nadeSel]) a.nadeSel = Object.keys(a.nades).find(k => a.nades[k] > 0) || 'smoke';
    return true;
  }

  // ---------- Laufende Effekte ----------
  update(dt) {
    const g = this.game;
    this.updateProjectiles(dt);
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (g.time >= z.until) { this.zones.splice(i, 1); continue; }
      if (z.kind === 'fire') for (const t of g.actors) {
        if (!t.alive || (t.team === z.team && t !== z.owner)) continue;
        if (Math.hypot(t.pos.x - z.pos.x, t.pos.z - z.pos.z) < z.radius && t.pos.y < z.pos.y + 1.5) g.damage(t, z.dps * dt, z.owner, { zone: 'body', weapon: 'Brand', dot: true });
      }
      if (z.kind === 'slow') for (const t of g.actors) if (t.alive && t.team !== z.team && Math.hypot(t.pos.x - z.pos.x, t.pos.z - z.pos.z) < z.radius) t.slowT = Math.max(t.slowT, 0.3);
      if (z.kind === 'jammer') for (const t of g.actors) if (t.alive && t.team !== z.team && Math.hypot(t.pos.x - z.pos.x, t.pos.z - z.pos.z) < z.radius) t.jammedT = Math.max(t.jammedT, 0.3);
      if (z.kind === 'pulser' && g.time >= z.next && z.left > 0) {
        if (z.follow && !z.follow.alive) { z.left = 0; continue; }
        const at = z.follow ? z.follow.eye() : z.pos; this.pulse(at, z.radius, z.owner, z.needLOS, z.dur); z.left--; z.next += z.interval;
      }
      if (z.kind === 'decoy' && g.time >= z.next) {
        z.next = g.time + 0.35 + Math.random() * 0.5;
        const fake = { x: z.pos.x + (Math.random() - 0.5) * 3, y: 1, z: z.pos.z + (Math.random() - 0.5) * 3 };
        if (Math.random() < 0.3) g.soundAt(fake, 'falke', 70, { fakeTeam: z.team, kind: 'shot' }); else g.soundAt(fake, 'stepC', 26, { fakeTeam: z.team, kind: 'run' });
      }
    }
    for (let i = this.walls.length - 1; i >= 0; i--) {
      const w = this.walls[i];
      if (g.time >= w.until) { removeBox(w.box); if (w.mesh) g.fx?.remove(w.mesh); this.walls.splice(i, 1); g.soundAt({ x: w.box.min.x, y: 1, z: w.box.min.z }, 'pop', 20); }
      else if (w.mesh) w.mesh.material.opacity = 0.5 + 0.35 * Math.max(0, w.hp) / 600;
    }
    for (let i = this.traps.length - 1; i >= 0; i--) {
      const tr = this.traps[i];
      if (!tr.owner.alive) { if (tr.line) g.fx?.remove(tr.line); this.traps.splice(i, 1); continue; }
      for (const t of g.actors) {
        if (!t.alive || t.team === tr.team) continue;
        if (segDist(t.pos, tr.a, tr.b) < 0.4) {
          g.reveal(t, tr.team, tr.slowing ? 3 : 2); if (tr.slowing) t.slowT = 3;
          g.soundAt(t.pos, 'beep', 25); if (tr.line) g.fx?.remove(tr.line); this.traps.splice(i, 1); break;
        }
      }
    }
    for (const a of g.actors) if (a.cd.E > 0) { a.cd.E -= dt; if (a.cd.E <= 0) { a.cd.E = 0; const ab = a.agent?.abilities.E; if (ab && a.charges.E < ab.charges) a.charges.E++; if (ab && a.charges.E < ab.charges) a.cd.E = ab.recharge; } }
  }
  // Fallen-Drähte als beschießbare Ziele
  shootables() {
    return this.traps.map(tr => ({ c: { x: (tr.a.x + tr.b.x) / 2, y: tr.a.y, z: (tr.a.z + tr.b.z) / 2 }, r: 0.35, onHit: () => { const i = this.traps.indexOf(tr); if (i >= 0) { this.traps.splice(i, 1); if (tr.line) this.game.fx?.remove(tr.line); } } }));
  }
  smokeBlocks(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz); if (L < 1e-6) return false;
    const d = { x: dx / L, y: dy / L, z: dz / L };
    for (const z of this.zones) {
      if (z.kind !== 'smoke') continue;
      const grow = Math.min(1, (this.game.time - z.born) / 0.8);
      const r = z.radius * 0.92 * (0.3 + 0.7 * grow);
      const c = { x: z.pos.x, y: z.pos.y + r * 0.45, z: z.pos.z };
      const h = raySphere(a, d, c, r); if (h && h.t < L) return true;
    }
    return false;
  }
  damageFactor(t) {
    for (const z of this.zones) if (z.kind === 'bulwark' && z.team === t.team && Math.hypot(t.pos.x - z.pos.x, t.pos.z - z.pos.z) < z.radius) return 0.65;
    return 1;
  }
  inJammer(t) { return t.jammedT > 0; }
}

function segDist(p, a, b) {
  const abx = b.x - a.x, abz = b.z - a.z, l2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * abx + (p.z - a.z) * abz) / l2));
  return Math.hypot(p.x - (a.x + abx * t), p.z - (a.z + abz * t));
}
const v3 = p => ({ x: p.x, y: p.y, z: p.z, isV: true });
