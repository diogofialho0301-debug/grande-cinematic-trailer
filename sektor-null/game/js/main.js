// Einstiegspunkt: lädt Grafik, Menüs und verbindet Spiellogik, Eingabe, Darstellung und Ton.
import * as THREE from 'three';
import { createRenderer, createPipeline } from './render.js';
import { buildWorld } from './world.js';
import { FX } from './fx.js';
import { Audio } from './audio.js';
import { makeWeapon, makeCharacter, setCharacterWeapon, animateCharacter, makeCore } from './models.js';
import { Game } from './game.js';
import { recoilAt, sellLast } from './actors.js';
import { Input, nextNade } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, loadRP, saveRP, DEFAULT_BINDS, keyName } from './settings.js';
import { MODES, AGENTS, WEAPONS, NADES, rankName } from './config.js';
import { rayWorld } from './physics.js';
import { SITES, SPAWN, P } from './map.js';

const $ = id => document.getElementById(id);
const D2R = Math.PI / 180;
const hex = n => '#' + n.toString(16).padStart(6, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const setLoad = (p, t) => { $('loadbar').style.width = p + '%'; $('loadtext').textContent = t; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

class Main {
  constructor() {
    this.settings = loadSettings();
    this.audio = new Audio(this.settings);
    this.game = null; this.specTarget = null; this.chars = new Map(); this.leagueResult = null;
    this.sel = { mode: 'ranked', agent: AGENTS[0].id };
    this.paused = false; this.buyOpen = false; this.wheelOpen = false; this.state = 'menu';
    this.vm = { kick: 0, side: 0, bob: 0, sway: { x: 0, y: 0 }, lastYaw: 0, lastPitch: 0, shots: 0, id: null };
    this.tmpV = new THREE.Vector3();
  }

  async boot() {
    setLoad(10, 'Starte Renderer …'); await nextFrame();
    this.renderer = createRenderer($('view'));
    this.camera = new THREE.PerspectiveCamera(this.settings.fov, innerWidth / innerHeight, 0.03, 1500);
    this.camera.rotation.order = 'YXZ';
    this.vmCamera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.01, 10);
    setLoad(25, 'Erzeuge Materialien und Karte …'); await nextFrame();
    this.buildScene(this.settings.quality);
    setLoad(75, 'Bereite Operatoren vor …'); await nextFrame();
    this.buildViewmodel();
    this.buildLineup();
    this.input = new Input(this.renderer.domElement, this.settings, {
      act: k => this.act(k), digit: n => this.digit(n), board: d => this.ui.showBoard(d && this.state === 'play'),
      wheel: dir => this.act(dir > 0 ? 'secondary' : 'primary'), lockChange: l => this.lockChange(l),
    });
    this.ui = new UI(this);
    this.buildMenu();
    setLoad(100, 'Fertig'); await nextFrame();
    $('loading').classList.add('hide'); $('menu').classList.remove('hide');
    this.renderer.domElement.addEventListener('click', () => { if (this.state === 'play' && !this.paused && !this.buyOpen && !this.input.locked) this.input.lock(); else if (this.state === 'play' && this.input.locked) this.cycleSpec(); });
    addEventListener('pointerdown', () => this.audio.init(), { once: true });
    addEventListener('keydown', () => this.audio.init(), { once: true });
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  buildScene(quality) {
    if (this.pipe) this.pipe.dispose();
    this.quality = quality;
    this.world = buildWorld(this.renderer, quality);
    this.scene = this.world.scene;
    this.fx = new FX(this.scene, this.settings);
    const tracer = this.fx.tracer.bind(this.fx);
    this.fx.tracer = (a, b) => tracer(new THREE.Vector3(a.x, a.y, a.z), new THREE.Vector3(b.x, b.y, b.z));
    if (!this.vmScene) this.vmScene = new THREE.Scene();
    this.vmScene.environment = this.scene.environment; this.vmScene.environmentIntensity = 0.15;
    this.pipe = createPipeline(this.renderer, this.scene, this.camera, this.vmScene, quality, this.vmCamera);
    this.coreModel = makeCore(); this.coreModel.visible = false; this.scene.add(this.coreModel);
    this.chars = new Map();
    if (this.lineup) this.buildLineup();
  }

  // ---------- Waffe in der Hand (eigene Szene, wird über die Welt gezeichnet) ----------
  buildViewmodel() {
    const s = this.vmScene;
    s.add(new THREE.HemisphereLight(0xd8e4ff, 0x3a3228, 0.9));
    const d = new THREE.DirectionalLight(0xfff1dc, 1.5); d.position.set(-1, 2, 0.5); s.add(d);
    this.vmRoot = new THREE.Group(); s.add(this.vmRoot);
    this.vmHold = new THREE.Group(); this.vmRoot.add(this.vmHold);
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x2f3236, roughness: 0.9 });
    const glove = new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.75 });
    const arm = (x, y, z, rx, ry) => { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.42, 4, 10), sleeve); m.rotation.x = Math.PI / 2; m.position.z = 0.22; g.add(m); const h = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.08), glove); g.add(h); g.position.set(x, y, z); g.rotation.set(rx, ry, 0); return g; };
    this.vmArmR = arm(0.0, -0.05, 0.03, 0.95, 0.15); this.vmArmL = arm(-0.04, 0.0, -0.22, 0.9, -0.7);
    this.vmHold.add(this.vmArmR, this.vmArmL);
    this.vmFlash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fx.dot, color: 0xffc070, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.vmFlash.scale.setScalar(0.18); this.vmFlash.visible = false;
    this.vmLight = new THREE.PointLight(0xffb15a, 0, 3, 2); s.add(this.vmLight);
  }
  setVmWeapon(id) {
    if (this.vm.id === id) return; this.vm.id = id;
    if (this.vmGun) this.vmHold.remove(this.vmGun);
    this.vmGun = makeWeapon(id); this.vmHold.add(this.vmGun);
    this.vmGun.traverse(o => { if (o.isMesh) o.castShadow = false; });
    this.vmGun.add(this.vmFlash); this.vmFlash.position.copy(this.vmGun.userData.muzzle);
    const pistol = WEAPONS[id].slot === 2;
    this.vmArmL.visible = !pistol || true;
    this.vmArmL.position.set(pistol ? -0.035 : -0.035, pistol ? -0.02 : 0.0, pistol ? 0.02 : -0.28);
    this.vm.draw = 1;
  }
  // Mündung der Hand-Waffe in Weltkoordinaten (eigene Kamera -> Bildschirmpunkt -> Weltstrahl)
  muzzleWorld() {
    if (!this.vmGun) return this.camera.position.clone();
    this.vmGun.updateWorldMatrix(true, false);
    const ndc = this.vmGun.localToWorld(this.vmGun.userData.muzzle.clone()).project(this.vmCamera);
    const p = new THREE.Vector3(ndc.x, ndc.y, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return this.camera.position.clone().addScaledVector(p, 0.9);
  }
  muzzleVm() { return this.vmGun.localToWorld(this.vmGun.userData.muzzle.clone()); }

  // ---------- Operatoren in der Menüszene ----------
  buildLineup() {
    if (this.lineup) this.scene.remove(this.lineup);
    this.lineup = new THREE.Group(); this.lineupChars = {};
    const base = P(21.5, 41);
    AGENTS.forEach((ag, i) => {
      const ch = makeCharacter(ag, 't1'); setCharacterWeapon(ch, ['falke', 'wespe', 'brecher', 'lanze', 'falke'][i]);
      ch.strip.emissive.setHex(ag.color);
      ch.root.position.set(base.x + (i - 2) * 1.3, 0, base.z); ch.root.rotation.y = 0;
      this.lineup.add(ch.root); this.lineupChars[ag.id] = ch;
    });
    this.lineupBase = base; this.scene.add(this.lineup);
  }

  // ---------- Menüs ----------
  buildMenu() {
    const s = this.settings;
    const show = id => { document.querySelectorAll('.panel').forEach(p => p.classList.add('hide')); $('p-' + id).classList.remove('hide'); this.menuView = id; };
    document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { this.audio.play('ui', null, 0.5, 1, 'ui'); show(b.dataset.go); }));
    show('modes');
    $('modes').innerHTML = Object.values(MODES).map(m => `<button class="mode ${m.id === this.sel.mode ? 'on' : ''}" data-m="${m.id}"><b>${esc(m.name)}</b><small>${esc(m.sub)}</small></button>`).join('');
    $('modes').querySelectorAll('.mode').forEach(b => b.addEventListener('click', () => { this.sel.mode = b.dataset.m; $('modes').querySelectorAll('.mode').forEach(x => x.classList.toggle('on', x === b)); }));
    const seg = (id, key, attr) => { const el = $(id); el.querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset[attr] === s[key]); b.addEventListener('click', () => { s[key] = b.dataset[attr]; saveSettings(s); el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); }); }); };
    seg('diff', 'difficulty', 'd'); seg('qual', 'quality', 'q');
    $('to-agents').addEventListener('click', () => show('agents'));
    $('agents').innerHTML = AGENTS.map(a => `<button class="agent ${a.id === this.sel.agent ? 'on' : ''}" data-a="${a.id}"><span class="ic" style="background:${hex(a.color)}">${esc(a.name[0])}</span><b>${esc(a.name)}</b><small>${esc(a.role)}</small></button>`).join('');
    const detail = () => {
      const a = AGENTS.find(x => x.id === this.sel.agent);
      $('agent-detail').innerHTML = `<p class="bio"><b style="color:${hex(a.color)}">${esc(a.name)}</b> · ${esc(a.role)} — ${esc(a.bio)}</p><p class="fine">Aussehen: ${esc(a.look)} · Art: ${esc(a.persona)}</p><div class="abl">${['C', 'Q', 'E', 'X'].map(k => { const x = a.abilities[k]; const meta = k === 'X' ? `Ultimativ · ${x.cost} Punkte` : k === 'E' ? `Signatur · gratis · lädt in ${x.recharge} s` : `${x.price} ¤ · max. ${x.charges}`; return `<div><kbd>${keyName(s.binds['ab' + k])}</kbd><b>${esc(x.name)}</b> <em>${meta}</em><p>${esc(x.desc)}</p></div>`; }).join('')}</div>`;
    };
    $('agents').querySelectorAll('.agent').forEach(b => b.addEventListener('click', () => { this.sel.agent = b.dataset.a; $('agents').querySelectorAll('.agent').forEach(x => x.classList.toggle('on', x === b)); detail(); }));
    detail();
    $('start').addEventListener('click', () => this.startMatch());
    this.ui.buildSettings($('settings'), k => this.settingChanged(k));
    this.ui.buildBinds($('binds'), this.input);
    $('about').innerHTML = ABOUT;
    this.updateRankBox();
    // Kaufmenü
    $('buy-close').addEventListener('click', () => this.openBuy(false));
    $('buy-items').addEventListener('click', e => { const b = e.target.closest('.bi'); if (!b || !this.game) return; if (this.game.buyFor(this.game.player, { type: b.dataset.t, id: b.dataset.id })) this.audio.play('ui', null, 0.6, 1.2, 'ui'); else this.audio.play('click', null, 0.6, 1, 'ui'); this.ui.buildBuy(); });
    $('buy-items').addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('.bi'); if (!b || !this.game) return; if (sellLast(this.game.player, { type: b.dataset.t, id: b.dataset.id })) this.audio.play('ui', null, 0.6, 0.8, 'ui'); this.ui.buildBuy(); });
    $('req').addEventListener('click', () => this.requestWeapon());
    // Pause, Ergebnis
    $('resume').addEventListener('click', () => this.setPause(false));
    $('leave').addEventListener('click', () => this.toMenu());
    $('p-settings-btn').addEventListener('click', () => { const ps = $('pause-settings'); ps.classList.toggle('hide'); if (!ps.classList.contains('hide')) this.ui.buildSettings(ps, k => this.settingChanged(k)); });
    $('r-again').addEventListener('click', () => { $('result').classList.add('hide'); this.startMatch(); });
    $('r-menu').addEventListener('click', () => this.toMenu());
  }
  settingChanged(k) {
    if (k === 'fov') { this.camera.fov = this.settings.fov; this.camera.updateProjectionMatrix(); }
    if (k.startsWith('vol')) this.audio.applyVolumes();
  }
  resetBinds() { this.settings.binds = { ...DEFAULT_BINDS }; saveSettings(this.settings); }
  updateRankBox() { const rp = loadRP(); $('m-rank').textContent = rankName(rp); $('m-rp').textContent = rp + ' RP'; }

  // ---------- Partie ----------
  async startMatch() {
    this.audio.init(); this.audio.musicStop();
    if (this.settings.quality !== this.quality) { $('loading').classList.remove('hide'); setLoad(30, 'Grafikqualität wird angewendet …'); await nextFrame(); this.buildScene(this.settings.quality); setLoad(100, 'Fertig'); await nextFrame(); $('loading').classList.add('hide'); }
    this.clearMatch();
    this.lineup.visible = false;
    this.leagueResult = null;
    this.game = new Game({ mode: this.sel.mode, difficulty: this.settings.difficulty, agentId: this.sel.agent, fx: this.fx, ui: null, audio: this.audio, settings: this.settings });
    this.game.ui = this.ui;
    for (const a of this.game.actors) { const ch = makeCharacter(a.agent, a.team); this.scene.add(ch.root); this.chars.set(a.id, ch); }
    this.ui.playerTracer = end => { const m = this.muzzleWorld(); this.fx.tracer(m, end); };
    this.state = 'play'; this.vm.shots = 0; this.vm.id = null;
    $('menu').classList.add('hide'); $('hud').classList.remove('hide'); $('result').classList.add('hide');
    this.input.enabled = true; this.input.dx = this.input.dy = 0; this.input.lock();
    this.ui.onRoundStart();
    if (this.game.teamAI) { const t = this.game.player.team; this.ui.onTeamPlan(t, this.game.teamAI[t].plan, this.game.side(this.game.player)); }
  }
  clearMatch() {
    for (const ch of this.chars.values()) this.scene.remove(ch.root);
    this.chars.clear(); this.fx.clearRound(); this.game?.abilities.reset();
    this.game = null; this.specTarget = null; this.ui.pings = [];
    for (const k in this.world.barriers) this.world.barriers[k].visible = false;
    this.coreModel.visible = false;
  }
  toMenu() {
    this.clearMatch(); this.state = 'menu'; this.paused = false; this.input.enabled = false; this.input.unlock();
    ['hud', 'pause', 'result', 'buy', 'board', 'wheel'].forEach(id => $(id).classList.add('hide'));
    $('menu').classList.remove('hide'); this.lineup.visible = true; this.buyOpen = false; this.updateRankBox();
    this.audio.musicStart('menu');
  }
  matchEnded(won) {
    const g = this.game, p = g.player; this.input.unlock(); this.input.enabled = false; this.openBuy(false);
    if (g.mode.league && p) {
      const before = loadRP(), my = g.actors.filter(a => a.team === p.team);
      const rank = my.slice().sort((a, b) => this.ui.acs(b) - this.ui.acs(a)).indexOf(p);
      const base = won ? 22 : -18, perf = Math.max(-6, Math.min(8, 4 - rank * 2 + (this.ui.acs(p) > 200 ? 2 : 0)));
      const diff = { easy: 0.6, normal: 1, hard: 1.3 }[g.difficulty];
      const delta = Math.round((base + perf) * (won ? diff : 1 / diff));
      const rp = Math.max(0, before + delta); saveRP(rp);
      this.leagueResult = { delta, base, perf, rp, rank: rankName(rp), rankChanged: rankName(rp) !== rankName(before) };
    }
  }

  // ---------- Eingabe-Aktionen ----------
  act(k) {
    const g = this.game, p = g?.player;
    if (k === 'escape') { if (this.wheelOpen) return this.toggleWheel(false); if (this.buyOpen) return this.openBuy(false); if (this.state === 'play' && g.state !== 'over') this.setPause(!this.paused); return; }
    if (!g || !p || this.paused || g.state === 'over') return;
    if (k === 'buy') { if (g.state === 'buy' || g.mode.training) this.openBuy(!this.buyOpen); else this.ui.toast('Kaufen nur in der Kaufphase'); return; }
    if (k === 'comms') return this.toggleWheel(!this.wheelOpen);
    if (!p.alive) return;
    const inp = p.input;
    if (k === 'reload') inp.reload = true;
    else if (k === 'primary') { if (p.primary) inp.slot = 'primary'; }
    else if (k === 'secondary') inp.slot = 'secondary';
    else if (k === 'nadeSel') { const n = nextNade(p); this.ui.toast(n ? NADES[n].name + ' ausgewählt' : 'Keine Granaten'); }
    else if (k === 'nadeThrow') { if (p.nades[p.nadeSel] > 0) inp.throwNade = p.nadeSel; else { const n = nextNade(p); if (n) inp.throwNade = n; else this.ui.toast('Keine Granaten'); } }
    else if ('CQEX'.includes(k) && k.length === 1) {
      const ab = p.agent.abilities[k];
      if (k === 'X' && p.ult < ab.cost) return this.ui.toast(`${ab.name}: ${p.ult}/${ab.cost} Punkte`);
      if (k !== 'X' && p.charges[k] <= 0) return this.ui.toast(k === 'E' && p.cd.E > 0 ? `${ab.name} lädt (${Math.ceil(p.cd.E)} s)` : `${ab.name}: keine Ladung – im Kaufmenü kaufen`);
      if (g.state === 'buy' && !['wall', 'trap'].includes(ab.kind)) return this.ui.toast('Fähigkeit erst nach der Kaufphase');
      inp.ability = k;
    } else if (k === 'ping') this.ping();
  }
  digit(n) {
    if (this.wheelOpen) { this.wheelCmd(n); return; }
    if (n === 3 && this.game?.player) this.act('nadeSel');
  }
  ping() {
    const p = this.game.player, e = p.eye(), d = p.dir();
    const h = rayWorld(e, d, 80); if (!h) return;
    const pos = { x: e.x + d.x * h.t, y: e.y + d.y * h.t, z: e.z + d.z * h.t };
    this.ui.pings.push({ pos, t: 4, label: 'Hier' }); if (this.ui.pings.length > 3) this.ui.pings.shift();
    this.audio.play('ui', null, 0.5, 1.4, 'ui'); this.ui.comms(p.name, 'Markierung gesetzt', 'ally');
  }
  toggleWheel(on) {
    this.wheelOpen = on; $('wheel').classList.toggle('hide', !on);
    if (on) $('wheel-list').innerHTML = WHEEL.map(w => `<li>${esc(w.t)}</li>`).join('');
  }
  wheelCmd(n) {
    const w = WHEEL[n - 1]; this.toggleWheel(false); if (!w) return;
    const g = this.game, p = g.player, ai = g.teamAI?.[p.team];
    this.ui.comms(p.name, w.t, 'ally');
    if (!ai) return;
    if (w.cmd) ai.command(w.cmd);
    const side = g.side(p), mate = g.actors.find(a => a.team === p.team && a.bot && a.alive);
    let reply = 'Verstanden.';
    if (w.cmd === 'A' || w.cmd === 'B') reply = side === 'atk' ? `Verstanden, wir gehen ${w.cmd}.` : `Rotiere nach ${w.cmd}.`;
    if (w.cmd === 'go') reply = side === 'atk' ? (ai.phase === 'execute' ? 'Wir sind schon drin!' : 'Los geht\'s!') : 'Wir verteidigen – kein Angriff nötig.';
    if (w.cmd === 'eco' || w.cmd === 'full' || w.cmd === 'force') reply = g.state === 'buy' ? 'Kaufe entsprechend.' : 'Gilt ab der nächsten Kaufphase.';
    if (w.id === 'help') reply = 'Bin unterwegs.';
    if (mate) setTimeout(() => this.ui.comms(mate.name, reply, 'ally'), 500 + Math.random() * 500);
  }
  requestWeapon() {
    const g = this.game, p = g.player;
    if (p.primary) return this.ui.toast('Du hast schon eine Hauptwaffe');
    const rich = g.actors.filter(a => a.team === p.team && a.bot && a.credits >= 3300).sort((a, b) => b.credits - a.credits)[0];
    if (!rich || g.state !== 'buy') { this.ui.comms('Team', 'Niemand hat genug Guthaben übrig.', 'ally'); return; }
    rich.credits -= 2900; p.giveWeapon('falke');
    this.ui.comms(rich.name, 'Hier, ein Falke für dich.', 'ally'); this.ui.buildBuy();
  }
  openBuy(on) {
    const g = this.game; if (!g?.player) return;
    if (on && !(g.state === 'buy' || g.mode.training)) on = false;
    this.buyOpen = on; $('buy').classList.toggle('hide', !on);
    if (on) { this.ui.buildBuy(); this.input.unlock(); }
    else if (this.state === 'play' && !this.paused && g.state !== 'over') this.input.lock();
  }
  setPause(on) {
    this.paused = on; $('pause').classList.toggle('hide', !on); $('pause-settings').classList.add('hide');
    if (on) { this.input.unlock(); this.openBuy(false); this.buyOpen = false; $('buy').classList.add('hide'); } else this.input.lock();
  }
  lockChange(locked) {
    if (!locked && this.state === 'play' && !this.buyOpen && !this.paused && this.game?.state !== 'over' && !this.input.capture) this.setPause(true);
  }
  cycleSpec() {
    const g = this.game, p = g?.player; if (!p || p.alive) return;
    const mates = g.actors.filter(a => a.team === p.team && a.alive); if (!mates.length) return;
    const i = mates.indexOf(this.specTarget); this.specTarget = mates[(i + 1) % mates.length];
  }
  viewActor() {
    const p = this.game?.player; if (!p) return null;
    if (p.alive) return p;
    if (!this.specTarget || !this.specTarget.alive) { this.specTarget = this.game.actors.find(a => a.team === p.team && a.alive) || null; }
    return this.specTarget || p;
  }
  project(pos) {
    const v = this.tmpV.set(pos.x, pos.y, pos.z).project(this.camera);
    if (v.z > 1 || v.z < -1) return null;
    const x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight;
    return { x: Math.max(20, Math.min(innerWidth - 20, x)), y: Math.max(40, Math.min(innerHeight - 20, y)) };
  }

  // ---------- Bildschleife ----------
  frame() {
    const now = performance.now(); let dt = Math.min(0.05, (now - this.last) / 1000); this.last = now;
    if (this.state === 'menu') this.menuCam(dt);
    else if (this.game) this.playFrame(dt);
    this.fx.update(dt); this.world.update(dt);
    this.pipe.render();
  }
  menuCam(dt) {
    this.menuT = (this.menuT || 0) + dt * (this.settings.reduceMotion ? 0.3 : 1);
    const c = this.camera;
    if (this.menuView === 'agents') {
      const b = this.lineupBase, ch = this.lineupChars[this.sel.agent];
      const tx = ch.root.position.x;
      c.position.lerp(this.tmpV.set(tx + 0.9, 1.55, b.z - 3.2), Math.min(1, dt * 3));
      c.lookAt(tx - 0.6, 1.15, b.z);
      for (const id in this.lineupChars) { const k = this.lineupChars[id]; k.root.rotation.y += ((id === this.sel.agent ? Math.sin(this.menuT * 0.6) * 0.5 : 0) - k.root.rotation.y) * Math.min(1, dt * 4); }
    } else {
      const t = this.menuT * 0.05, r = 38;
      c.position.set(Math.sin(t) * r, 22 + Math.sin(t * 0.7) * 4, Math.cos(t) * r);
      c.lookAt(0, 0, 0);
    }
  }
  playFrame(dt) {
    const g = this.game, p = g.player;
    if (!this.paused) {
      if (p && p.alive && this.input.locked && !this.buyOpen) this.input.apply(p, dt, g);
      else if (p) { const i = p.input; i.mx = i.mz = 0; i.fire = false; i.scope = false; i.use = false; i.jump = false; if (this.buyOpen) this.input.apply(p, 0, g), i.fire = false, i.mx = i.mz = 0; }
      const shots0 = p ? p.stats.shots : 0;
      let left = dt; while (left > 1e-4) { const s = Math.min(1 / 60, left); g.update(s); left -= s; }
      if (p && p.stats.shots !== shots0) this.onPlayerShot(p);
      if (this.buyOpen && g.state !== 'buy' && !g.mode.training) this.openBuy(false);
      if (this.buyOpen && (this._buyRefresh = (this._buyRefresh || 0) - dt) <= 0) { this._buyRefresh = 0.5; this.ui.buildBuy(); }
    }
    this.syncModels(dt);
    this.updateCamera(dt);
    this.ui.update(this.paused ? 0 : dt);
  }
  onPlayerShot(p) {
    this.input.shotFired();
    const w = p.weapon;
    this.vm.kick = Math.min(1.4, this.vm.kick + (w.slot === 2 ? 0.7 : w.id === 'lanze' || w.id === 'brecher' ? 1.3 : 0.45));
    this.vm.side = (Math.random() - 0.5) * 0.4;
    this.vmFlash.visible = true; this.vmFlash.material.rotation = Math.random() * 6; this.vmFlashT = 0.04;
    this.vmLight.position.copy(this.muzzleVm()); this.vmLight.intensity = 3;
  }
  syncModels(dt) {
    const g = this.game, p = g.player, view = this.viewActor();
    for (const a of g.actors) {
      const ch = this.chars.get(a.id); if (!ch) continue;
      const hidden = (a === view && a.alive) || (!a.alive && g.time - a.diedAt > 25);
      ch.root.visible = !hidden;
      if (hidden) continue;
      setCharacterWeapon(ch, a.weaponId);
      const ally = p ? a.team === p.team : a.team === 't1';
      ch.strip.emissive.set(ally ? 0x4fc3ff : this.settings.enemyColor);
      animateCharacter(ch, a, dt);
    }
    // Energiekern
    const c = g.core, cm = this.coreModel;
    if (c && !g.mode.training && (c.planted || c.pos)) {
      cm.visible = true; cm.position.set(c.pos.x, c.pos.y || 0, c.pos.z);
      const t = g.time, k = c.planted ? 1 + (1 - Math.max(0, c.timer) / g.mode.coreTimer) * 3 : 0.5;
      cm.userData.glowM.emissiveIntensity = 2 + Math.sin(t * 6 * k) * 1.5;
      cm.userData.ring.visible = c.planted; cm.userData.light.intensity = c.planted ? 4 + Math.sin(t * 6 * k) * 3 : 2;
      cm.rotation.y += dt * (c.planted ? 1.5 : 0.4);
    } else cm.visible = false;
    for (const k in this.world.barriers) this.world.barriers[k].visible = g.state === 'buy' && !g.mode.training;
  }
  updateCamera(dt) {
    const g = this.game, p = g.player, c = this.camera, a = this.viewActor();
    if (!a) return;
    const rm = this.settings.reduceMotion;
    const e = a.eye();
    let yaw = a.yaw, pitch = a.pitch;
    const w = a.weapon, rc = recoilAt(w, a.recoilIdx);
    yaw -= rc.yaw * D2R; pitch += rc.pitch * D2R;
    if (a !== p && a.alive) { // weiche Zuschauerkamera
      this.specYaw = this.specYaw == null ? yaw : this.specYaw + angDiff(yaw, this.specYaw) * Math.min(1, dt * 12);
      yaw = this.specYaw;
    } else this.specYaw = null;
    const sp = a.speed(), moving = a.onGround && sp > 0.5;
    this.vm.bob += dt * sp * 1.8;
    const bobY = rm ? 0 : Math.sin(this.vm.bob * 2) * 0.012 * Math.min(1, sp / 5) * (moving ? 1 : 0);
    if (!a.alive) { // Tot und kein Mitspieler: Kamera sinkt
      c.position.set(e.x, Math.max(0.4, e.y - 1), e.z);
    } else c.position.set(e.x, e.y + bobY, e.z);
    c.rotation.set(pitch, yaw, 0, 'YXZ');
    if (!rm && a.alive) c.rotation.z = -angDiff(a.yaw, this.vm.lastYaw || a.yaw) * 0.6;
    const zoom = a.scoped ? (w.scope || 1) : 1;
    const fov = this.settings.fov / zoom;
    if (Math.abs(c.fov - fov) > 0.01) { c.fov = fov; c.updateProjectionMatrix(); }
    if (g.player) this.audio.setListener({ x: e.x, y: e.y, z: e.z }, yaw);
    // Waffe in der Hand
    const showVm = a.alive && !a.scoped;
    this.vmRoot.visible = showVm;
    if (showVm) {
      this.setVmWeapon(a.weaponId);
      const dy = angDiff(a.yaw, this.vm.lastYaw ?? a.yaw), dp = a.pitch - (this.vm.lastPitch ?? a.pitch);
      this.vm.lastYaw = a.yaw; this.vm.lastPitch = a.pitch;
      const swayK = rm ? 0 : 1;
      this.vm.sway.x += (Math.max(-0.04, Math.min(0.04, dy * 0.6)) * swayK - this.vm.sway.x) * Math.min(1, dt * 10);
      this.vm.sway.y += (Math.max(-0.04, Math.min(0.04, -dp * 0.6)) * swayK - this.vm.sway.y) * Math.min(1, dt * 10);
      this.vm.kick = Math.max(0, this.vm.kick - dt * 7);
      this.vm.draw = Math.max(0, (this.vm.draw || 0) - dt * 3.5);
      const reload = a.reloadT > 0 ? Math.sin(Math.min(1, a.reloadT / w.reload) * Math.PI) : 0;
      const bx = rm ? 0 : Math.sin(this.vm.bob) * 0.012 * Math.min(1, sp / 5);
      const h = this.vmHold;
      const pistol = w.slot === 2, hx = pistol ? 0.13 : 0.17, hy = pistol ? -0.13 : -0.17, hz = pistol ? -0.5 : -0.58;
      h.position.set(hx + this.vm.sway.x + bx, hy + this.vm.sway.y + bobY * 0.5 - reload * 0.12 - this.vm.draw * 0.25 - (a.crouching ? 0.01 : 0), hz + this.vm.kick * 0.045);
      h.rotation.set(this.vm.kick * 0.09 + reload * 0.5 - this.vm.draw * 0.6, this.vm.kick * this.vm.side * 0.1, reload * 0.6);
    } else { this.vm.lastYaw = a.yaw; this.vm.lastPitch = a.pitch; }
    if ((this.vmFlashT -= dt) <= 0) { this.vmFlash.visible = false; this.vmLight.intensity = 0; }
  }
}

function angDiff(a, b) { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

const WHEEL = [
  { t: 'Wir gehen A', cmd: 'A' }, { t: 'Wir gehen B', cmd: 'B' }, { t: 'Sparrunde – nichts kaufen', cmd: 'eco' },
  { t: 'Vollkauf', cmd: 'full' }, { t: 'Jetzt los, ausführen!', cmd: 'go' }, { t: 'Brauche Hilfe hier', id: 'help' },
];

const ABOUT = `
<h3>Spielbar in diesem Prototyp</h3>
<ul class="fine-list">
<li>Bewegung: Laufen, Gehen (leise), Ducken, Springen, Stufen, präzises Schießen nur im Stand bzw. langsam</li>
<li>6 Waffen mit festen Rückstoßmustern, Trefferzonen (Kopf/Körper/Beine), Durchschuss durch Holz, Westen</li>
<li>5 Granatentypen, 5 Operatoren mit je 4 Fähigkeiten (C/Q/E/X), Ultimative Punkte</li>
<li>Rundenablauf: Kaufphase, Energiekern platzieren/entschärfen mit Zwischenstand, Seitenwechsel, Verlängerung</li>
<li>Wirtschaft: Siegprämie, steigender Verlustbonus, Abschussprämie, Team-Kaufplan, Waffe anfordern</li>
<li>Bots in 3 Stufen mit Teamplan, Hören/Sehen (nur faire Informationen), Rotation, Nachkontrolle, Fähigkeiten</li>
<li>Modi: Rangliste (lokale Prototyp-Wertung), Locker, Schnelles Spiel, Einzelne Runde, Training</li>
<li>HUD, Minikarte, Kaufmenü, Punktetafel, Ergebnis, Schnellkommunikation, Markieren</li>
<li>Barrierefreiheit: Tastenbelegung, Empfindlichkeit, FOV, Gegnerfarbe, Textgröße, Untertitel, sichtbare Geräusche, weniger Bewegung, Umschalten statt Halten, Controller</li>
</ul>
<h3>Noch nicht umgesetzt (geplant)</h3>
<ul class="fine-list">
<li>Online-Mehrspieler, Matchmaking, Server – <b>nicht vorhanden</b></li>
<li>Anti-Cheat – <b>nicht vorhanden</b> (nur als Konzept im Design-Dokument)</li>
<li>Echte Konten, Ranglisten auf Servern, Freunde, Gruppen</li>
<li>Waffen fallen lassen/aufheben, Türen, Wiederholungen, Zuschauermodus für fremde Partien</li>
<li>Professionelle 3D-Modelle, Animationen, Sprachaufnahmen und Musik (alles hier ist prozedural erzeugt)</li>
<li>Die zwei weiteren Karten (nur beschrieben)</li>
</ul>`;

const main = new Main();
window.__sn = main;
main.boot().catch(e => { console.error(e); setLoad(100, 'Fehler beim Laden: ' + e.message); });
