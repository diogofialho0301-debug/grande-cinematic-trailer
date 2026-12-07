// Karte "Talsperre": Rasterkarte (Zelle = 2 m). Aus dem Raster entstehen
// Kollision, Grafik, Minikarte und Bot-Wegfindung – alles aus einer Quelle.
//
// Zeichen:  #  Betonwand (7 m)     .  Boden          a/d  Startzonen
//           1/2/3  erhöhter Boden (0,4 / 0,8 / 1,2 m), begehbar als Stufen
//           c  Kiste (1,1 m, Deckung, Holz)   C  Container (2,4 m, Stahl)
//           p  Säule (7 m)          t  Turbine (4,5 m)   w  Wasserkanal mit Geländer

export const CELL = 2;
export const W = 44, H = 46;

const g = [];
for (let r = 0; r < H; r++) g.push(new Array(W).fill('#'));
const fill = (c0, r0, c1, r1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) g[r][c] = ch; };
const put = (c, r, ch) => { g[r][c] = ch; };

// --- Grundriss ---
fill(15, 2, 28, 6, 'd');          // Verteidiger-Start (Wärterhaus, Dammkrone)
fill(8, 3, 14, 6, '.');           // Wärtergang West -> A
fill(29, 3, 35, 6, '.');          // Wärtergang Ost -> B
fill(20, 7, 23, 14, '.');         // Leitstand-Flur -> Mitte
fill(2, 7, 14, 18, '.');          // A: Turbinenhalle
fill(29, 7, 41, 18, '.');         // B: Schleusenhof
fill(16, 15, 27, 22, '.');        // Mitte: Kontrollhof
fill(15, 17, 15, 19, '.');        // A-Verbindung (Tor)
fill(28, 17, 28, 19, '.');        // B-Verbindung (Tor)
fill(3, 19, 8, 35, '.');          // A-Haupt: Rohrgang
fill(19, 23, 24, 37, '.');        // Mitte-Gasse
fill(35, 19, 40, 35, '.');        // B-Haupt: Kanalweg
fill(3, 36, 13, 40, '.');         // Zufahrt West
fill(30, 36, 40, 40, '.');        // Zufahrt Ost
fill(14, 38, 29, 43, 'a');        // Angreifer-Start (Zufahrtsplatz)
fill(14, 36, 14, 37, '.'); fill(29, 36, 29, 37, '.');

// --- A-Haupt: Knick und Deckung gegen lange Sichtlinien ---
fill(3, 28, 6, 30, '#');
fill(3, 19, 5, 20, '#'); fill(8, 19, 8, 20, '#'); // Tor zur Turbinenhalle
put(7, 23, 'C'); put(8, 23, 'C');
put(4, 33, 'c'); put(8, 31, 'c');
// --- Mitte-Gasse ---
fill(21, 29, 22, 30, '#');
put(19, 26, 'c'); put(24, 33, 'c');
// --- B-Haupt: Kanal am Rand ---
fill(40, 19, 40, 35, 'w');
fill(35, 19, 36, 20, '#'); fill(39, 19, 39, 20, '#'); // Tor zum Schleusenhof
put(35, 24, 'C'); put(36, 24, 'C');
put(37, 31, 'c');
// --- A: Turbinenhalle ---
fill(6, 10, 7, 11, 't'); fill(10, 13, 11, 14, 't');
fill(2, 7, 4, 8, '3'); put(5, 7, '2'); put(5, 8, '2'); put(6, 7, '1'); put(6, 8, '1');
put(12, 16, 'c'); put(9, 17, 'c'); put(3, 15, 'c'); put(13, 10, 'C'); put(13, 11, 'C');
put(2, 12, 'p'); put(14, 13, 'p');
// --- B: Schleusenhof ---
fill(33, 10, 34, 13, 'C');
fill(37, 14, 38, 15, 'C');
put(31, 16, 'c'); put(40, 10, 'c'); put(30, 12, 'c');
fill(36, 7, 41, 8, 'w');
fill(39, 16, 41, 18, '3'); put(38, 17, '2'); put(37, 17, '1'); put(38, 16, '2'); put(38, 18, '2');
// --- Mitte: Kontrollhof ---
put(21, 18, 'c'); put(22, 18, 'c');
put(17, 16, 'C'); put(26, 21, 'C');
put(18, 17, 'C'); put(18, 18, 'C'); put(25, 19, 'C'); put(25, 20, 'C'); // brechen die Sichtlinie A <-> B
put(18, 20, 'p'); put(25, 16, 'p');
fill(16, 22, 17, 22, '1'); // kleine Rampe
// --- Startzonen etwas Deckung ---
put(17, 4, 'c'); put(26, 4, 'c');
put(16, 41, 'c'); put(27, 41, 'c');

export const GRID = g;

export const H_OF = { '#': 7, 't': 4.5, 'C': 2.4, 'c': 1.1, 'p': 7, 'w': 0.95, '1': 0.4, '2': 0.8, '3': 1.2 };
export const WALKABLE = ch => ch === '.' || ch === 'a' || ch === 'd' || ch === '1' || ch === '2' || ch === '3';
export const floorH = ch => (ch === '1' || ch === '2' || ch === '3') ? H_OF[ch] : 0;

export const cx = c => (c - W / 2) * CELL + CELL / 2;
export const cz = r => (r - H / 2) * CELL + CELL / 2;
export const P = (c, r) => ({ x: cx(c), z: cz(r) });
export const cellOf = (x, z) => [Math.floor(x / CELL + W / 2), Math.floor(z / CELL + H / 2)];
export const at = (c, r) => (c < 0 || r < 0 || c >= W || r >= H) ? '#' : g[r][c];

// Zielorte (Rechtecke in Zellen, inklusive)
export const SITES = {
  A: { name: 'A', title: 'Turbinenhalle', c0: 5, r0: 12, c1: 13, r1: 17, center: P(8.5, 15.5) },
  B: { name: 'B', title: 'Schleusenhof', c0: 29, r0: 9, c1: 36, r1: 16, center: P(31.5, 13.5) },
};
export function siteAt(x, z) {
  const [c, r] = cellOf(x, z);
  for (const k in SITES) { const s = SITES[k]; if (c >= s.c0 && c <= s.c1 && r >= s.r0 && r <= s.r1) return k; }
  return null;
}

export const SPAWN = {
  atk: { c0: 14, r0: 38, c1: 29, r1: 43, points: [P(19, 40), P(21, 41), P(23, 40), P(25, 41), P(22, 42)], face: 0 },
  def: { c0: 15, r0: 2, c1: 28, r1: 6, points: [P(18, 3), P(20, 5), P(22, 3), P(24, 5), P(26, 3)], face: Math.PI },
};

// Taktische Punkte für Bots (Zellkoordinaten -> Welt).
export const TACT = {
  hold: {
    A: [{ p: P(3, 7.5), look: P(6.5, 19.5) }, { p: P(12.5, 16.5), look: P(16, 18) }, { p: P(9, 8.5), look: P(6.5, 19) }],
    B: [{ p: P(40, 17), look: P(37.5, 19) }, { p: P(30, 9.5), look: P(28.5, 18) }, { p: P(35.5, 16), look: P(37.5, 19) }],
    mid: [{ p: P(21.5, 12), look: P(21.5, 22) }, { p: P(16.5, 18.5), look: P(21.5, 23) }],
  },
  stage: { A: P(4.5, 31.5), B: P(36, 26.5), mid: P(21.5, 25) },
  entry: { A: [P(6.5, 19.5), P(9, 16)], B: [P(37.5, 19.5), P(34, 16)] },
  linkEntry: { A: [P(17, 18), P(13, 18)], B: [P(26, 18), P(30, 18)] },
  plant: { A: [P(8, 15.5), P(11.5, 11.5), P(7.5, 13)], B: [P(31.5, 14.5), P(35.5, 11), P(32, 10)] },
  postPlant: {
    A: [P(4, 16.5), P(12.5, 9), P(6.5, 21), P(13, 17), P(3, 11)],
    B: [P(39.5, 12), P(30, 16.5), P(37.5, 21), P(31, 8.5), P(36, 13.5)],
  },
  retakeStage: { A: [P(11, 4.5), P(17, 18.5)], B: [P(32, 4.5), P(26, 18.5)] },
};

// Wegfindung auf dem Raster (A*, 8 Richtungen, Stufen bis 0,46 m nach oben).
export function walkable(c, r) { return WALKABLE(at(c, r)); }
export function findPath(x0, z0, x1, z1) {
  let [sc, sr] = cellOf(x0, z0), [ec, er] = cellOf(x1, z1);
  if (!walkable(sc, sr)) [sc, sr] = nearestWalkable(sc, sr);
  if (!walkable(ec, er)) [ec, er] = nearestWalkable(ec, er);
  const key = (c, r) => r * W + c;
  const open = new Map(), came = new Map(), gs = new Map();
  const h = (c, r) => Math.hypot(c - ec, r - er);
  const startK = key(sc, sr);
  gs.set(startK, 0); open.set(startK, h(sc, sr));
  const closed = new Set();
  while (open.size) {
    let bk = -1, bf = Infinity;
    for (const [k, f] of open) if (f < bf) { bf = f; bk = k; }
    open.delete(bk);
    const c = bk % W, r = (bk - c) / W;
    if (c === ec && r === er) {
      const cells = [[c, r]]; let k = bk;
      while (came.has(k)) { k = came.get(k); cells.push([k % W, (k - k % W) / W]); }
      cells.reverse();
      const pts = cells.map(([c2, r2]) => ({ x: cx(c2), z: cz(r2) }));
      pts[pts.length - 1] = { x: x1, z: z1 };
      return smooth([{ x: x0, z: z0 }, ...pts.slice(1)]);
    }
    closed.add(bk);
    const hc = floorH(at(c, r));
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dc && !dr) continue;
      const nc = c + dc, nr = r + dr, nk = key(nc, nr);
      if (closed.has(nk) || !walkable(nc, nr)) continue;
      if (dc && dr && (!walkable(c + dc, r) || !walkable(c, r + dr))) continue;
      if (floorH(at(nc, nr)) - hc > 0.46) continue;
      const ng = gs.get(bk) + (dc && dr ? 1.414 : 1) + (floorH(at(nc, nr)) !== hc ? 0.3 : 0);
      if (ng < (gs.has(nk) ? gs.get(nk) : Infinity)) { gs.set(nk, ng); came.set(nk, bk); open.set(nk, ng + h(nc, nr)); }
    }
  }
  return null;
}
function nearestWalkable(c, r) {
  for (let d = 1; d < 6; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) if (walkable(c + dc, r + dr)) return [c + dc, r + dr];
  return [c, r];
}
// Prüft, ob eine gerade Strecke begehbar ist (für Pfadglättung).
export function walkLine(a, b) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.4);
  const nx = -(b.z - a.z) / (d || 1), nz = (b.x - a.x) / (d || 1);
  let prevH = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    for (const o of [-0.45, 0, 0.45]) {
      const [c, r] = cellOf(x + nx * o, z + nz * o);
      if (!walkable(c, r)) return false;
    }
    const [c, r] = cellOf(x, z), hh = floorH(at(c, r));
    if (prevH !== null && hh - prevH > 0.46) return false;
    prevH = hh;
  }
  return true;
}
function smooth(pts) {
  const out = [pts[0]]; let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !walkLine(pts[i], pts[j])) j--;
    out.push(pts[j]); i = j;
  }
  return out;
}

// Rechteck-Zusammenfassung gleicher Zellen (für Kollision und Grafik).
export function mergedRects(chars) {
  const used = Array.from({ length: H }, () => new Array(W).fill(false));
  const out = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
    const ch = g[r][c];
    if (used[r][c] || !chars.includes(ch)) continue;
    let c1 = c; while (c1 + 1 < W && g[r][c1 + 1] === ch && !used[r][c1 + 1]) c1++;
    let r1 = r, ok = true;
    while (ok && r1 + 1 < H) { for (let k = c; k <= c1; k++) if (g[r1 + 1][k] !== ch || used[r1 + 1][k]) { ok = false; break; } if (ok) r1++; }
    for (let rr = r; rr <= r1; rr++) for (let k = c; k <= c1; k++) used[rr][k] = true;
    out.push({ ch, c0: c, r0: r, c1, r1 });
  }
  return out;
}

export function asciiMap() { return g.map(r => r.join('')).join('\n'); }
