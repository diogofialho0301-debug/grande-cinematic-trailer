// Prozedurale PBR-Texturen (Farbe, Normalen, Rauheit) aus Canvas.
// Platzhalter bis echte Scans/Texturen in der Ziel-Engine kommen.
import * as THREE from 'three';

let seed = 1337;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

function canvas(n) { const c = document.createElement('canvas'); c.width = c.height = n; return c; }

// Wertrauschen, kachelbar
function noiseField(n, scale, oct = 4) {
  const out = new Float32Array(n * n);
  let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const g = Math.max(2, Math.round(scale * 2 ** o)), grid = new Float32Array(g * g);
    for (let i = 0; i < g * g; i++) grid[i] = rnd();
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = x / n * g, fy = y / n * g, x0 = Math.floor(fx), y0 = Math.floor(fy);
      const tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = grid[(y0 % g) * g + x0 % g], b = grid[(y0 % g) * g + (x0 + 1) % g];
      const c = grid[((y0 + 1) % g) * g + x0 % g], d = grid[((y0 + 1) % g) * g + (x0 + 1) % g];
      out[y * n + x] += amp * ((a + (b - a) * sx) + ((c + (d - c) * sx) - (a + (b - a) * sx)) * sy);
    }
    tot += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

function toTextures(n, albedo, height, rough, opts = {}) {
  const ca = canvas(n), xa = ca.getContext('2d'), ia = xa.createImageData(n, n);
  const cn = canvas(n), xn = cn.getContext('2d'), inn = xn.createImageData(n, n);
  const cr = canvas(n), xr = cr.getContext('2d'), ir = xr.createImageData(n, n);
  const strength = opts.normal ?? 2.5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, p = i * 4;
    ia.data[p] = albedo[i * 3]; ia.data[p + 1] = albedo[i * 3 + 1]; ia.data[p + 2] = albedo[i * 3 + 2]; ia.data[p + 3] = 255;
    const hl = height[y * n + (x + n - 1) % n], hr = height[y * n + (x + 1) % n];
    const hu = height[((y + n - 1) % n) * n + x], hd = height[((y + 1) % n) * n + x];
    let nx = (hl - hr) * strength, ny = (hu - hd) * strength, nz = 1; const l = Math.hypot(nx, ny, nz);
    inn.data[p] = (nx / l * 0.5 + 0.5) * 255; inn.data[p + 1] = (ny / l * 0.5 + 0.5) * 255; inn.data[p + 2] = (nz / l * 0.5 + 0.5) * 255; inn.data[p + 3] = 255;
    const rv = Math.max(0, Math.min(255, rough[i] * 255));
    ir.data[p] = ir.data[p + 1] = ir.data[p + 2] = rv; ir.data[p + 3] = 255;
  }
  xa.putImageData(ia, 0, 0); xn.putImageData(inn, 0, 0); xr.putImageData(ir, 0, 0);
  const mk = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: mk(ca, true), normalMap: mk(cn), roughnessMap: mk(cr) };
}

const clamp = v => Math.max(0, Math.min(255, v));

// Sichtbeton mit Schalungsfugen, Ankerlöchern und Wasserschlieren
export function concreteWall(n = 512) {
  const nz = noiseField(n, 6, 5), fine = noiseField(n, 64, 2), streak = noiseField(n, 3, 3);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  const panel = n / 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    let v = 128 + (nz[i] - 0.5) * 60 + (fine[i] - 0.5) * 26;
    let h = nz[i] * 0.3 + fine[i] * 0.25;
    const sx = x % panel, sy = y % panel;
    if (sx < 2 || sy < 2) { v -= 28; h -= 0.6; }
    const hx = (x % (panel / 2)) - panel / 4, hy = (y % (panel / 2)) - panel / 4;
    if (hx * hx + hy * hy < 30) { v -= 50; h -= 1.2; }
    const s = Math.max(0, streak[(x * 7 % n)] - 0.45) * (y / n) * 90; v -= s;
    A[i * 3] = clamp(v * 1.02); A[i * 3 + 1] = clamp(v * 1.0); A[i * 3 + 2] = clamp(v * 0.95);
    Hh[i] = h; R[i] = 0.82 + (fine[i] - 0.5) * 0.2;
  }
  return toTextures(n, A, Hh, R, { normal: 3 });
}

// Bodenbeton mit großen Platten
export function concreteFloor(n = 512) {
  const nz = noiseField(n, 5, 5), fine = noiseField(n, 80, 2), oil = noiseField(n, 4, 3);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    let v = 104 + (nz[i] - 0.5) * 46 + (fine[i] - 0.5) * 30;
    let h = fine[i] * 0.4 + nz[i] * 0.2;
    if (x % (n / 2) < 3 || y % (n / 2) < 3) { v -= 30; h -= 0.8; }
    const o = Math.max(0, oil[i] - 0.6) * 140; v -= o;
    A[i * 3] = clamp(v); A[i * 3 + 1] = clamp(v * 0.99); A[i * 3 + 2] = clamp(v * 0.96);
    Hh[i] = h; R[i] = 0.88 - o / 300;
  }
  return toTextures(n, A, Hh, R, { normal: 2 });
}

// Riffelblech
export function diamondPlate(n = 256) {
  const nz = noiseField(n, 8, 3);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  const s = n / 8;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    const cellx = Math.floor(x / s), celly = Math.floor(y / s), lx = x % s - s / 2, ly = y % s - s / 2;
    const dir = (cellx + celly) % 2 ? 1 : -1;
    const u = (lx + dir * ly) / 1.4, w = (lx - dir * ly) / 1.4;
    const ridge = Math.abs(w) < s * 0.32 && Math.abs(u) < 2.2 ? 1 : 0;
    let v = 120 + (nz[i] - 0.5) * 50 + ridge * 18;
    A[i * 3] = clamp(v * 0.95); A[i * 3 + 1] = clamp(v); A[i * 3 + 2] = clamp(v * 1.05);
    Hh[i] = ridge * 1.2 + nz[i] * 0.1; R[i] = 0.45 - ridge * 0.1 + (nz[i] - 0.5) * 0.3;
  }
  return toTextures(n, A, Hh, R, { normal: 4 });
}

// Wellblech für Container (neutral, wird per Materialfarbe eingefärbt)
export function corrugated(n = 256) {
  const nz = noiseField(n, 6, 4), rust = noiseField(n, 10, 4);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, wave = Math.sin(x / n * Math.PI * 2 * 12);
    const r = Math.max(0, rust[i] - 0.62) * 3;
    let v = 200 + wave * 22 + (nz[i] - 0.5) * 30;
    A[i * 3] = clamp(v * (1 - r * 0.2) + r * 40); A[i * 3 + 1] = clamp(v * (1 - r * 0.45)); A[i * 3 + 2] = clamp(v * (1 - r * 0.6));
    Hh[i] = wave * 1.5; R[i] = 0.55 + r * 0.35;
  }
  return toTextures(n, A, Hh, R, { normal: 3 });
}

// Holzkisten-Bretter
export function planks(n = 256) {
  const grain = noiseField(n, 6, 4), fine = noiseField(n, 40, 2);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, board = Math.floor(y / (n / 5));
    const g = grain[(board * 37 % n) * n + ((x + board * 50) % n)];
    let v = 0.55 + (g - 0.5) * 0.4 + (fine[i] - 0.5) * 0.1;
    let h = g * 0.4;
    if (y % (n / 5) < 3) { v *= 0.45; h -= 0.9; }
    if (x < 10 || x > n - 10) { v *= 0.8; h += 0.5; }
    A[i * 3] = clamp(170 * v + 30); A[i * 3 + 1] = clamp(118 * v + 18); A[i * 3 + 2] = clamp(70 * v + 10);
    Hh[i] = h; R[i] = 0.75;
  }
  return toTextures(n, A, Hh, R, { normal: 3 });
}

// Lackierter Stahl (Turbinen, Geländer)
export function paintedSteel(n = 256) {
  const nz = noiseField(n, 6, 4), chips = noiseField(n, 30, 2);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, chip = chips[i] > 0.72 ? 1 : 0;
    let v = 215 + (nz[i] - 0.5) * 30;
    if (y % (n / 4) < 2) v -= 60;
    const rivet = ((x % 32) - 16) ** 2 + ((y % (n / 4)) - 8) ** 2 < 6;
    A[i * 3] = clamp(chip ? 90 : v); A[i * 3 + 1] = clamp(chip ? 88 : v); A[i * 3 + 2] = clamp(chip ? 86 : v);
    Hh[i] = (rivet ? 1 : 0) - chip * 0.3 + nz[i] * 0.1; R[i] = chip ? 0.8 : 0.42 + nz[i] * 0.1;
  }
  return toTextures(n, A, Hh, R, { normal: 3 });
}

// Wasser-Normalen (animiert über Offset)
export function waterNormal(n = 256) {
  const a = noiseField(n, 8, 4), b = noiseField(n, 16, 3);
  const A = new Uint8ClampedArray(n * n * 3).fill(128), Hh = new Float32Array(n * n), R = new Float32Array(n * n).fill(0.1);
  for (let i = 0; i < n * n; i++) Hh[i] = a[i] * 0.7 + b[i] * 0.3;
  return toTextures(n, A, Hh, R, { normal: 6 }).normalMap;
}

// Stoff für Anzüge
export function fabric(n = 128) {
  const nz = noiseField(n, 8, 3);
  const A = new Uint8ClampedArray(n * n * 3), Hh = new Float32Array(n * n), R = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, weave = ((x + y) % 4 < 2 ? 1 : 0) * 0.5 + (Math.abs(x - y) % 4 < 2 ? 0.5 : 0);
    const v = 200 + (nz[i] - 0.5) * 40 + weave * 10;
    A[i * 3] = A[i * 3 + 1] = A[i * 3 + 2] = clamp(v);
    Hh[i] = weave * 0.6; R[i] = 0.9;
  }
  return toTextures(n, A, Hh, R, { normal: 2 });
}

// Warnstreifen
export function hazard(n = 128) {
  const c = canvas(n), x = c.getContext('2d');
  x.fillStyle = '#e8b21c'; x.fillRect(0, 0, n, n);
  x.fillStyle = '#1b1b1b';
  for (let i = -n; i < n * 2; i += n / 4) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + n / 8, 0); x.lineTo(i + n / 8 - n, n); x.lineTo(i - n, n); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Schriftzug als Textur (Schilder, Bodenmarkierungen)
export function label(text, opts = {}) {
  const w = opts.w || 512, h = opts.h || 512, c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d');
  if (opts.bg) { x.fillStyle = opts.bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = opts.color || '#f2efe6'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `${opts.weight || 800} ${opts.size || 380}px ${opts.font || 'Rajdhani, Arial Narrow, sans-serif'}`;
  if (opts.worn) x.globalAlpha = 0.85;
  x.fillText(text, w / 2, h / 2 + (opts.dy || 0));
  if (opts.sub) { x.font = `700 ${opts.subSize || 60}px Rajdhani, Arial Narrow, sans-serif`; x.fillText(opts.sub, w / 2, h * 0.86); }
  if (opts.worn) { // abgenutzte Farbe
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1400; i++) { x.globalAlpha = rnd() * 0.6; x.fillRect(rnd() * w, rnd() * h, rnd() * 6, rnd() * 3); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Weicher runder Partikel (Rauch, Mündungsfeuer)
export function softDot(n = 128, inner = 0) {
  const c = canvas(n), x = c.getContext('2d'), g = x.createRadialGradient(n / 2, n / 2, inner, n / 2, n / 2, n / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, n, n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function smokePuff(n = 128) {
  const nz = noiseField(n, 4, 4), c = canvas(n), x = c.getContext('2d'), im = x.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) {
    const i = y * n + xx, d = Math.hypot(xx - n / 2, y - n / 2) / (n / 2);
    const a = Math.max(0, 1 - d) ** 1.2 * (0.55 + nz[i] * 0.9);
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 235; im.data[i * 4 + 3] = clamp(a * 255);
  }
  x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function hexGrid(n = 256) {
  const c = canvas(n), x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineWidth = 2;
  const s = 16, hh = s * Math.sqrt(3);
  for (let row = -1; row < n / hh + 1; row++) for (let col = -1; col < n / (s * 1.5) + 1; col++) {
    const px = col * s * 1.5, py = row * hh + (col % 2 ? hh / 2 : 0);
    x.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2; x.lineTo(px + Math.cos(a) * s, py + Math.sin(a) * s); } x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
