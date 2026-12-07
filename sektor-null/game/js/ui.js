// Benutzeroberfläche: Menüs, HUD, Minikarte, Kaufmenü, Punktetafel, Ergebnis, Einstellungen.
import { WEAPONS, ARMOR, NADES, AGENTS, MODES, DIFFICULTY, rankName, ECON } from './config.js';
import { GRID, W, H, CELL, cx, cz, SITES, siteAt, cellOf } from './map.js';
import { BIND_LABELS, keyName, saveSettings } from './settings.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtT = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };
const hex = n => '#' + n.toString(16).padStart(6, '0');
const REASON = { elim: 'Alle Gegner ausgeschaltet', time: 'Zeit abgelaufen', defuse: 'Kern entschärft', detonate: 'Kern gezündet' };

export class UI {
  constructor(main) {
    this.main = main; this.s = main.settings;
    this.mm = $('minimap'); this.mmx = this.mm.getContext('2d');
    this.mapImg = this.renderMapImage();
    this.toastT = 0; this.bannerT = 0; this.subT = 0; this.cues = []; this.dmgs = []; this.pings = [];
    this.applyStyle();
  }
  get g() { return this.main.game; }
  get p() { return this.main.game?.player; }
  applyStyle() {
    const r = document.documentElement.style;
    r.setProperty('--enemy', this.s.enemyColor); r.setProperty('--ui-scale', this.s.uiScale); r.setProperty('--mm', this.s.mmSize);
    r.setProperty('--xh', this.s.crosshair);
    const c = $('cross'), z = this.s.crossSize;
    c.innerHTML = [[-1, -10 * z, 2, 6 * z], [-1, 4 * z, 2, 6 * z], [-10 * z, -1, 6 * z, 2], [4 * z, -1, 6 * z, 2], [-1, -1, 2, 2]].map(([x, y, w, h]) => `<i style="left:${x}px;top:${y}px;width:${w}px;height:${h}px"></i>`).join('');
  }
  rel(a) { return !this.p ? 'enemy' : a.team === this.p.team ? 'ally' : 'enemy'; }

  // ---------- Minikarte ----------
  renderMapImage() {
    const c = document.createElement('canvas'), s = 10; c.width = W * s; c.height = H * s; const x = c.getContext('2d');
    for (let r = 0; r < H; r++) for (let q = 0; q < W; q++) {
      const ch = GRID[r][q];
      x.fillStyle = ch === '#' ? '#1a1f24' : ch === 'w' ? '#1f4a55' : ch === 'C' || ch === 't' || ch === 'p' ? '#4b545c' : ch === 'c' ? '#6a5a44' : ch >= '1' && ch <= '3' ? '#7d878f' : '#5d666e';
      x.fillRect(q * s, r * s, s, s);
    }
    for (const k in SITES) { const st = SITES[k]; x.fillStyle = '#ffd23f22'; x.fillRect(st.c0 * s, st.r0 * s, (st.c1 - st.c0 + 1) * s, (st.r1 - st.r0 + 1) * s); x.fillStyle = '#ffd23f'; x.font = 'bold 40px Rajdhani, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k, (st.c0 + st.c1 + 1) / 2 * s, (st.r0 + st.r1 + 1) / 2 * s); }
    return c;
  }
  drawMinimap() {
    const g = this.g, p = this.p, ctx = this.mmx, S = this.mm.width; if (!g) return;
    const view = g.player && !g.player.alive ? this.main.specTarget || p : p;
    ctx.clearRect(0, 0, S, S);
    if (p && p.jammedT > 0) { for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; ctx.fillRect(Math.random() * S, Math.random() * S, 6, 3); } ctx.fillStyle = '#f2d35b'; ctx.font = 'bold 28px Rajdhani'; ctx.textAlign = 'center'; ctx.fillText('GESTÖRT', S / 2, S / 2); return; }
    const scale = S / (W * CELL); // Pixel pro Meter (ganze Karte)
    ctx.save();
    ctx.translate(S / 2, S / 2);
    if (this.s.mmRotate && view) ctx.rotate(view.yaw);
    ctx.translate(-S / 2, -S / 2);
    const ox = S / 2 - W * CELL * scale / 2, oy = S / 2 - H * CELL * scale / 2;
    ctx.globalAlpha = 0.9; ctx.drawImage(this.mapImg, ox, oy, W * CELL * scale, H * CELL * scale); ctx.globalAlpha = 1;
    const toMM = pos => [ox + (pos.x + W * CELL / 2) * scale, oy + (pos.z + H * CELL / 2) * scale];
    for (const z of g.abilities.zones) if (z.kind === 'smoke') { const [x, y] = toMM(z.pos); ctx.fillStyle = '#d8dde2aa'; ctx.beginPath(); ctx.arc(x, y, z.radius * scale, 0, 7); ctx.fill(); }
    const c = g.core;
    if (c && (c.planted || (c.pos && p && g.side(p) === 'atk'))) { const [x, y] = toMM(c.pos); ctx.fillStyle = '#5ef0ff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fill(); }
    for (const a of g.actors) {
      if (!a.alive) continue;
      const ally = p && a.team === p.team;
      if (!ally && !(a.spotted[p?.team] > g.time - 0.25)) continue;
      const [x, y] = toMM(a.pos);
      ctx.save(); ctx.translate(x, y); ctx.rotate(-a.yaw);
      if (ally) { ctx.fillStyle = '#4fc3ff33'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 26, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6); ctx.fill(); }
      ctx.fillStyle = a === p ? '#ffd23f' : ally ? '#4fc3ff' : this.s.enemyColor;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 6); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      if (c?.carrier === a && ally) { ctx.strokeStyle = '#5ef0ff'; ctx.lineWidth = 3; ctx.stroke(); }
      ctx.restore();
    }
    for (const pg of this.pings) { const [x, y] = toMM(pg.pos); ctx.strokeStyle = '#4fc3ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(g.time * 8) * 2, 0, 7); ctx.stroke(); }
    ctx.restore();
  }

  // ---------- HUD-Ereignisse ----------
  banner(t, sub = '', color = '') { const b = $('banner'); b.querySelector('b').textContent = t; b.querySelector('b').style.color = color; b.querySelector('small').textContent = sub; b.classList.add('on'); this.bannerT = 2.6; }
  toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); this.toastT = 2.2; }
  subtitle(t) { if (!this.s.subtitles) return; const e = $('subtitle'); e.textContent = t; e.classList.add('on'); this.subT = 2.5; }
  comms(name, text, team) { const d = document.createElement('div'); d.innerHTML = `<b class="${team}">${esc(name)}:</b> ${esc(text)}`; $('comms').append(d); setTimeout(() => d.remove(), 7000); while ($('comms').children.length > 6) $('comms').firstChild.remove(); }
  onRoundStart() {
    const g = this.g, p = this.p; this.pings = [];
    if (g.mode.training) { this.banner('Training', 'B öffnet das Kaufmenü · Ziele erscheinen nach 1,5 s neu'); return; }
    const side = p ? g.side(p) : 'atk';
    this.banner(`Runde ${g.roundNo}`, side === 'atk' ? 'Angriff – platziert den Energiekern' : 'Verteidigung – verhindert die Platzierung', side === 'atk' ? '#ff9a3c' : '#4fd1ff');
    if (p && g.core.carrier === p) setTimeout(() => this.toast('Du trägst den Energiekern – F im Zielort halten'), 2700);
    if (p) this.main.openBuy(true);
  }
  onLive() { this.main.openBuy(false); this.toast('Barrieren offen'); }
  onTeamPlan(team, plan, side) {
    if (!this.p || team !== this.p.team) return;
    const mate = this.g.actors.find(a => a.team === team && a.bot);
    if (side === 'atk' && plan.site) this.comms(mate?.name || 'Team', `Plan: wir gehen ${plan.site}${plan.lurk ? ', ' + plan.lurk.name + ' kommt über Mitte' : ''}.`, 'ally');
    const bp = this.g.teamAI[team].buyPlan, txt = { pistol: 'Pistolenrunde', eco: 'Sparrunde', force: 'Teilkauf', full: 'Vollkauf' }[bp];
    this.comms(mate?.name || 'Team', `Kaufplan: ${txt}.`, 'ally');
  }
  onPlant(site, a) {
    const ally = this.p && a.team === this.p.team;
    this.banner(`Kern platziert – ${site}`, ally ? 'Verteidigt den Kern' : 'Entschärft den Kern!', ally ? '#4fc3ff' : this.s.enemyColor);
  }
  onRoundEnd(winTeam, winSide, reason) {
    const won = this.p ? winTeam === this.p.team : winTeam === 't1';
    this.banner(won ? 'Runde gewonnen' : 'Runde verloren', REASON[reason] || '', won ? '#4fc3ff' : this.s.enemyColor);
  }
  hitMarker(head, kill) { const h = $('hitm'); h.className = 'on' + (head ? ' head' : '') + (kill ? ' kill' : ''); clearTimeout(this._hm); this._hm = setTimeout(() => h.className = '', kill ? 260 : 130); this.main.audio.play(head ? 'head' : 'hit', null, 0.35, 1, 'ui'); }
  damageFrom(pos) { this.dmgs.push({ pos: { ...pos }, t: 1.2 }); }
  killFeed(src, t, info) {
    const d = document.createElement('div'), mine = src === this.p || t === this.p;
    if (mine) d.className = 'mine';
    const wn = info.weapon && WEAPONS[info.weapon] ? WEAPONS[info.weapon].name : info.weapon || '';
    const sc = src ? `<span class="${this.rel(src)}">${esc(src.name)}</span>` : '';
    d.innerHTML = `${sc}<span class="w">${esc(wn)}${info.zone === 'head' ? ' · Kopf' : ''}${info.wallbang ? ' · durch Deckung' : ''}</span><span class="${this.rel(t)}">${esc(t.name)}</span>`;
    $('feed').prepend(d); setTimeout(() => d.remove(), 6000); while ($('feed').children.length > 6) $('feed').lastChild.remove();
  }
  soundCue(pos, type, range, src) {
    const p = this.main.viewActor(); if (!p) return;
    if (src && src.team === p.team) return; // nur fremde Geräusche anzeigen
    const d = Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z); if (d > range || d < 2) return;
    if (type === 'plant') this.subtitle('[Geräusch: Kern wird platziert]');
    if (type === 'defuse') this.subtitle('[Geräusch: Kern wird entschärft]');
    if (!this.s.soundCues) return;
    if (this.cues.length > 10) this.cues.shift();
    this.cues.push({ pos: { ...pos }, type, t: 1 });
  }
  blind(d) { this.blindT = d; this.blindMax = d; }
  onAbility() {}

  // ---------- Pro Bild ----------
  update(dt) {
    const g = this.g, p = this.p; if (!g) return;
    if ((this.toastT -= dt) <= 0) $('toast').classList.remove('on');
    if ((this.bannerT -= dt) <= 0) $('banner').classList.remove('on');
    if ((this.subT -= dt) <= 0) $('subtitle').classList.remove('on');
    const view = this.main.viewActor();
    // Kopfzeile
    const myTeam = p ? p.team : 't1', enTeam = myTeam === 't1' ? 't2' : 't1';
    $('sc-ally').textContent = g.score[myTeam]; $('sc-enemy').textContent = g.score[enTeam];
    const tm = $('timer');
    if (g.mode.training) { tm.textContent = '∞'; $('phase').textContent = 'Training'; }
    else if (g.state === 'planted') { tm.textContent = fmtT(g.core.timer); tm.classList.add('planted'); $('phase').textContent = 'Kern platziert – ' + g.core.site; }
    else { tm.classList.remove('planted'); tm.textContent = fmtT(g.stateT); $('phase').textContent = { buy: 'Kaufphase', live: p ? (g.side(p) === 'atk' ? 'Angriff' : 'Verteidigung') : 'Läuft', end: 'Rundenende', over: 'Partie vorbei' }[g.state] + (g.inOT ? ' · Verlängerung' : ''); }
    this.teamRow('team-ally', myTeam); this.teamRow('team-enemy', enTeam);
    // Werte des Spielers (oder Zuschauerziel)
    const a = view || p;
    if (a) {
      $('hp').textContent = Math.max(0, Math.ceil(a.hp)); $('hpbar').style.width = Math.max(0, a.hp) + '%'; $('armor').textContent = Math.ceil(a.armor);
      const w = a.weapon, am = a.ammo[a.weaponId] || { mag: 0, res: 0 };
      $('mag').textContent = a.reloadT > 0 ? '…' : am.mag; $('res').textContent = g.mode.training ? '/ ∞' : '/ ' + am.res; $('wname').textContent = w.name + ' · ' + w.cls;
      const nade = Object.keys(NADES).filter(k => a.nades[k] > 0).map(k => `${k === a.nadeSel ? '▸ ' : ''}${NADES[k].name} ×${a.nades[k]}`).join(' · ');
      $('slots').innerHTML = `${a.primary ? `<span class="${a.slot === 'primary' ? 'on' : ''}">1 ${esc(WEAPONS[a.primary].name)}</span>` : ''}<span class="${a.slot === 'secondary' ? 'on' : ''}">2 ${esc(WEAPONS[a.secondary].name)}</span>${nade ? `<span>3 ${esc(nade)} (G)</span>` : ''}`;
      $('credits').textContent = g.state === 'buy' || g.mode.training ? `${a.credits} ¤` : '';
      this.abilities(a);
    }
    // Ziel-Fortschritt
    const pr = $('progress'), c = g.core;
    if (c && c.defuser && view && (c.defuser === view || c.defuser.team === view.team)) { pr.classList.remove('hide'); $('prog-label').textContent = c.defuser === view ? 'Entschärfen …' : `${c.defuser.name} entschärft`; $('prog-bar').style.width = (c.defuseProg / g.mode.defuseTime * 100) + '%'; $('prog-cp').style.display = ''; }
    else if (view && view.using > 0 && c?.carrier === view) { pr.classList.remove('hide'); $('prog-label').textContent = 'Kern wird platziert …'; $('prog-bar').style.width = (view.using / g.mode.plantTime * 100) + '%'; $('prog-cp').style.display = 'none'; }
    else pr.classList.add('hide');
    const hint = $('corehint');
    if (p && p.alive && c && !g.mode.training) {
      let t = '';
      if (c.carrier === p && (g.state === 'live') && siteAt(p.pos.x, p.pos.z)) t = 'F halten: Kern platzieren';
      else if (c.carrier === p) t = 'Du trägst den Energiekern – bring ihn zu A oder B';
      else if (c.planted && g.side(p) === 'def' && Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z) < 1.7) t = 'F halten: Kern entschärfen';
      hint.textContent = t; hint.classList.toggle('hide', !t);
    } else hint.classList.add('hide');
    // Zuschauer
    const sp = $('spect');
    if (p && !p.alive && this.main.specTarget) { sp.classList.remove('hide'); sp.textContent = `Zuschauen: ${this.main.specTarget.name} · Klick wechselt`; } else sp.classList.add('hide');
    $('scope').classList.toggle('hide', !(a && a.scoped));
    $('cross').style.display = a && a.scoped ? 'none' : '';
    if (this.blindT > 0) { this.blindT -= dt; $('blind').style.opacity = Math.min(1, this.blindT / Math.max(0.3, this.blindMax * 0.4)); } else $('blind').style.opacity = 0;
    // Training
    const tr = $('train');
    if (g.mode.training) {
      const s = g.trainStats, acc = s.shots ? Math.round(s.hits / s.shots * 100) : 0, hs = s.hits ? Math.round(s.heads / s.hits * 100) : 0;
      const ttk = s.ttk.length ? (s.ttk.slice(-10).reduce((x, y) => x + y, 0) / Math.min(10, s.ttk.length)).toFixed(2) : '–';
      tr.classList.remove('hide');
      tr.innerHTML = `<b>Schießstand</b><br>Schüsse ${s.shots} · Treffer ${s.hits}<br>Genauigkeit ${acc} % · Kopf ${hs} %<br>Ausgeschaltet ${s.kills} · Ø Zeit ${ttk} s<br><small>Ziele mit gerader Nummer tragen keine Weste. Schieß auf eine Wand, um dein Rückstoßmuster zu sehen.</small>`;
    } else tr.classList.add('hide');
    this.drawMinimap();
    this.indicators(dt, a);
    this.markers();
    this.pings = this.pings.filter(pg => (pg.t -= dt) > 0);
  }
  abilities(a) {
    const g = this.g, ab = a.agent.abilities, el = $('abil');
    const html = ['C', 'Q', 'E', 'X'].map(k => {
      const x = ab[k];
      if (k === 'X') { const pips = Array.from({ length: x.cost }, (_, i) => `<i class="${i < a.ult ? 'f' : ''}"></i>`).join(''); return `<div class="ab ${a.ult >= x.cost ? 'ready' : 'off'}"><kbd>${keyName(this.s.binds.abX)}</kbd><b>${a.ult >= x.cost ? 'BEREIT' : a.ult + '/' + x.cost}</b><small>${esc(x.name)}</small><div class="pips">${pips}</div></div>`; }
      const n = a.charges[k], max = x.charges, cd = k === 'E' && a.cd.E > 0 ? a.cd.E / x.recharge : 0;
      const key = keyName(this.s.binds['ab' + k]);
      return `<div class="ab ${n > 0 ? '' : 'off'}"><kbd>${key}</kbd><b>${n}/${max}</b><small>${esc(x.name)}</small>${cd ? `<div class="cd" style="height:${cd * 100}%"></div>` : ''}</div>`;
    }).join('');
    if (html !== this._abHtml) { el.innerHTML = html; this._abHtml = html; }
  }
  teamRow(id, team) {
    const g = this.g, el = $(id);
    const html = g.actors.filter(a => a.team === team).map(a => {
      const ally = this.p && a.team === this.p.team;
      return `<div class="tm ${a.alive ? '' : 'dead'} ${ally && a.ult >= a.agent.abilities.X.cost ? 'ult' : ''} ${ally && g.core?.carrier === a ? 'carrier' : ''}" style="color:${hex(a.agent.color)}" title="${esc(a.name)}">${esc(a.name[0])}${ally ? `<i style="width:${Math.max(0, a.hp)}%"></i>` : ''}</div>`;
    }).join('');
    if (el._h !== html) { el.innerHTML = html; el._h = html; }
  }
  indicators(dt, view) {
    const box = $('cues'), dbox = $('dmgind'); if (!view) { box.innerHTML = ''; dbox.innerHTML = ''; return; }
    const R = Math.min(innerWidth, innerHeight) * 0.16;
    let h = '';
    this.cues = this.cues.filter(c => (c.t -= dt) > 0);
    for (const c of this.cues) {
      const ang = Math.atan2(-(c.pos.x - view.pos.x), -(c.pos.z - view.pos.z)) - view.yaw;
      const x = -Math.sin(ang) * R, y = -Math.cos(ang) * R;
      const lbl = c.type === 'shot' ? '✦' : c.type === 'run' ? '··' : c.type === 'plant' || c.type === 'defuse' || c.type === 'core' ? '◆' : '◎';
      h += `<div class="cue ${c.type === 'shot' ? 'shot' : c.type === 'run' ? 'run' : 'ability'}" style="transform:translate(${x}px,${y}px);opacity:${c.t}">${lbl}</div>`;
    }
    box.innerHTML = h;
    this.dmgs = this.dmgs.filter(d => (d.t -= dt) > 0);
    dbox.innerHTML = this.dmgs.map(d => { const ang = Math.atan2(-(d.pos.x - view.pos.x), -(d.pos.z - view.pos.z)) - view.yaw; return `<div class="dmg" style="transform:rotate(${-ang}rad) translateY(-${R * 0.9}px);opacity:${Math.min(1, d.t)}"></div>`; }).join('');
  }
  markers() {
    const g = this.g, p = this.p, m = this.main, el = $('markers'); let h = '';
    const add = (pos, cls, label, sub) => { const s = m.project(pos); if (s) h += `<div class="mk ${cls}" style="left:${s.x}px;top:${s.y}px"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`; };
    const view = m.viewActor();
    if (!g.mode.training && view) {
      const c = g.core;
      if (c.planted) add({ x: c.pos.x, y: 1.4, z: c.pos.z }, 'core', '◆', `${Math.ceil(c.timer)} s · ${Math.round(Math.hypot(c.pos.x - view.pos.x, c.pos.z - view.pos.z))} m`);
      else {
        if (g.state !== 'end') for (const k in SITES) { const s = SITES[k].center; const d = Math.hypot(s.x - view.pos.x, s.z - view.pos.z); if (d > 12) add({ x: s.x, y: 3, z: s.z }, 'site', k, Math.round(d) + ' m'); }
        if (c.pos && p && g.side(p) === 'atk') add({ x: c.pos.x, y: 0.8, z: c.pos.z }, 'core', '◆', 'Kern liegt hier');
      }
    }
    for (const pg of this.pings) add({ x: pg.pos.x, y: pg.pos.y + 0.5, z: pg.pos.z }, 'ping', '!', pg.label);
    el.innerHTML = h;
  }

  // ---------- Kaufmenü ----------
  buildBuy() {
    const g = this.g, p = this.p; if (!p) return;
    const ownW = id => p.primary === id || p.secondary === id;
    const rec = this.recommend(p);
    const wItem = (id) => { const w = WEAPONS[id]; const dmg = w.dmg[0][1] * (w.pellets || 1); return `<button class="bi ${ownW(id) ? 'own' : ''} ${p.credits < w.price && !ownW(id) ? 'no' : ''} ${rec.includes(id) ? 'rec' : ''}" data-t="weapon" data-id="${id}"><b>${esc(w.name)}</b><span class="p">${w.price ? w.price + ' ¤' : 'gratis'}</span><small>${esc(w.cls)} · ${esc(w.strong)}</small><span class="stats"><span>Schaden ${w.pellets ? w.pellets + '×' + w.dmg[0][1] : dmg}</span><span>Kopf ×${w.head}</span><span>${w.rate} /s</span><span>Mag ${w.mag}</span></span></button>`; };
    const cats = [
      ['Pistolen', ['funke', 'riegel'].map(wItem)],
      ['Maschinenpistole & Schrotflinte', ['wespe', 'brecher'].map(wItem)],
      ['Gewehre', ['falke', 'lanze'].map(wItem)],
      ['Westen', ['light', 'heavy'].map(id => { const a = ARMOR[id]; return `<button class="bi ${p.armor >= a.points ? 'own' : ''} ${p.credits < a.price ? 'no' : ''} ${rec.includes(id) ? 'rec' : ''}" data-t="armor" data-id="${id}"><b>${a.name}</b><span class="p">${a.price} ¤</span><small>${a.points} Punkte · fängt 70 % des Schadens ab</small></button>`; })],
      ['Granaten (max. 3)', Object.keys(NADES).map(id => { const n = NADES[id]; return `<button class="bi ${p.nades[id] ? 'own' : ''} ${p.credits < n.price ? 'no' : ''} ${rec.includes(id) ? 'rec' : ''}" data-t="nade" data-id="${id}"><b>${n.name} ${p.nades[id] ? '×' + p.nades[id] : ''}</b><span class="p">${n.price} ¤</span><small>max. ${n.max}</small></button>`; })],
      [`Fähigkeiten · ${esc(p.agent.name)}`, ['C', 'Q'].map(k => { const a = p.agent.abilities[k]; return `<button class="bi ${p.charges[k] >= a.charges ? 'own' : ''} ${p.credits < a.price ? 'no' : ''} ${rec.includes(k) ? 'rec' : ''}" data-t="ability" data-id="${k}"><b>${k} · ${esc(a.name)} ${p.charges[k]}/${a.charges}</b><span class="p">${a.price} ¤</span><small>${esc(a.desc)}</small></button>`; })],
    ];
    $('buy-items').innerHTML = cats.map(([t, items]) => `<div class="bcat"><h3>${t}</h3>${items.join('')}</div>`).join('');
    $('buy-cr').textContent = p.credits;
    const ai = g.teamAI?.[p.team], plan = ai?.buyPlan, mates = g.actors.filter(a => a.team === p.team && a !== p);
    const avg = Math.round(g.actors.filter(a => a.team === p.team).reduce((s, a) => s + a.credits, 0) / 5);
    const pt = { pistol: 'Pistolenrunde', eco: 'Sparrunde', force: 'Teilkauf', full: 'Vollkauf' }[plan] || '–';
    $('buy-plan').innerHTML = g.mode.training ? 'Training: unbegrenztes Guthaben' : `Team-Plan: <b>${pt}</b> · Ø Guthaben ${avg} ¤ · Verlustbonus nächste Runde ${Math.min(ECON.lossMax, ECON.lossBase + ECON.lossStep * g.lossStreak[p.team])} ¤`;
    $('buy-team').innerHTML = mates.map(m => `<div class="mate"><span class="ic" style="background:${hex(m.agent.color)}">${esc(m.name[0])}</span><span>${esc(m.name)}<em>${esc(m.agent.role)} · ${esc(m.bot?.label || 'plant noch')}${m.primary ? ' · ' + esc(WEAPONS[m.primary].name) : ''}</em></span><b>${m.credits}</b></div>`).join('') || '<p class="fine">Keine Mitspieler</p>';
  }
  recommend(p) {
    const g = this.g, plan = g.teamAI?.[p.team]?.buyPlan, c = p.credits, r = [];
    if (g.mode.training) return ['falke'];
    if (plan === 'pistol') r.push('light', 'C');
    else if (plan === 'eco') r.push('C');
    else if (plan === 'force') r.push(c >= 3300 ? 'falke' : 'wespe', 'light');
    else r.push(c >= 5600 && p.agent.role === 'Aufklärung' ? 'lanze' : 'falke', 'heavy', 'smoke', 'C', 'Q');
    return r;
  }

  // ---------- Punktetafel & Ergebnis ----------
  acs(a) { const g = this.g, rounds = Math.max(1, g.history.length + (g.state === 'end' || g.state === 'over' ? 0 : 1)); return Math.round((a.stats.dmg + a.stats.k * 70 + a.stats.a * 25 + (a.stats.plants + a.stats.defuses) * 50 + a.stats.fk * 30) / rounds); }
  table() {
    const g = this.g, p = this.p, myTeam = p ? p.team : 't1';
    const rows = team => g.actors.filter(a => a.team === team).sort((x, y) => this.acs(y) - this.acs(x)).map(a => `<tr class="${a === p ? 'me' : ''}"><td><span style="color:${hex(a.agent.color)}">●</span> ${esc(a.name)} <small class="fine">${esc(a.agent.role)}</small></td><td>${this.acs(a)}</td><td>${a.stats.k}</td><td>${a.stats.d}</td><td>${a.stats.a}</td><td>${Math.round(a.stats.dmg)}</td><td>${a.stats.hits ? Math.round(a.stats.hs / a.stats.hits * 100) : 0} %</td><td>${a.stats.fk}</td><td>${a.stats.plants}/${a.stats.defuses}</td><td>${g.state === 'over' || (p && a.team !== p.team) ? '' : a.credits + ' ¤'}</td></tr>`).join('');
    const sideName = t => g.mode.training ? '' : (g.sides[t] === 'atk' ? 'Angriff' : 'Verteidigung');
    return `<table class="st"><thead><tr><th>Spieler</th><th>Wertung</th><th>K</th><th>T</th><th>A</th><th>Schaden</th><th>Kopf</th><th>Erste</th><th>Platz./Entsch.</th><th>Guthaben</th></tr></thead><tbody><tr class="tname"><td colspan="10" class="ally">Dein Team · ${sideName(myTeam)} · ${g.score[myTeam]}</td></tr>${rows(myTeam)}<tr class="tname"><td colspan="10" class="enemy">Gegner · ${sideName(myTeam === 't1' ? 't2' : 't1')} · ${g.score[myTeam === 't1' ? 't2' : 't1']}</td></tr>${rows(myTeam === 't1' ? 't2' : 't1')}</tbody></table>`;
  }
  showBoard(on) { const g = this.g; if (!g) return; $('board').classList.toggle('hide', !on); if (on) $('board-body').innerHTML = `<h2>Punktetafel · Runde ${g.roundNo}</h2>${this.table()}`; }
  onMatchOver(winner) {
    const g = this.g, p = this.p, won = p ? winner === p.team : winner === 't1';
    this.main.matchEnded(won);
    $('r-title').textContent = won ? 'Sieg' : 'Niederlage'; $('r-title').style.color = won ? 'var(--ally)' : 'var(--enemy)';
    $('r-score').textContent = `${g.score[p.team]} : ${g.score[p.team === 't1' ? 't2' : 't1']} · ${g.mode.name}${g.inOT ? ' · nach Verlängerung' : ''}`;
    $('r-rounds').innerHTML = g.history.map((h, i) => `<i style="background:${h.winTeam === p.team ? 'var(--ally)' : 'var(--enemy)'}" title="Runde ${i + 1}: ${REASON[h.reason]}">${i + 1}</i>`).join('');
    $('r-table').innerHTML = this.table();
    const L = this.main.leagueResult;
    $('r-league').innerHTML = L ? `<span>Prototyp-Wertung</span><b>${esc(L.rank)}</b><span>${L.delta >= 0 ? '+' : ''}${L.delta} RP (Team ${L.base >= 0 ? '+' : ''}${L.base}, Leistung ${L.perf >= 0 ? '+' : ''}${L.perf}) · jetzt ${L.rp} RP</span>${L.rankChanged ? `<span class="${L.delta > 0 ? 'ally' : 'enemy'}">${L.delta > 0 ? 'Aufstieg!' : 'Abstieg'}</span>` : ''}` : '<span class="fine">Dieser Modus zählt nicht für die Wertung.</span>';
    $('result').classList.remove('hide');
  }

  // ---------- Einstellungen ----------
  buildSettings(container, onChange) {
    const s = this.s;
    const rows = [
      ['Maus-Empfindlichkeit', `<input type="range" min="0.2" max="3" step="0.05" data-k="sens" value="${s.sens}">`],
      ['Controller-Empfindlichkeit', `<input type="range" min="0.3" max="3" step="0.05" data-k="padSens" value="${s.padSens}">`],
      ['Sichtfeld (FOV)', `<input type="range" min="70" max="110" step="1" data-k="fov" value="${s.fov}">`],
      ['Gesamtlautstärke', `<input type="range" min="0" max="1" step="0.05" data-k="volMaster" value="${s.volMaster}">`],
      ['Effekte', `<input type="range" min="0" max="1" step="0.05" data-k="volSfx" value="${s.volSfx}">`],
      ['Musik', `<input type="range" min="0" max="1" step="0.05" data-k="volMusic" value="${s.volMusic}">`],
      ['Gegnerfarbe (Farbschwäche)', `<select data-k="enemyColor"><option value="#ff4d3d">Rot</option><option value="#ffd23f">Gelb (Rot-Grün-Schwäche)</option><option value="#ff4fd8">Magenta (Blau-Gelb-Schwäche)</option></select>`],
      ['Fadenkreuz-Farbe', `<select data-k="crosshair"><option value="#ffffff">Weiß</option><option value="#7dff9a">Grün</option><option value="#4fd1ff">Cyan</option><option value="#ffd23f">Gelb</option></select>`],
      ['Fadenkreuz-Größe', `<input type="range" min="0.6" max="1.8" step="0.1" data-k="crossSize" value="${s.crossSize}">`],
      ['Textgröße', `<input type="range" min="0.85" max="1.35" step="0.05" data-k="uiScale" value="${s.uiScale}">`],
      ['Minikarte Größe', `<input type="range" min="0.7" max="1.6" step="0.05" data-k="mmSize" value="${s.mmSize}">`],
      ['Minikarte dreht mit', `<input type="checkbox" data-k="mmRotate" ${s.mmRotate ? 'checked' : ''}>`],
      ['Bewegung reduzieren (kein Wackeln)', `<input type="checkbox" data-k="reduceMotion" ${s.reduceMotion ? 'checked' : ''}>`],
      ['Geräusche sichtbar machen', `<input type="checkbox" data-k="soundCues" ${s.soundCues ? 'checked' : ''}>`],
      ['Untertitel für wichtige Geräusche', `<input type="checkbox" data-k="subtitles" ${s.subtitles ? 'checked' : ''}>`],
      ['Ducken umschalten statt halten', `<input type="checkbox" data-k="crouchToggle" ${s.crouchToggle ? 'checked' : ''}>`],
      ['Gehen umschalten statt halten', `<input type="checkbox" data-k="walkToggle" ${s.walkToggle ? 'checked' : ''}>`],
    ];
    container.innerHTML = `<div class="set-grid">${rows.map(([l, i]) => `<label>${l}</label>${i}`).join('')}</div><p class="fine">Grafikqualität stellst du beim Spielstart ein.</p>`;
    container.querySelectorAll('select').forEach(sel => { sel.value = s[sel.dataset.k]; });
    container.querySelectorAll('[data-k]').forEach(el => el.addEventListener('input', () => {
      const k = el.dataset.k; s[k] = el.type === 'checkbox' ? el.checked : el.tagName === 'SELECT' ? el.value : +el.value;
      saveSettings(s); this.applyStyle(); onChange?.(k);
    }));
  }
  buildBinds(container, input) {
    const s = this.s;
    container.innerHTML = `<div class="bind-grid">${Object.keys(BIND_LABELS).map(k => `<span>${BIND_LABELS[k]}</span><button data-b="${k}">${esc(keyName(s.binds[k]))}</button>`).join('')}</div><div class="row"><button id="bind-reset">Standard wiederherstellen</button></div>`;
    container.querySelectorAll('[data-b]').forEach(b => b.addEventListener('click', () => {
      b.classList.add('wait'); b.textContent = 'Taste drücken …';
      input.capture = code => {
        input.capture = null; b.classList.remove('wait');
        if (code !== 'Escape') { for (const k in s.binds) if (s.binds[k] === code) s.binds[k] = null; s.binds[b.dataset.b] = code; saveSettings(s); }
        this.buildBinds(container, input);
      };
    }));
    container.querySelector('#bind-reset').addEventListener('click', () => { this.main.resetBinds(); this.buildBinds(container, input); });
  }
}
export { MODES, AGENTS, DIFFICULTY, rankName };
