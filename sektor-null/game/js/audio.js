// Prozeduraler, räumlicher Ton (Web Audio, HRTF). Eigene Klänge, keine Samples.
export class Audio {
  constructor(settings) {
    this.settings = settings; this.ctx = null; this.buf = {}; this.musicNodes = null;
  }
  init() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.connect(c.destination);
    this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.music = c.createGain(); this.music.connect(this.master);
    this.ui = c.createGain(); this.ui.connect(this.master);
    this.applyVolumes();
    this.makeBuffers();
  }
  applyVolumes() {
    if (!this.ctx) return; const s = this.settings;
    this.master.gain.value = s.volMaster; this.sfx.gain.value = s.volSfx; this.music.gain.value = s.volMusic * 0.5; this.ui.gain.value = s.volSfx * 0.6;
  }
  render(len, fn) {
    const c = this.ctx, n = Math.floor(c.sampleRate * len), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let st = { lp: 0, lp2: 0, ph: 0 };
    for (let i = 0; i < n; i++) d[i] = fn(i / c.sampleRate, st, i / n);
    return b;
  }
  makeBuffers() {
    const R = Math.random;
    const shot = (body, crack, tail, low) => this.render(tail, (t, s) => {
      const n = R() * 2 - 1; s.lp += (n - s.lp) * crack; s.lp2 += (s.lp - s.lp2) * 0.08;
      const env = Math.exp(-t * body); const thump = Math.sin(2 * Math.PI * low * t * (1 - t * 2)) * Math.exp(-t * 30);
      return (s.lp * 0.7 + s.lp2 * 1.6) * env * 0.9 + thump * 0.8;
    });
    this.buf.funke = shot(28, 0.55, 0.35, 120);
    this.buf.riegel = shot(16, 0.45, 0.6, 85);
    this.buf.wespe = shot(34, 0.65, 0.28, 140);
    this.buf.brecher = shot(10, 0.35, 0.8, 70);
    this.buf.falke = shot(18, 0.5, 0.55, 95);
    this.buf.lanze = shot(8, 0.4, 1.2, 60);
    this.buf.stepC = this.render(0.09, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.18; return s.lp * Math.exp(-t * 60) * 2.2; });
    this.buf.stepM = this.render(0.14, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.5; return (s.lp + Math.sin(t * 2 * Math.PI * 900) * 0.3) * Math.exp(-t * 40) * 1.6; });
    this.buf.land = this.render(0.2, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.1; return s.lp * Math.exp(-t * 25) * 3; });
    this.buf.click = this.render(0.05, t => (R() * 2 - 1) * Math.exp(-t * 200) + Math.sin(t * 2 * Math.PI * 2400) * Math.exp(-t * 120) * 0.5);
    this.buf.magOut = this.render(0.12, t => Math.sin(t * 2 * Math.PI * 700) * Math.exp(-t * 50) * 0.6 + (R() * 2 - 1) * Math.exp(-t * 80) * 0.5);
    this.buf.hit = this.render(0.08, t => Math.sin(t * 2 * Math.PI * 1500) * Math.exp(-t * 60));
    this.buf.head = this.render(0.25, t => (Math.sin(t * 2 * Math.PI * 2200) * 0.6 + Math.sin(t * 2 * Math.PI * 3300) * 0.3) * Math.exp(-t * 14));
    this.buf.kill = this.render(0.35, t => Math.sin(t * 2 * Math.PI * (600 + t * 900)) * Math.exp(-t * 9) * 0.7);
    this.buf.boom = this.render(1.6, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.05; s.lp2 += (s.lp - s.lp2) * 0.05; return (s.lp2 * 6 + Math.sin(2 * Math.PI * 45 * t) * Math.exp(-t * 4)) * Math.exp(-t * 3); });
    this.buf.pop = this.render(0.4, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.6; return s.lp * Math.exp(-t * 18) * 1.5; });
    this.buf.hiss = this.render(2.0, (t, s) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * 0.3; return (n - s.lp) * Math.min(1, t * 5) * Math.exp(-t * 1.2) * 0.6; });
    this.buf.beep = this.render(0.12, t => Math.sin(t * 2 * Math.PI * 1760) * Math.min(1, (0.12 - t) * 40) * 0.6);
    this.buf.whoosh = this.render(0.5, (t, s, k) => { const n = R() * 2 - 1; s.lp += (n - s.lp) * (0.05 + k * 0.3); return s.lp * Math.sin(k * Math.PI) * 2; });
    this.buf.pulse = this.render(0.9, t => Math.sin(t * 2 * Math.PI * (300 + 200 * Math.sin(t * 20))) * Math.exp(-t * 4) * 0.7);
    this.buf.ring = this.render(2.5, t => Math.sin(t * 2 * Math.PI * 3600) * Math.exp(-t * 1.4) * 0.25);
    this.buf.ui = this.render(0.06, t => Math.sin(t * 2 * Math.PI * 1200) * Math.exp(-t * 70) * 0.5);
    this.buf.defuse = this.render(0.5, t => (Math.sin(t * 2 * Math.PI * 440) > 0 ? 0.3 : -0.3) * Math.exp(-t * 6) + Math.sin(t * 2 * Math.PI * 220) * 0.2 * Math.exp(-t * 3));
    this.buf.win = this.render(1.2, t => [523, 659, 784].reduce((a, f, i) => a + Math.sin(t * 2 * Math.PI * f) * (t > i * 0.12 ? 1 : 0), 0) * Math.exp(-t * 2.5) * 0.25);
    this.buf.lose = this.render(1.2, t => [392, 311, 262].reduce((a, f, i) => a + Math.sin(t * 2 * Math.PI * f) * (t > i * 0.15 ? 1 : 0), 0) * Math.exp(-t * 2.5) * 0.25);
  }
  // Positionierter Ton. pos = {x,y,z} oder null (2D).
  play(name, pos = null, vol = 1, rate = 1, bus = 'sfx') {
    if (!this.ctx || !this.buf[name]) return;
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.buf[name]; src.playbackRate.value = rate * (0.96 + Math.random() * 0.08);
    const g = c.createGain(); g.gain.value = vol;
    if (pos) {
      const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.rolloffFactor = 1.1; p.maxDistance = 200;
      p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z;
      // Ferne Schüsse dumpfer
      const lp = c.createBiquadFilter(); lp.type = 'lowpass';
      const d = this.listenerPos ? Math.hypot(pos.x - this.listenerPos.x, pos.z - this.listenerPos.z) : 0;
      lp.frequency.value = Math.max(900, 18000 - d * 260);
      src.connect(lp).connect(g).connect(p).connect(this[bus]);
    } else src.connect(g).connect(this[bus]);
    src.start();
  }
  setListener(pos, yaw) {
    if (!this.ctx) return; const L = this.ctx.listener; this.listenerPos = pos;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (L.positionX) { L.positionX.value = pos.x; L.positionY.value = pos.y; L.positionZ.value = pos.z; L.forwardX.value = fx; L.forwardY.value = 0; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
    else { L.setPosition(pos.x, pos.y, pos.z); L.setOrientation(fx, 0, fz, 0, 1, 0); }
  }
  // Menümusik: ruhige Flächen aus Oszillatoren
  musicStart(mode = 'menu') {
    if (!this.ctx) return; this.musicStop();
    const c = this.ctx, out = c.createGain(); out.gain.value = 0; out.connect(this.music);
    out.gain.linearRampToValueAtTime(mode === 'menu' ? 0.35 : 0.12, c.currentTime + 2);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = mode === 'menu' ? 1100 : 500; lp.connect(out);
    const notes = mode === 'menu' ? [110, 164.8, 220, 261.6, 329.6] : [55, 82.4, 110];
    const oscs = notes.map((f, i) => { const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = (i - 2) * 6; const g = c.createGain(); g.gain.value = 0.08; o.connect(g).connect(lp); o.start(); return o; });
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07; const lg = c.createGain(); lg.gain.value = 500; lfo.connect(lg).connect(lp.frequency); lfo.start();
    this.musicNodes = { out, oscs, lfo };
  }
  musicStop() {
    if (!this.musicNodes || !this.ctx) return; const { out, oscs, lfo } = this.musicNodes, t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.linearRampToValueAtTime(0, t + 1);
    setTimeout(() => { oscs.forEach(o => o.stop()); lfo.stop(); out.disconnect(); }, 1200); this.musicNodes = null;
  }
}
