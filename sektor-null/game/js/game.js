// Partie- und Rundenlogik, Wirtschaft, Kern, Wahrnehmung. Läuft auch ohne Grafik (Simulation).
import { MODES, OVERTIME, ECON, AGENTS, ULT_POINTS, SOUND_RANGE, WEAPONS } from './config.js';
import { Actor, updateMovement, updateWeapon, applyDamage, buy } from './actors.js';
import { Abilities } from './abilities.js';
import { SPAWN, SITES, siteAt, cx, cz, CELL, P } from './map.js';
import { segmentClear, buildWorldBoxes } from './physics.js';
import { TeamAI, BotBrain } from './bots.js';

export class Game {
  constructor(o) {
    this.mode = MODES[o.mode] || MODES.ranked;
    this.difficulty = o.difficulty || 'normal';
    this.fx = o.fx || null; this.ui = o.ui || null; this.audio = o.audio || null; this.settings = o.settings || {};
    this.friendlyFire = false;
    this.time = 0; this.state = 'buy'; this.stateT = 0; this.roundNo = 0; this.roundId = 0;
    this.score = { t1: 0, t2: 0 }; this.sides = { t1: o.startSide || 'atk', t2: o.startSide === 'def' ? 'atk' : 'def' };
    this.lossStreak = { t1: 0, t2: 0 }; this.history = [];
    this.inOT = false; this.otPlayed = 0;
    this.sounds = []; this.core = null; this.feed = [];
    this.abilities = new Abilities(this);
    buildWorldBoxes();
    this.actors = [];
    const pa = AGENTS.find(a => a.id === o.agentId) || AGENTS[0];
    this.player = o.noPlayer ? null : new Actor({ name: o.playerName || 'Du', team: 't1', agent: pa, isPlayer: true });
    if (this.player) this.actors.push(this.player);
    if (this.mode.training) {
      for (let i = 0; i < 6; i++) { const b = new Actor({ name: 'Ziel ' + (i + 1), team: 't2', agent: AGENTS[i % 5] }); b.bot = new BotBrain(b, null, this, 'dummy'); b.dummyIdx = i; this.actors.push(b); }
    } else {
      const mates = AGENTS.filter(a => a !== pa);
      const n1 = this.player ? 4 : 5;
      (this.player ? mates : AGENTS).slice(0, n1).forEach(ag => this.actors.push(new Actor({ name: ag.name.split(' ')[0], team: 't1', agent: ag })));
      shuffle([...AGENTS]).forEach(ag => this.actors.push(new Actor({ name: ag.name.split(' ')[0], team: 't2', agent: ag })));
      this.teamAI = { t1: new TeamAI(this, 't1'), t2: new TeamAI(this, 't2') };
      for (const a of this.actors) if (!a.isPlayer) a.bot = new BotBrain(a, this.teamAI[a.team], this, this.difficulty);
    }
    for (const a of this.actors) { a.credits = this.mode.startCredits; a.resetLoadout(); }
    this.startRound();
  }
  side(a) { return this.sides[a.team]; }
  teamOfSide(s) { return this.sides.t1 === s ? 't1' : 't2'; }
  isFrozen() { return this.state === 'over'; }
  alive(side) { return this.actors.filter(a => a.alive && this.side(a) === side); }
  spawnRect(a) {
    const s = SPAWN[this.side(a)]; if (!s) return null;
    return { x0: cx(s.c0) - CELL / 2 + 0.4, x1: cx(s.c1) + CELL / 2 - 0.4, z0: cz(s.r0) - CELL / 2 + 0.4, z1: cz(s.r1) + CELL / 2 - 0.4 };
  }

  // ---------- Runden ----------
  startRound() {
    this.roundNo++; this.roundId++;
    this.abilities.reset(); this.fx?.clearRound?.(); this.sounds = [];
    if (this.inOT) for (const a of this.actors) a.credits = OVERTIME.credits;
    this.firstKill = false; this.roundEvents = [];
    if (this.mode.training) { this.setupTraining(); return; }
    for (const side of ['atk', 'def']) {
      const team = this.teamOfSide(side), sp = SPAWN[side];
      this.actors.filter(a => a.team === team).forEach((a, i) => {
        if (!a.alive) a.resetLoadout();
        Object.assign(a, { alive: true, hp: 100, using: 0, slowT: 0, blindT: 0, overT: 0, healT: 0, jammedT: 0, revealT: -9, dashT: 0, scoped: false, reloadT: 0, recoilIdx: 0, dmgFrom: {}, boughtThisRound: [] });
        a.stats.roundDmg = 0;
        const p = sp.points[i % sp.points.length];
        a.pos = { x: p.x, y: 0, z: p.z }; a.vel = { x: 0, y: 0, z: 0 }; a.yaw = sp.face; a.pitch = 0; a.input.yaw = sp.face; a.input.pitch = 0;
        a.charges.E = a.agent.abilities.E.charges; a.cd.E = 0;
        a.slot = a.primary ? 'primary' : 'secondary';
        for (const id of [a.primary, a.secondary]) if (id) a.ammo[id] = { mag: WEAPONS[id].mag, res: WEAPONS[id].reserve };
      });
    }
    const atk = this.actors.filter(a => this.side(a) === 'atk');
    const carrier = atk[Math.floor(Math.random() * atk.length)];
    this.core = { carrier, pos: null, planted: false, site: null, timer: 0, defuseProg: 0, defuser: null, planter: null, plantedAt: 0 };
    this.state = 'buy'; this.stateT = this.mode.buyTime;
    for (const t of ['t1', 't2']) this.teamAI?.[t].onRoundStart();
    for (const a of this.actors) a.bot?.onRoundStart();
    this.ui?.onRoundStart?.();
  }
  setupTraining() {
    const p = this.player; p.alive = true; p.hp = 100; p.credits = 9000;
    p.pos = { x: P(21.5, 21).x, y: 0, z: P(21.5, 21).z }; p.yaw = Math.PI; p.input.yaw = Math.PI;
    if (!p.primary) p.giveWeapon('falke');
    const spots = [P(21.5, 27), P(20, 32), P(23, 36), P(19.5, 24.5), P(23.5, 30), P(21.5, 34)];
    this.actors.filter(a => a.bot?.mode === 'dummy').forEach((d, i) => { d.home = spots[i]; d.pos = { x: spots[i].x, y: 0, z: spots[i].z }; d.alive = true; d.hp = 100; d.armor = i % 2 ? 50 : 0; d.yaw = 0; d.input.yaw = 0; });
    this.state = 'live'; this.stateT = 1e9; this.core = { carrier: null, planted: false };
    this.trainStats = { shots: 0, hits: 0, heads: 0, kills: 0, ttk: [] };
  }
  endRound(winSide, reason) {
    if (this.state === 'end' || this.state === 'over') return;
    const winTeam = this.teamOfSide(winSide), loseTeam = winTeam === 't1' ? 't2' : 't1';
    this.state = 'end'; this.stateT = this.mode.endTime;
    this.score[winTeam]++; if (this.inOT) this.otPlayed++;
    this.lossStreak[winTeam] = 0; this.lossStreak[loseTeam]++;
    const lossBonus = Math.min(ECON.lossMax, ECON.lossBase + ECON.lossStep * (this.lossStreak[loseTeam] - 1));
    for (const a of this.actors) {
      if (a.team === winTeam) a.credits += ECON.win;
      else if (!(reason === 'time' && ECON.timeoutSurvivorPenalty && a.alive && this.side(a) === 'atk')) a.credits += lossBonus;
      if (this.core?.planted && this.side(a) === 'atk') a.credits += ECON.plantTeam;
      a.credits = Math.min(ECON.max, a.credits);
    }
    this.history.push({ winTeam, winSide, reason, round: this.roundNo });
    for (const t of ['t1', 't2']) this.teamAI?.[t].onRoundEnd(winTeam === t, reason);
    this.ui?.onRoundEnd?.(winTeam, winSide, reason);
    if (this.player) this.audio?.play(winTeam === this.player.team ? 'win' : 'lose', null, 0.8, 1, 'ui');
  }
  nextRoundOrOver() {
    const m = this.mode, played = this.score.t1 + this.score.t2;
    let winner = null;
    if (!this.inOT) {
      for (const t of ['t1', 't2']) if (this.score[t] >= m.winRounds) winner = t;
      if (!winner && m.overtime && this.score.t1 === m.winRounds - 1 && this.score.t2 === m.winRounds - 1) { this.inOT = true; this.otPlayed = 0; this.ui?.banner('Verlängerung', 'Zwei Runden Vorsprung nötig · 5.000 Guthaben pro Runde'); }
    } else {
      const diff = this.score.t1 - this.score.t2;
      if (Math.abs(diff) >= OVERTIME.leadNeeded) winner = diff > 0 ? 't1' : 't2';
      else if (this.otPlayed >= OVERTIME.maxRoundsBeforeSuddenDeath && diff !== 0) winner = diff > 0 ? 't1' : 't2';
      else if (this.otPlayed >= OVERTIME.maxRoundsBeforeSuddenDeath) this.ui?.banner('Entscheidungsrunde', 'Die nächste Runde entscheidet');
    }
    if (winner) { this.matchOver(winner); return; }
    if (this.inOT) this.swapSides(false);
    else if (played === m.swapAfter) { this.swapSides(true); this.ui?.banner('Seitenwechsel', 'Guthaben und Ausrüstung werden zurückgesetzt'); }
    this.startRound();
  }
  swapSides(reset) {
    this.sides = { t1: this.sides.t2, t2: this.sides.t1 };
    if (reset) for (const a of this.actors) { a.credits = this.mode.startCredits; a.resetLoadout(); a.ult = 0; a.alive = true; }
    this.lossStreak = { t1: 0, t2: 0 };
  }
  matchOver(winner) {
    this.state = 'over'; this.winner = winner;
    this.ui?.onMatchOver?.(winner);
  }

  // ---------- Hauptschleife ----------
  update(dt) {
    if (this.state === 'over') return;
    this.time += dt;
    const now = this.time;
    this.sounds = this.sounds.filter(s => now - s.t < 0.6);
    if (this.teamAI) for (const t of ['t1', 't2']) this.teamAI[t].update(dt);
    for (const a of this.actors) {
      if (a.bot && a.alive) a.bot.think(dt);
      if (!a.alive) continue;
      updateMovement(a, dt, this);
      updateWeapon(a, dt, this);
      const inp = a.input;
      if (inp.ability) { this.abilities.use(a, inp.ability, inp.target); inp.ability = null; inp.target = null; }
      if (inp.throwNade) { if (this.state !== 'buy' && this.state !== 'end') this.abilities.throwNade(a, inp.throwNade, inp.target); inp.throwNade = null; inp.target = null; }
      this.objective(a, dt);
    }
    this.abilities.update(dt);
    this.perception();
    // Zeitsteuerung
    if (this.mode.training) { this.trainingUpdate(dt); return; }
    this.stateT -= dt;
    if (this.state === 'buy' && this.stateT <= 0) { this.state = 'live'; this.stateT = this.mode.roundTime; this.ui?.onLive?.(); for (const t of ['t1', 't2']) this.teamAI?.[t].onLive(); }
    else if (this.state === 'live' && this.stateT <= 0) this.endRound('def', 'time');
    else if (this.state === 'planted') {
      this.core.timer -= dt;
      const left = this.core.timer, iv = left > 20 ? 1 : left > 10 ? 0.5 : left > 4 ? 0.25 : 0.12;
      if ((this._beep = (this._beep || 0) - dt) <= 0) { this._beep = iv; this.soundAt(this.core.pos, 'beep', SOUND_RANGE.plant, { kind: 'core' }); }
      if (this.core.timer <= 0) this.detonate();
    } else if (this.state === 'end' && this.stateT <= 0) this.nextRoundOrOver();
    this.checkRoundEnd();
  }
  trainingUpdate() {
    for (const d of this.actors) if (d.bot?.mode === 'dummy' && !d.alive && this.time - d.diedAt > 1.5) { d.alive = true; d.hp = 100; d.armor = d.dummyIdx % 2 ? 50 : 0; d.pos = { x: d.home.x, y: 0, z: d.home.z }; d.spawnT = this.time; }
  }
  checkRoundEnd() {
    if (this.state !== 'live' && this.state !== 'planted') return;
    const atk = this.alive('atk').length, def = this.alive('def').length;
    if (this.state === 'live') { if (!atk) this.endRound('def', 'elim'); else if (!def) this.endRound('atk', 'elim'); }
    else if (!def) this.endRound('atk', 'elim');
  }

  // ---------- Kern ----------
  objective(a, dt) {
    const c = this.core; if (!c || this.mode.training) return;
    const side = this.side(a);
    // Aufheben
    if (side === 'atk' && !c.carrier && !c.planted && c.pos && Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 1.3) { c.carrier = a; c.pos = null; this.soundAt(a.pos, 'click', 10); if (a.isPlayer) this.ui?.toast('Du trägst den Energiekern'); }
    const use = a.input.use;
    if (side === 'atk' && c.carrier === a && this.state === 'live') {
      const site = siteAt(a.pos.x, a.pos.z);
      if (use && site && a.onGround) {
        if (a.using === 0) this.soundAt(a.pos, 'defuse', SOUND_RANGE.plant, { kind: 'plant' });
        a.using += dt; a.vel.x = a.vel.z = 0;
        if (a.using >= this.mode.plantTime) this.plant(a, site);
      } else a.using = 0;
    } else if (side === 'def' && this.state === 'planted') {
      const near = Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 1.7;
      if (use && near && a.onGround && (!c.defuser || c.defuser === a)) {
        if (!c.defuser) this.soundAt(a.pos, 'defuse', SOUND_RANGE.defuse, { kind: 'defuse' });
        c.defuser = a; a.using = 1; a.vel.x = a.vel.z = 0;
        c.defuseProg += dt;
        if (c.defuseProg >= this.mode.defuseTime) this.defused(a);
      } else if (c.defuser === a) {
        c.defuser = null; a.using = 0;
        c.defuseProg = c.defuseProg >= this.mode.defuseCheckpoint ? this.mode.defuseCheckpoint : 0;
      }
    } else a.using = 0;
  }
  plant(a, site) {
    const c = this.core; a.using = 0;
    Object.assign(c, { planted: true, site, pos: { x: a.pos.x, y: a.pos.y, z: a.pos.z }, carrier: null, timer: this.mode.coreTimer, planter: a, plantedAt: this.time, defuseProg: 0 });
    a.stats.plants++; a.ult = Math.min(9, a.ult + ULT_POINTS.plant);
    this.state = 'planted';
    this.ui?.onPlant?.(site, a);
    for (const t of ['t1', 't2']) this.teamAI?.[t].onPlant(site);
  }
  defused(a) {
    a.using = 0; a.stats.defuses++; a.ult = Math.min(9, a.ult + ULT_POINTS.defuse);
    a.credits = Math.min(ECON.max, a.credits + ECON.defuseBonus);
    this.core.defused = true; this.core.defuser = null;
    this.ui?.toast(`${a.name} hat den Kern entschärft`);
    this.endRound('def', 'defuse');
  }
  detonate() {
    const c = this.core; this.fx?.explosion?.(c.pos, 8); this.soundAt(c.pos, 'boom', 200);
    for (const a of this.actors) if (a.alive && Math.hypot(a.pos.x - c.pos.x, a.pos.z - c.pos.z) < 14) { a.hp = 0; this.kill(a, null, { weapon: 'Kern' }); }
    this.endRound('atk', 'detonate');
  }

  // ---------- Schaden ----------
  damage(t, dmg, src, info = {}) {
    if (!t.alive || this.state === 'over' || dmg <= 0) return;
    if (src && t.team === src.team && t !== src && !this.friendlyFire) return;
    const before = t.hp;
    const real = applyDamage(t, dmg, this);
    if (src && src !== t) {
      src.stats.dmg += Math.min(real, before); src.stats.roundDmg += Math.min(real, before);
      const r = t.dmgFrom[src.id] || (t.dmgFrom[src.id] = { dmg: 0, t: 0 }); r.dmg += real; r.t = this.time;
      if (!info.dot) { src.stats.hits++; if (info.zone === 'head') src.stats.hs++; }
      if (this.mode.training && src.isPlayer && !info.dot) { this.trainStats.hits++; if (info.zone === 'head') this.trainStats.heads++; }
    }
    t.lastHurt = this.time; t.lastHurtBy = src;
    if (t.bot && src && src !== t) t.bot.onHurt(src);
    if (src?.isPlayer && src !== t) this.ui?.hitMarker?.(info.zone === 'head', t.hp <= 0, info);
    if (t.isPlayer && src && src !== t) this.ui?.damageFrom?.(src.pos, real);
    if (t.hp <= 0) this.kill(t, src, info);
  }
  kill(t, src, info = {}) {
    if (!t.alive) return;
    t.alive = false; t.hp = 0; t.using = 0; t.diedAt = this.time; t.scoped = false;
    if (this.core?.carrier === t) { this.core.carrier = null; this.core.pos = { x: t.pos.x, y: t.pos.y, z: t.pos.z }; this.ui?.toast?.('Energiekern fallen gelassen'); }
    if (this.core?.defuser === t) this.core.defuser = null;
    if (this.mode.training) { if (src?.isPlayer) { this.trainStats.kills++; this.trainStats.ttk.push(this.time - (t.spawnT || 0)); } this.ui?.killFeed?.(src, t, info, false); return; }
    t.stats.d++; t.ult = Math.min(9, t.ult + ULT_POINTS.death);
    if (src && src !== t && src.team !== t.team) {
      src.stats.k++; src.ult = Math.min(9, src.ult + ULT_POINTS.kill); src.credits = Math.min(ECON.max, src.credits + ECON.kill);
      if (!this.firstKill) { this.firstKill = true; src.stats.fk++; }
      if (src.overT > 0) { src.charges.E = 1; src.cd.E = 0; }
      for (const id in t.dmgFrom) {
        const r = t.dmgFrom[id], a = this.actors.find(x => x.id == id);
        if (a && a !== src && a.team === src.team && r.dmg >= 25 && this.time - r.t < 8) a.stats.a++;
      }
    }
    this.ui?.killFeed?.(src, t, info, false);
    if (src?.isPlayer && src !== t) this.audio?.play('kill', null, 0.6, 1, 'ui');
    for (const k of ['t1', 't2']) this.teamAI?.[k].onDeath(t, src);
    this.checkRoundEnd();
  }

  // ---------- Ton als Spielinformation ----------
  sound(a, type, vol = 1, buf = null) {
    const range = SOUND_RANGE[type] ?? 20;
    const pos = { x: a.pos.x, y: a.pos.y + 1, z: a.pos.z };
    if (range > 0) this.sounds.push({ pos, type, team: a.team, range, t: this.time, actor: a });
    let name = buf;
    if (!name) name = type === 'run' ? (this.isMetal(a.pos) ? 'stepM' : 'stepC') : type === 'land' || type === 'jump' ? 'land' : type === 'reload' ? 'magOut' : 'whoosh';
    const v = type === 'run' ? 0.5 * (a.isPlayer ? 0.6 : 1) : vol;
    this.audio?.play(name, a.isPlayer ? null : pos, v);
    if (!a.isPlayer) this.ui?.soundCue?.(pos, type, range, a);
  }
  soundAt(pos, buf, range, extra = {}) {
    this.sounds.push({ pos: { x: pos.x, y: pos.y || 1, z: pos.z }, type: extra.kind || 'ability', team: extra.fakeTeam || null, range, t: this.time, fake: !!extra.fakeTeam });
    this.audio?.play(buf, { x: pos.x, y: pos.y || 1, z: pos.z }, 0.9);
    this.ui?.soundCue?.(pos, extra.kind || 'ability', range, extra.owner || null);
  }
  isMetal(p) { return siteAt(p.x, p.z) === 'A'; }
  onShot(a, w) {
    const pos = a.eye();
    this.sounds.push({ pos, type: 'shot', team: a.team, range: SOUND_RANGE.shot, t: this.time, actor: a });
    this.audio?.play(w.id, a.isPlayer ? null : pos, a.isPlayer ? 0.55 : 1);
    if (this.mode.training && a.isPlayer) this.trainStats.shots++;
    if (!a.isPlayer) { const d = a.dir(); this.fx?.muzzle?.({ x: pos.x + d.x * 0.7, y: pos.y - 0.25 + d.y * 0.7, z: pos.z + d.z * 0.7 }); this.ui?.soundCue?.(pos, 'shot', SOUND_RANGE.shot, a); }
    this.ui?.onShot?.(a, w);
  }
  onTracer(a, end) {
    if (!this.fx) return;
    if (a.isPlayer) { this.ui?.playerTracer?.(end); return; }
    const e = a.eye(), d = a.dir();
    this.fx.tracer({ x: e.x + d.x * 0.8, y: e.y - 0.25, z: e.z + d.z * 0.8, isV: 1 }, end);
  }
  onAbility(a, key, ab) { if (a.isPlayer) this.ui?.onAbility?.(key); }
  onPlayerBlind(dur) { this.ui?.blind?.(dur); this.audio?.play('ring', null, Math.min(1, dur / 2)); }

  // ---------- Sicht ----------
  canSee(v, t, fov = 120) {
    if (!t.alive || !v.alive) return false;
    const e = v.eye(), dx = t.pos.x - e.x, dz = t.pos.z - e.z, dist = Math.hypot(dx, dz);
    if (dist > 85) return false;
    if (v.blindT > 0.5) return dist < 2.5;
    const f = v.dir(v.yaw, 0), cos = (dx * f.x + dz * f.z) / (dist || 1);
    if (cos < Math.cos(fov / 2 * Math.PI / 180)) return false;
    for (const h of [t.crouching ? 1.2 : 1.6, 1.0]) {
      const p = { x: t.pos.x, y: t.pos.y + h, z: t.pos.z };
      if (segmentClear(e, p) && !this.abilities.smokeBlocks(e, p)) return true;
    }
    return false;
  }
  perception() {
    if ((this._perc = (this._perc || 0) - 1) > 0) return; this._perc = 3;
    for (const v of this.actors) {
      if (!v.alive) continue;
      for (const t of this.actors) if (t.team !== v.team && t.alive && this.canSee(v, t, v.isPlayer ? 100 : 120)) { t.spotted[v.team] = this.time; this.teamAI?.[v.team].see(t, v); }
    }
  }
  reveal(t, team, dur) { t.revealT = this.time + dur; t.spotted[team] = this.time + dur; this.teamAI?.[team].see(t, null, true); }

  // Für Kaufbildschirm/Bots
  buyFor(a, item) { if (this.state !== 'buy' && !this.mode.training) return false; return buy(a, item, this); }
  teamMates(a) { return this.actors.filter(x => x.team === a.team && x !== a); }
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
