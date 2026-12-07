// Effekte: Mündungsfeuer, Leuchtspuren, Einschläge, Rauch, Feuer, Explosionen, Felder.
import * as THREE from 'three';
import * as TX from './textures.js';

export class FX {
  constructor(scene, settings) {
    this.scene = scene; this.settings = settings;
    this.items = [];
    this.dot = TX.softDot(128);
    this.puff = TX.smokePuff(128);
    this.hex = TX.hexGrid(256);
    // Einschusslöcher (Pool)
    this.holes = []; this.holeI = 0;
    const holeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(10,10,10,1)'); g.addColorStop(0.35, 'rgba(30,28,26,.9)'); g.addColorStop(1, 'rgba(60,55,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const hg = new THREE.PlaneGeometry(0.12, 0.12);
    for (let i = 0; i < 220; i++) { const m = new THREE.Mesh(hg, holeMat); m.visible = false; scene.add(m); this.holes.push(m); }
    // Licht-Pool für Mündungsfeuer
    this.flashLights = [];
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffb15a, 0, 9, 2); scene.add(l); this.flashLights.push({ l, t: 0 }); }
    this.flI = 0;
    this.tracerMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.tracerGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4, 1, true); this.tracerGeo.rotateX(Math.PI / 2); this.tracerGeo.translate(0, 0, -0.5);
  }
  add(obj, life, update) { this.scene.add(obj); this.items.push({ obj, life, max: life, update }); return obj; }
  sprite(color, size, additive = true, tex = this.dot) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.scale.setScalar(size); return s;
  }
  muzzle(pos) {
    const s = this.sprite(0xffc070, 0.55); s.position.copy(pos);
    this.add(s, 0.05, (it, k) => { s.material.opacity = k; });
    const fl = this.flashLights[this.flI++ % this.flashLights.length]; fl.l.position.copy(pos); fl.l.intensity = 14; fl.t = 0.05;
  }
  tracer(from, to) {
    const d = from.distanceTo(to); if (d < 1) return;
    const m = new THREE.Mesh(this.tracerGeo, this.tracerMat.clone()); m.position.copy(from); m.lookAt(to); m.scale.set(1, 1, d);
    this.add(m, 0.06, (it, k) => { m.material.opacity = 0.8 * k; });
  }
  impact(pos, normal, kind) {
    const n = new THREE.Vector3(...normal);
    if (kind !== 'body') {
      const h = this.holes[this.holeI++ % this.holes.length]; h.visible = true;
      h.position.copy(pos).addScaledVector(n, 0.01); h.lookAt(h.position.clone().add(n)); h.rotateZ(Math.random() * 6);
    }
    const col = kind === 'body' ? 0xff5a3c : kind === 'steel' ? 0xfff0c0 : 0xd8cbb5;
    for (let i = 0; i < (kind === 'steel' ? 6 : 4); i++) {
      const s = this.sprite(col, kind === 'steel' ? 0.06 : 0.09, kind !== 'concrete' && kind !== 'wood'); s.position.copy(pos);
      const v = n.clone().multiplyScalar(2 + Math.random() * 3).add(new THREE.Vector3((Math.random() - 0.5) * 3, Math.random() * 3, (Math.random() - 0.5) * 3));
      this.add(s, 0.3, (it, k, dt) => { s.position.addScaledVector(v, dt); v.y -= 12 * dt; s.material.opacity = k; });
    }
    if (kind === 'concrete' || kind === 'wood') {
      const p = this.sprite(0xb8afa2, 0.25, false, this.puff); p.position.copy(pos).addScaledVector(n, 0.1);
      this.add(p, 0.7, (it, k, dt) => { p.scale.setScalar(0.25 + (1 - k) * 0.6); p.material.opacity = k * 0.5; p.position.y += dt * 0.3; });
    }
  }
  smoke(center, radius, duration, color = 0xc9c7c2) {
    const grp = new THREE.Group(); grp.position.copy(center);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const s = this.sprite(color, radius * (0.9 + Math.random() * 0.6), false, this.puff);
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), r = radius * Math.cbrt(Math.random()) * 0.75;
      s.position.set(Math.sin(v) * Math.cos(u) * r, Math.abs(Math.cos(v)) * r * 0.9 + radius * 0.25, Math.sin(v) * Math.sin(u) * r);
      s.material.rotation = Math.random() * 6; s.userData.spin = (Math.random() - 0.5) * 0.2; grp.add(s);
    }
    return this.add(grp, duration, (it, k, dt) => {
      const grow = Math.min(1, (it.max - it.life) / 0.8), fade = Math.min(1, it.life / 1.5);
      grp.children.forEach(s => { s.material.opacity = 0.92 * fade * grow; s.material.rotation += s.userData.spin * dt; });
      grp.scale.setScalar(0.3 + 0.7 * grow);
    });
  }
  fire(center, radius, duration) {
    const grp = new THREE.Group(); grp.position.copy(center);
    const light = new THREE.PointLight(0xff7a2a, 20, radius * 3, 2); light.position.y = 0.8; grp.add(light);
    const fl = [];
    for (let i = 0; i < 30; i++) { const s = this.sprite(i % 3 ? 0xff7a2a : 0xffc04a, 0.6 + Math.random() * 0.7); const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * radius; s.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r); s.userData.ph = Math.random() * 6; grp.add(s); fl.push(s); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), new THREE.MeshBasicMaterial({ color: 0x3a1a08, transparent: true, opacity: 0.5, depthWrite: false })); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.02; grp.add(disc);
    return this.add(grp, duration, (it, k, dt) => {
      const t = performance.now() / 1000; light.intensity = 16 + Math.sin(t * 23) * 5;
      fl.forEach(s => { const p = (t * 1.6 + s.userData.ph) % 1; s.position.y = 0.2 + p * 1.4; s.material.opacity = (1 - p) * Math.min(1, it.life); s.scale.setScalar(0.4 + (1 - p) * 0.8); });
    });
  }
  explosion(pos, radius) {
    const s = this.sprite(0xffd08a, radius * 1.5); s.position.copy(pos);
    this.add(s, 0.35, (it, k) => { s.scale.setScalar(radius * (1.6 - k * 0.6)); s.material.opacity = k; });
    const l = new THREE.PointLight(0xffa040, 120, radius * 5, 2); l.position.copy(pos); this.add(l, 0.3, (it, k) => { l.intensity = 120 * k; });
    for (let i = 0; i < 8; i++) { const p = this.sprite(0x6a645c, radius * 0.6, false, this.puff); p.position.copy(pos); const v = new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 6); this.add(p, 1.6, (it, k, dt) => { p.position.addScaledVector(v, dt); v.multiplyScalar(0.95); p.material.opacity = k * 0.7; p.scale.setScalar(radius * (0.6 + (1 - k))); }); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.3, 40), new THREE.MeshBasicMaterial({ color: 0xffe0b0, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(pos); ring.position.y = 0.1;
    this.add(ring, 0.4, (it, k) => { ring.scale.setScalar(1 + (1 - k) * radius * 3); ring.material.opacity = k; });
  }
  flashPop(pos) {
    const s = this.sprite(0xffffff, 3); s.position.copy(pos);
    this.add(s, 0.25, (it, k) => { s.material.opacity = k; s.scale.setScalar(3 + (1 - k) * 4); });
  }
  dome(pos, radius, color, duration, opacity = 0.18) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, map: this.hex, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(pos);
    return this.add(m, duration, (it, k) => { m.material.opacity = opacity * Math.min(1, it.life * 2) * (0.8 + Math.sin(performance.now() / 200) * 0.2); });
  }
  pulseRing(pos, radius, color) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.copy(pos);
    this.add(m, 0.8, (it, k) => { m.scale.setScalar(radius * (1 - k) + 0.2); m.material.opacity = k * 0.8; });
  }
  energyWall(box, color) {
    const w = box.max.x - box.min.x, h = box.max.y - box.min.y, d = box.max.z - box.min.z;
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3, transparent: true, opacity: 0.85 }));
    m.position.set((box.min.x + box.max.x) / 2, h / 2, (box.min.z + box.max.z) / 2); m.castShadow = true;
    this.scene.add(m); return m;
  }
  wire(a, b, color) {
    const g = new THREE.BufferGeometry().setFromPoints([a, b]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.55 }));
    this.scene.add(l); return l;
  }
  projectile(kind, color) {
    const col = color || { smoke: 0x9aa3a8, flash: 0xffffff, frag: 0xff5a2a, fire: 0xff8a2a, decoy: 0xf2d35b, pulse: 0x7bd88f, slow: 0x9ad8ff }[kind] || 0xffffff;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshStandardMaterial({ color: 0x30363c, metalness: 0.7, roughness: 0.4, emissive: col, emissiveIntensity: 1.6 }));
    m.castShadow = true; this.scene.add(m); return m;
  }
  remove(obj) { this.scene.remove(obj); }
  update(dt) {
    for (const f of this.flashLights) { f.t -= dt; if (f.t <= 0) f.l.intensity = 0; }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.life -= dt;
      if (it.update) it.update(it, Math.max(0, it.life / it.max), dt);
      if (it.life <= 0 || it.dead) { this.scene.remove(it.obj); it.obj.traverse?.(o => { if (o.material && o.material !== this.tracerMat) o.material.dispose?.(); }); this.items.splice(i, 1); }
    }
  }
  clearRound() {
    for (const it of this.items) it.dead = true;
    for (const h of this.holes) h.visible = false;
  }
}
