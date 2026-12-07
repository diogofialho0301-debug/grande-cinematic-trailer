// Eingabe: Tastatur, Maus (Zeigersperre) und Controller -> Spieler-Eingabe.
import { NADES } from './config.js';

export class Input {
  constructor(el, settings, handlers) {
    this.el = el; this.s = settings; this.h = handlers;
    this.down = new Set(); this.mouse = { l: false, r: false }; this.locked = false;
    this.dx = 0; this.dy = 0; this.semi = 0; this.jumpBuf = 0; this.crouchOn = false; this.walkOn = false;
    this.padPrev = []; this.capture = null; this.enabled = false; this.lockedAt = 0;
    addEventListener('keydown', e => this.key(e, true));
    addEventListener('keyup', e => this.key(e, false));
    addEventListener('mousemove', e => { if (this.locked && performance.now() - this.lockedAt > 80 && Math.abs(e.movementX) < 600 && Math.abs(e.movementY) < 600) { this.dx += e.movementX; this.dy += e.movementY; } });
    addEventListener('mousedown', e => {
      if (this.capture) { e.preventDefault(); this.capture('Mouse' + e.button); return; }
      if (!this.enabled || !this.locked) return;
      if (e.button === 0) { this.mouse.l = true; this.semi = performance.now(); }
      if (e.button === 2) this.mouse.r = true;
      if (e.button === 3 || e.button === 4 || e.button === 1) this.action('Mouse' + e.button, true);
    });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; if (e.button > 0) this.action('Mouse' + e.button, false); });
    addEventListener('wheel', e => { if (this.enabled && this.locked) this.h.wheel?.(Math.sign(e.deltaY)); }, { passive: true });
    addEventListener('contextmenu', e => { if (this.enabled) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === this.el; this.lockedAt = performance.now(); this.dx = this.dy = 0; this.h.lockChange?.(this.locked); });
    addEventListener('blur', () => { this.down.clear(); this.mouse.l = this.mouse.r = false; });
  }
  lock() { try { const p = this.el.requestPointerLock({ unadjustedMovement: true }); if (p?.catch) p.catch(() => { try { this.el.requestPointerLock(); } catch (e) { /* */ } }); } catch (e) { /* */ } }
  unlock() { try { document.exitPointerLock(); } catch (e) { /* */ } }
  bound(action) { return this.s.binds[action]; }
  key(e, isDown) {
    if (this.capture && isDown) { e.preventDefault(); this.capture(e.code); return; }
    if (!this.enabled) return;
    if (['Tab', 'Space', 'Digit1', 'Digit2', 'Digit3'].includes(e.code) || e.code === this.s.binds.board) e.preventDefault();
    if (isDown && e.repeat) return;
    if (isDown) this.down.add(e.code); else this.down.delete(e.code);
    this.action(e.code, isDown);
  }
  action(code, isDown) {
    const b = this.s.binds, h = this.h;
    const is = k => b[k] === code;
    if (is('board')) h.board?.(isDown);
    if (!isDown) return;
    if (is('jump')) this.jumpBuf = performance.now();
    if (is('crouch') && this.s.crouchToggle) this.crouchOn = !this.crouchOn;
    if (is('walk') && this.s.walkToggle) this.walkOn = !this.walkOn;
    if (is('reload')) h.act?.('reload');
    if (is('primary')) h.act?.('primary');
    if (is('secondary')) h.act?.('secondary');
    if (is('nadeSel')) h.act?.('nadeSel');
    if (is('nadeThrow')) h.act?.('nadeThrow');
    if (is('abC')) h.act?.('C'); if (is('abQ')) h.act?.('Q'); if (is('abE')) h.act?.('E'); if (is('abX')) h.act?.('X');
    if (is('buy')) h.act?.('buy');
    if (is('comms')) h.act?.('comms');
    if (is('ping')) h.act?.('ping');
    if (/^Digit[1-6]$/.test(code)) h.digit?.(+code.slice(5));
    if (code === 'Escape') h.act?.('escape');
  }
  held(action) { const c = this.s.binds[action]; return this.down.has(c) || (c === 'Mouse2' && this.mouse.r); }

  // Pro Bild: Eingabe auf den Spieler schreiben
  apply(p, dt, game) {
    const inp = p.input, s = this.s, now = performance.now();
    const pad = this.pollPad(dt);
    let mx = (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0) + pad.mx;
    let mz = (this.held('forward') ? 1 : 0) - (this.held('back') ? 1 : 0) + pad.mz;
    inp.mx = Math.max(-1, Math.min(1, mx)); inp.mz = Math.max(-1, Math.min(1, mz));
    const zoom = p.scoped ? (p.weapon.scope || 1) : 1;
    const k = 0.0022 * s.sens / zoom;
    inp.yaw -= this.dx * k + pad.lx; inp.pitch -= this.dy * k + pad.ly;
    inp.pitch = Math.max(-1.5, Math.min(1.5, inp.pitch));
    this.dx = this.dy = 0;
    const w = p.weapon;
    if (w.auto) inp.fire = this.mouse.l || pad.fire;
    else inp.fire = (now - this.semi < 160) || pad.firePress;
    inp.scope = this.mouse.r || pad.scope || (s.binds.scope && this.held('scope'));
    inp.jump = now - this.jumpBuf < 120 || pad.jump;
    inp.crouch = s.crouchToggle ? this.crouchOn : (this.held('crouch') || pad.crouch);
    inp.walk = s.walkToggle ? this.walkOn : this.held('walk');
    inp.use = this.held('use') || pad.use;
    if (p.isPlayer && inp.jump && p.onGround) this.jumpBuf = 0;
  }
  shotFired() { this.semi = 0; }
  pollPad(dt) {
    const out = { mx: 0, mz: 0, lx: 0, ly: 0, fire: false, firePress: false, scope: false, jump: false, crouch: false, use: false };
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const g = pads && [...pads].find(x => x && x.connected);
    if (!g || !this.enabled) return out;
    const dz = v => Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85;
    out.mx = dz(g.axes[0] || 0); out.mz = -dz(g.axes[1] || 0);
    const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0), sp = 3.4 * this.s.padSens * dt;
    out.lx = Math.sign(rx) * Math.abs(rx) ** 1.7 * sp; out.ly = Math.sign(ry) * Math.abs(ry) ** 1.7 * sp;
    const B = i => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5);
    const press = i => B(i) && !this.padPrev[i];
    out.fire = B(7); out.firePress = press(7); out.scope = B(6); out.jump = press(0); out.crouch = B(1); out.use = B(3);
    if (press(2)) this.h.act?.('reload');
    if (press(4)) this.h.act?.('Q'); if (press(5)) this.h.act?.('E'); if (press(12)) this.h.act?.('C'); if (press(13)) this.h.act?.('X');
    if (press(14)) this.h.act?.('nadeThrow'); if (press(15)) this.h.act?.('buy'); if (press(9)) this.h.act?.('escape');
    if (press(8)) this.h.board?.(true); if (!B(8) && this.padPrev[8]) this.h.board?.(false);
    this.padPrev = g.buttons.map((b, i) => B(i));
    return out;
  }
}
export function nextNade(p) {
  const keys = Object.keys(NADES).filter(k => p.nades[k] > 0); if (!keys.length) return null;
  const i = keys.indexOf(p.nadeSel); p.nadeSel = keys[(i + 1) % keys.length]; return p.nadeSel;
}
