// Bots: Teamtaktik (TeamAI) und einzelnes Verhalten (BotBrain).
// Regel: Bots nutzen nur Informationen, die auch ein Mensch hätte –
// eigene Sicht, Geräusche, Treffer, Teamrufe (geteiltes Wissen) und Aufklärungsfähigkeiten.
import { DIFFICULTY, WEAPONS, SOUND_RANGE } from './config.js';
import { findPath, TACT, SITES, siteAt, P } from './map.js';
import { recoilAt } from './actors.js';
import { rayWorld } from './physics.js';

const D2R = Math.PI / 180;
const dist2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const yawTo = (from, to) => Math.atan2(-(to.x - from.x), -(to.z - from.z));
const pick = a => a[Math.floor(Math.random() * a.length)];

const SMOKES = {
  A: { main: [P(9, 8.5), P(14, 17.5)], link: [P(6.5, 18), P(9, 8.5)] },
  B: { main: [P(32, 6), P(28.5, 18)], link: [P(37.5, 19), P(32, 6)] },
};
const ENTRANCES = { A: [P(11, 5), P(15, 18), P(6.5, 19.5)], B: [P(32, 5), P(28, 18), P(37.5, 19.5)] };
const ATK_ENTRANCES = { A: [P(15, 18), P(6.5, 19.5)], B: [P(28, 18), P(37.5, 19.5)] };

export class TeamAI {
  constructor(game, team) {
    this.game = game; this.team = team; this.know = new Map(); this.siteW = { A: 1, B: 1 };
    this.phase = 'idle'; this.forced = null; this.econCmd = null; this.plan = {};
  }
  get side() { return this.game.side({ team: this.team }); }
  members() { return this.game.actors.filter(a => a.team === this.team); }
  bots() { return this.members().filter(a => a.bot && a.alive); }
  onRoundStart() {
    this.know.clear(); this.phase = 'buy'; this.liveAt = 0; this.execAt = 0; this.rotateTo = null;
    const g = this.game;
    this.decideBuy();
    if (this.side === 'atk') {
      const site = this.forced || (Math.random() * (this.siteW.A + this.siteW.B) < this.siteW.A ? 'A' : 'B');
      const bots = this.members().filter(a => a.bot);
      const lurk = bots.length >= 3 && Math.random() < 0.3 ? pick(bots) : null;
      this.plan = { site, lurk, route: 'main' };
    } else {
      const holds = [...TACT.hold.A.map(h => ({ ...h, site: 'A' })), ...TACT.hold.B.map(h => ({ ...h, site: 'B' })), ...TACT.hold.mid.map(h => ({ ...h, site: 'mid' }))];
      const order = [holds[0], holds[3], holds[6], holds[1], holds[4], holds[2], holds[5], holds[7]];
      const ms = this.members().sort((a, b) => (a.agent.role === 'Absicherung' ? -1 : 0) - (b.agent.role === 'Absicherung' ? -1 : 0));
      if (Math.random() < 0.5) { order[0] = holds[3]; order[1] = holds[0]; }
      this.plan = { holds: new Map(ms.map((m, i) => [m.id, order[i % order.length]])) };
    }
    this.forced = null;
    g.ui?.onTeamPlan?.(this.team, this.plan, this.side);
  }
  decideBuy() {
    const g = this.game, ms = this.members(), avg = ms.reduce((s, a) => s + a.credits, 0) / ms.length;
    const played = g.score.t1 + g.score.t2, firstOfHalf = played === 0 || played === g.mode.swapAfter;
    const lastOfHalf = played === g.mode.swapAfter - 1 || Math.max(g.score.t1, g.score.t2) === g.mode.winRounds - 1;
    let p;
    if (this.econCmd) p = this.econCmd;
    else if (firstOfHalf && !g.inOT) p = 'pistol';
    else if (avg >= 3900 || g.inOT) p = 'full';
    else if (lastOfHalf || g.lossStreak[this.team] >= 3) p = 'force';
    else if (avg < 2800) p = 'eco';
    else p = 'force';
    this.buyPlan = p; this.econCmd = null;
  }
  onLive() { this.phase = this.side === 'atk' ? 'gather' : 'hold'; this.liveAt = this.game.time; }
  onPlant(site) { this.phase = this.side === 'atk' ? 'post' : 'retake'; this.rotateTo = site; this.retakeAt = this.game.time; }
  onDeath() {}
  onRoundEnd(won, reason) {
    if (this.side === 'atk' && this.plan.site) this.siteW[this.plan.site] = Math.max(0.35, Math.min(2, this.siteW[this.plan.site] * (won ? 1.15 : 0.75)));
  }
  command(cmd) {
    const g = this.game;
    if (cmd === 'A' || cmd === 'B') {
      if (this.side === 'atk') { if (g.state === 'buy') this.forced = cmd; this.plan.site = cmd; if (this.phase === 'gather' || this.phase === 'buy') this.phase = g.state === 'buy' ? 'buy' : 'gather'; else this.phase = 'execute'; }
      else { this.rotateTo = cmd; if (this.phase === 'hold') this.phase = 'rotate'; }
    }
    if (cmd === 'eco' || cmd === 'full' || cmd === 'force') { this.econCmd = cmd; if (g.state === 'buy') { this.buyPlan = cmd; for (const b of this.bots()) b.bot.bought = false; } }
    if (cmd === 'go' && this.side === 'atk' && this.phase === 'gather') this.startExecute();
  }
  see(t, viewer, reveal) { this.know.set(t.id, { pos: { x: t.pos.x, y: t.pos.y, z: t.pos.z }, t: this.game.time, actor: t, seen: true }); }
  hear(s) {
    const n = { x: s.pos.x + (Math.random() - 0.5) * 3, y: 1, z: s.pos.z + (Math.random() - 0.5) * 3 };
    const key = s.actor ? s.actor.id : 'fake' + Math.round(s.pos.x) + Math.round(s.pos.z);
    const prev = this.know.get(key);
    if (!prev || this.game.time - prev.t > 0.3) this.know.set(key, { pos: n, t: this.game.time, actor: s.actor || null, heard: true, kind: s.type });
  }
  recent(maxAge = 4) { const out = []; for (const k of this.know.values()) if (this.game.time - k.t < maxAge && (!k.actor || k.actor.alive)) out.push(k); return out; }
  enemiesNear(site, r = 22, age = 4) { const c = SITES[site].center; return this.recent(age).filter(k => dist2(k.pos, c) < r).length; }

  update() {
    const g = this.game;
    // Hören: alle gegnerischen Geräusche in Reichweite eines lebenden Mitglieds
    const alive = this.members().filter(a => a.alive);
    for (const s of g.sounds) {
      if (s.heardBy?.has(this.team)) continue;
      if (s.team === this.team) continue;
      if (alive.some(a => dist2(a.pos, s.pos) < s.range)) { (s.heardBy ||= new Set()).add(this.team); this.hear(s); }
    }
    if (g.state !== 'live' && g.state !== 'planted') return;
    if (this.side === 'atk') {
      if (this.phase === 'gather') {
        const st = this.stagePos(), bs = this.bots().filter(b => b !== this.plan.lurk);
        const ready = bs.filter(b => dist2(b.pos, st) < 9).length;
        if (ready >= Math.min(3, bs.length) || g.time - this.liveAt > 32 || g.stateT < 45) this.startExecute();
      }
      if ((this.phase === 'gather' || this.phase === 'execute') && g.stateT < 24) this.phase = 'rush';
    } else {
      if (this.phase === 'hold') {
        for (const s of ['A', 'B']) {
          const seen = this.recent(3).filter(k => k.seen && dist2(k.pos, SITES[s].center) < 16).length;
          const any = this.enemiesNear(s, 20, 3);
          if (seen >= 2 || any >= 3 || (seen >= 1 && any >= 2)) { this.rotateTo = s; this.phase = 'rotate'; this.rotateAt = this.game.time; this.wallFor(s); }
        }
      }
      if (this.phase === 'retake') {
        const st = TACT.retakeStage[this.rotateTo], bs = this.bots();
        const ready = bs.filter(b => st.some(p => dist2(b.pos, p) < 8)).length;
        if (ready >= Math.min(2, bs.length) || g.core.timer < g.mode.defuseTime + 12 || g.time - this.retakeAt > 16) { this.phase = 'push'; this.retakeUtility(); }
      }
    }
  }
  stagePos() { return this.plan.lurk && false ? TACT.stage.mid : TACT.stage[this.plan.site]; }
  startExecute() {
    this.phase = 'execute'; this.execAt = this.game.time;
    const site = this.plan.site, g = this.game;
    for (const b of this.bots()) {
      const br = b.bot, k = b.agent.abilities, ent = TACT.entry[site][1], from = b === this.plan.lurk ? 'link' : 'main';
      const r = Math.random() < DIFFICULTY[br.diff].utility;
      if (!r) continue;
      if ((k.E.kind === 'aimsmoke') && b.charges.E > 0) { br.queueUtil('E', SMOKES[site][from][0], 0.2); if (b.charges.E > 1) br.queueUtil('E', SMOKES[site][from][1], 0.9); }
      if (k.Q.kind === 'smoke' && b.charges.Q > 0) br.queueUtil('Q', SMOKES[site][from][1], 0.5);
      if (k.Q.kind === 'smallsmoke' && b.charges.Q > 0) br.queueUtil('Q', SMOKES[site][from][0], 0.4);
      if (k.C.kind === 'flash' && b.charges.C > 0) br.queueUtil('C', { x: ent.x, y: 2.5, z: ent.z }, 1.8, true);
      if (k.E.kind === 'pulse' && b.charges.E > 0) br.queueUtil('E', { ...SITES[site].center, y: 1 }, 0.8, true);
      if (b.nades.smoke > 0) br.queueUtil('N:smoke', SMOKES[site][from][1], 1.2);
      if (b.nades.flash > 0) br.queueUtil('N:flash', { x: ent.x, y: 2.5, z: ent.z }, 2.2, true);
      if (b.ult >= (k.X.cost || 99) && ['overdrive', 'wide', 'jammer'].includes(k.X.kind)) br.queueUtil('X', null, 1.5);
      if (b.ult >= (k.X.cost || 99) && k.X.kind === 'smokewall') br.queueUtil('X', SITES[site].center, 0.6, true);
    }
  }
  wallFor(site) {
    for (const b of this.bots()) {
      if (b.agent.abilities.E.kind === 'wall' && b.charges.E > 0 && siteAt(b.pos.x, b.pos.z) === site) b.bot.queueUtil('E', pick(ATK_ENTRANCES[site]), 0.3, true);
    }
  }
  retakeUtility() {
    const c = this.game.core.pos; if (!c) return;
    for (const b of this.bots()) {
      const br = b.bot, k = b.agent.abilities;
      if (Math.random() > DIFFICULTY[br.diff].utility) continue;
      if (k.C.kind === 'flash' && b.charges.C > 0) br.queueUtil('C', { x: c.x, y: 2.5, z: c.z }, 0.5, true);
      if (k.E.kind === 'pulse' && b.charges.E > 0) br.queueUtil('E', { x: c.x, y: 1, z: c.z }, 0.2, true);
      if (k.E.kind === 'selfpulse' && b.charges.E > 0 && dist2(b.pos, c) < 25) br.queueUtil('E', null, 0.3);
      if (b.ult >= (k.X.cost || 99) && ['bulwark', 'wide', 'jammer', 'overdrive'].includes(k.X.kind)) br.queueUtil('X', null, 1);
      if (b.nades.flash > 0) br.queueUtil('N:flash', { x: c.x, y: 2.5, z: c.z }, 1, true);
    }
  }

  // Ziel für einen Bot
  goalFor(b) {
    const g = this.game, c = g.core, side = this.side, i = this.members().indexOf(b);
    if (g.state === 'buy') return null;
    if (side === 'atk') {
      if (c.planted) {
        const spots = TACT.postPlant[c.site]; const s = spots[i % spots.length];
        const defusing = !!c.defuser || this.recent(2).some(k => k.kind === 'defuse');
        if (defusing) return { pos: c.pos, look: c.pos, task: 'contest' };
        return { pos: s, look: pick(ENTRANCES[c.site]), task: 'post', walk: true };
      }
      if (!c.carrier && c.pos) {
        const atk = this.bots().sort((x, y) => dist2(x.pos, c.pos) - dist2(y.pos, c.pos));
        if (atk[0] === b) return { pos: c.pos, task: 'pickup' };
      }
      const site = this.plan.site, defAlive = g.alive('def').length;
      if (c.carrier === b) {
        const spot = TACT.plant[site][i % TACT.plant[site].length];
        if (this.phase === 'gather') return { pos: this.stagePos(), look: TACT.entry[site][0], task: 'gather' };
        const inSite = siteAt(b.pos.x, b.pos.z) === site;
        const mates = this.bots().filter(x => x !== b && siteAt(x.pos.x, x.pos.z) === site).length;
        if (this.phase === 'rush' || !defAlive || mates > 0 || g.time - this.execAt > 10) return { pos: spot, task: 'plant', look: pick(ENTRANCES[site]) };
        return { pos: inSite ? spot : TACT.entry[site][0], task: 'escort', look: SITES[site].center };
      }
      if (b === this.plan.lurk && this.phase !== 'rush') {
        if (this.phase === 'gather') return { pos: TACT.stage.mid, look: P(21.5, 18), task: 'lurk', walk: true };
        return { pos: TACT.linkEntry[site][1], look: SITES[site].center, task: 'lurk', walk: false };
      }
      if (this.phase === 'gather') return { pos: this.stagePos(), look: TACT.entry[site][0], task: 'gather' };
      const sp = TACT.postPlant[site]; return { pos: sp[i % sp.length], look: pick(ENTRANCES[site]), task: 'clear' };
    }
    // Verteidigung
    if (c.planted) {
      if (this.phase === 'retake') { const st = TACT.retakeStage[c.site]; return { pos: st[i % st.length], look: c.pos, task: 'stage' }; }
      const defs = this.bots().filter(x => x.alive).sort((x, y) => dist2(x.pos, c.pos) - dist2(y.pos, c.pos));
      const atkAlive = g.alive('atk').length;
      if (defs[0] === b || !atkAlive) return { pos: c.pos, task: 'defuse', look: c.pos };
      const sp = TACT.postPlant[c.site]; return { pos: sp[(i + 2) % sp.length], look: c.pos, task: 'retake' };
    }
    const h = this.plan.holds?.get(b.id);
    if (this.phase === 'rotate' && this.rotateTo && (!h || h.site !== this.rotateTo)) {
      // Nur wer nicht schon dort steht, rotiert – über die sicheren Wege von hinten
      const st = TACT.retakeStage[this.rotateTo]; return { pos: st[i % st.length], look: SITES[this.rotateTo].center, task: 'rotate' };
    }
    if (!h) return null;
    return { pos: h.p, look: h.look, task: 'hold', walk: g.time - this.liveAt > 14 };
  }
}

export class BotBrain {
  constructor(a, team, game, diff) {
    this.a = a; this.team = team; this.game = game;
    this.mode = diff === 'dummy' ? 'dummy' : 'bot'; this.diff = diff === 'dummy' ? 'normal' : diff;
    this.D = DIFFICULTY[this.diff]; this.util = [];
    this.onRoundStart();
  }
  onRoundStart() {
    this.path = null; this.goal = null; this.target = null; this.err = { y: 0, p: 0 }; this.burst = 0; this.pauseT = 0;
    this.strafe = 1; this.strafeT = 0; this.stuckT = 0; this.repathT = 0; this.bought = false; this.util = []; this.hurtBy = null;
    this.buyAt = this.game.time + 0.6 + Math.random() * 2.5; this.trapDone = false; this.lastSeenT = -9; this.holdLook = null;
  }
  onHurt(src) { this.hurtBy = src; this.hurtT = this.game.time; }
  queueUtil(key, target, delay, lob) { this.util.push({ key, target, at: this.game.time + delay + Math.random() * 0.4, lob }); }

  think(dt) {
    const a = this.a, g = this.game, inp = a.input;
    inp.fire = false; inp.use = false; inp.jump = false; inp.mx = 0; inp.mz = 0; inp.walk = false; inp.crouch = false; inp.scope = false;
    if (this.mode === 'dummy') return this.dummy(dt);
    if (g.state === 'buy') { if (!this.bought && g.time >= this.buyAt) this.buy(); return this.lookAround(dt); }
    if (g.state === 'end' || g.state === 'over') return;
    if (a.primary && a.slot !== 'primary' && (a.ammo[a.primary]?.mag > 0 || a.ammo[a.primary]?.res > 0)) inp.slot = 'primary';
    // Ziel wählen
    const foes = g.actors.filter(t => t.alive && t.team !== a.team);
    let vis = null, vd = 1e9;
    for (const t of foes) if (g.canSee(a, t, 120)) { const d = dist2(a.pos, t.pos); if (t === this.target) { vis = t; break; } if (d < vd) { vd = d; vis = t; } }
    if (vis && vis !== this.target) {
      const known = this.team.know.get(vis.id); const expected = known && g.time - known.t < 2;
      // Wer still einen Winkel hält und schon in die richtige Richtung schaut, reagiert schneller
      const preAim = a.speed() < 0.6 && Math.abs(angDiff(yawTo(a.pos, vis.pos), a.yaw)) < 0.35;
      this.reactAt = g.time + this.D.react * (0.8 + Math.random() * 0.5) * (expected ? 0.75 : 1) * (preAim ? 0.7 : 1);
      const e = this.D.aimErr * (0.7 + Math.random() * 0.6) * (preAim ? 0.6 : 1) * D2R, ang = Math.random() * Math.PI * 2;
      this.err = { y: Math.cos(ang) * e, p: Math.sin(ang) * e * 0.6 };
      this.aimHead = Math.random() < this.D.head; this.stopShoot = Math.random() < this.D.stopToShoot; this.burst = 0;
    }
    this.target = vis; if (vis) this.lastSeenT = g.time;
    // Werkzeuge
    this.processUtil();
    // Knappe Zeit: trotz Gegner weiter entschärfen
    const c = g.core;
    if (c?.planted && g.side(a) === 'def' && dist2(a.pos, c.pos) < 1.5 && c.defuser === a && c.timer - (g.mode.defuseTime - c.defuseProg) < 1.2 + Math.random() * 0.5) { inp.use = true; return; }
    if (vis) return this.fight(vis, dt);
    // Kein Ziel: Bewegung nach Plan
    const goal = this.team.goalFor(a);
    if (a.ammo[a.weaponId] && a.ammo[a.weaponId].mag < a.weapon.mag * 0.35 && a.reloadT <= 0) inp.reload = true;
    let look = null;
    if (this.hurtBy && g.time - this.hurtT < 2) look = this.hurtBy.pos;
    else {
      const holding = goal && (goal.task === 'hold' || goal.task === 'post' || goal.task === 'stage');
      const k = this.team.recent(2).filter(k => (k.seen && dist2(k.pos, a.pos) < 30) || (!holding && k.heard && dist2(k.pos, a.pos) < 10)).sort((x, y) => y.t - x.t)[0];
      if (k && (!goal || goal.task !== 'plant' || g.core.carrier !== a)) look = k.pos;
    }
    if (!goal) return this.lookAround(dt);
    const arrived = this.moveTo(goal.pos, dt, goal.walk && dist2(a.pos, goal.pos) < 18);
    if (goal.task === 'plant' && g.core.carrier === a && siteAt(a.pos.x, a.pos.z) && (arrived || dist2(a.pos, goal.pos) < 2.5)) { inp.use = true; inp.mx = inp.mz = 0; }
    if (goal.task === 'defuse' && g.core.pos && dist2(a.pos, g.core.pos) < 1.5) { inp.use = true; inp.mx = inp.mz = 0; inp.crouch = false; }
    if (arrived) {
      if (goal.task === 'hold' && !this.trapDone) this.placeTrap();
      this.turnTo(look || goal.look || g.core.pos || a.pos, dt, 0.6);
      if (goal.task === 'post' || goal.task === 'hold') inp.crouch = this.diff !== 'easy' && (a.id % 3 === 0);
    } else {
      const lookPt = look || (this.path && this.path[this.pi]) || goal.pos;
      this.turnTo(lookPt, dt, look ? 0.6 : 1.2);
    }
  }
  dummy(dt) {
    const a = this.a, g = this.game, p = g.player, inp = a.input;
    if (p) { const y = yawTo(a.pos, p.pos); inp.yaw = y; }
    if (a.dummyIdx % 2 === 1) { inp.mx = Math.sin(g.time * 1.7 + a.dummyIdx) > 0 ? 1 : -1; }
    inp.crouch = a.dummyIdx === 4 && Math.sin(g.time * 0.8) > 0;
  }
  lookAround(dt) { const a = this.a; a.input.yaw += Math.sin(this.game.time * 0.4 + a.id) * dt * 0.2; }
  turnTo(p, dt, speedK = 1) {
    if (!p) return; const a = this.a, inp = a.input;
    const ty = yawTo(a.pos, p), e = a.eye(), tp = Math.atan2((p.y ?? 1.4) - e.y, Math.max(0.5, dist2(a.pos, p)));
    const max = this.D.turn * D2R * dt * speedK;
    inp.yaw += Math.max(-max, Math.min(max, angDiff(ty, inp.yaw)));
    inp.pitch += Math.max(-max, Math.min(max, tp - inp.pitch));
  }
  moveTo(pos, dt, walk) {
    const a = this.a, g = this.game, inp = a.input;
    if (!this.goal || dist2(this.goal, pos) > 1.2 || (this.repathT -= dt) <= 0 || !this.path) {
      this.goal = { x: pos.x, z: pos.z }; this.path = findPath(a.pos.x, a.pos.z, pos.x, pos.z); this.pi = 1; this.repathT = 3;
    }
    if (!this.path) return true;
    if (dist2(a.pos, pos) < 0.7) return true;
    let wp = this.path[this.pi];
    while (wp && dist2(a.pos, wp) < 0.65 && this.pi < this.path.length - 1) wp = this.path[++this.pi];
    if (!wp) return true;
    const dx = wp.x - a.pos.x, dz = wp.z - a.pos.z, l = Math.hypot(dx, dz) || 1;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
    inp.mz = (dx * fx + dz * fz) / l; inp.mx = (dx * rx + dz * rz) / l; inp.walk = !!walk;
    if (a.speed() < 0.6 && !a.using) { this.stuckT += dt; if (this.stuckT > 0.7) { inp.jump = true; this.stuckT = 0; this.path = null; } } else this.stuckT = 0;
    return false;
  }
  fight(t, dt) {
    const a = this.a, g = this.game, inp = a.input, w = a.weapon;
    const d = dist2(a.pos, t.pos);
    const aimY = t.pos.y + (this.aimHead ? (t.crouching ? 1.2 : 1.62) : (t.crouching ? 0.95 : 1.25));
    const tp = { x: t.pos.x + t.vel.x * 0.05, y: aimY, z: t.pos.z + t.vel.z * 0.05 };
    const e = a.eye();
    let ty = yawTo(a.pos, tp) + this.err.y, tpi = Math.atan2(tp.y - e.y, Math.max(0.3, dist2(e, tp))) + this.err.p;
    const rc = recoilAt(w, a.recoilIdx);
    ty += rc.yaw * D2R * this.D.spray; tpi -= rc.pitch * D2R * this.D.spray;
    const decay = Math.exp(-dt * 2.6);
    this.err.y = this.err.y * decay + (Math.random() - 0.5) * this.D.aimErr * 0.05 * D2R; this.err.p = this.err.p * decay + (Math.random() - 0.5) * this.D.aimErr * 0.03 * D2R;
    const max = this.D.turn * D2R * dt * (1 + Math.min(2, Math.abs(angDiff(ty, inp.yaw)) * 2));
    inp.yaw += Math.max(-max, Math.min(max, angDiff(ty, inp.yaw)));
    inp.pitch += Math.max(-max, Math.min(max, tpi - inp.pitch));
    const off = Math.hypot(angDiff(ty, inp.yaw), tpi - inp.pitch), tol = Math.atan2(this.aimHead ? 0.16 : 0.3, d) + 0.012;
    if (w.scope && d > 7) inp.scope = true;
    const am = a.ammo[a.weaponId];
    if (am && am.mag === 0) { if (am.res > 0) { inp.reload = true; this.retreat(t, dt); return; } }
    // Feuern mit Feuerstößen je nach Entfernung
    const ready = g.time >= this.reactAt && off < tol * (w.auto ? 2.2 : 1.4) && (!w.scope || a.scoped || d < 7);
    if (this.pauseT > 0) this.pauseT -= dt;
    if (ready && this.pauseT <= 0) {
      inp.fire = true;
      if (w.auto) { const lim = d > 28 ? 2 : d > 14 ? 5 : 12; if (g.time - a.lastShot < 0.02 + 1 / w.rate) this.burst++; if (this.burst >= lim) { this.burst = 0; this.pauseT = 0.18 + d * 0.006; } }
    }
    // Bewegung: stehen bleiben zum Schießen oder seitlich ausweichen
    if (this.stopShoot && (ready || a.recoilIdx > 0.5)) { inp.mx = 0; inp.mz = 0; }
    else { this.strafeT -= dt; if (this.strafeT <= 0) { this.strafe *= -1; this.strafeT = 0.35 + Math.random() * 0.5; } inp.mx = this.strafe; inp.walk = d > 20; }
    if (w.cls === 'Schrotflinte' && d > 10) inp.mz = 1;
    // Werfen bei bekanntem Gegner hinter Deckung
  }
  retreat(t, dt) {
    const a = this.a, inp = a.input, dx = a.pos.x - t.pos.x, dz = a.pos.z - t.pos.z, l = Math.hypot(dx, dz) || 1;
    const fx = -Math.sin(a.yaw), fz = -Math.cos(a.yaw), rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw);
    inp.mz = (dx * fx + dz * fz) / l; inp.mx = (dx * rx + dz * rz) / l + this.strafe * 0.5;
  }
  processUtil() {
    const a = this.a, g = this.game, inp = a.input;
    if (!this.util.length || g.state === 'end') return;
    const u = this.util[0]; if (g.time < u.at) return;
    this.util.shift();
    const tgt = u.target ? { x: u.target.x, y: u.target.y ?? 0.2, z: u.target.z } : null;
    if (tgt) { inp.yaw = yawTo(a.pos, tgt); }
    if (u.key.startsWith('N:')) { inp.throwNade = u.key.slice(2); inp.target = tgt; }
    else { inp.ability = u.key; inp.target = tgt; }
  }
  placeTrap() {
    const a = this.a; this.trapDone = true;
    const ab = a.agent.abilities.C; if (ab.kind !== 'trap' || a.charges.C <= 0) return;
    for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const d = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, h = rayWorld({ x: a.pos.x, y: 0.35, z: a.pos.z }, d, 2.8);
      if (h) { a.input.yaw = yaw; a.yaw = yaw; this.game.abilities.use(a, 'C'); return; }
    }
  }
  buy() {
    const a = this.a, g = this.game, plan = this.team.buyPlan; this.bought = true;
    const B = item => g.buyFor(a, item);
    const k = a.agent.abilities, role = a.agent.role;
    const abil = (n) => { for (const key of ['C', 'Q']) for (let i = 0; i < n; i++) B({ type: 'ability', id: key }); };
    if (plan === 'pistol') { B({ type: 'armor', id: 'light' }); abil(1); this.label = 'Pistolen'; }
    else if (plan === 'eco') { abil(1); if (a.credits > 1600 && Math.random() < 0.4) B({ type: 'weapon', id: 'riegel' }); this.label = 'Spart'; }
    else if (plan === 'force') {
      if (!a.primary) B({ type: 'weapon', id: Math.random() < 0.25 ? 'brecher' : (a.credits >= 3300 ? 'falke' : 'wespe') });
      B({ type: 'armor', id: a.credits >= 1400 ? 'heavy' : 'light' }); abil(1); this.label = 'Teilkauf';
    } else {
      if (!a.primary) B({ type: 'weapon', id: role === 'Aufklärung' && a.credits >= 5800 && Math.random() < 0.6 ? 'lanze' : 'falke' });
      B({ type: 'armor', id: 'heavy' }); abil(2);
      B({ type: 'nade', id: role === 'Kontrolle' || role === 'Flexibel' ? 'smoke' : 'flash' });
      this.label = 'Voll';
    }
    if (!a.primary && a.credits >= 900 && plan !== 'eco' && plan !== 'pistol') B({ type: 'weapon', id: 'wespe' });
    a.slot = a.primary ? 'primary' : 'secondary';
  }
}
