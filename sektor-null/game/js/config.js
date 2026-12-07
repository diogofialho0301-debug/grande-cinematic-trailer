// Sektor Null – zentrale, leicht anpassbare Spielwerte.
// Alle Zeiten in Sekunden, Strecken in Metern, Winkel in Grad.

export const MODES = {
  ranked: {
    id: 'ranked', name: 'Rangliste', sub: 'Volle Partie gegen Bots · zählt für die lokale Prototyp-Wertung',
    teamSize: 5, winRounds: 13, swapAfter: 12, buyTime: 25, roundTime: 100, plantTime: 4,
    coreTimer: 45, defuseTime: 7, defuseCheckpoint: 3.5, endTime: 6, startCredits: 800,
    overtime: true, league: true,
  },
  casual: {
    id: 'casual', name: 'Locker', sub: 'Gleiche Regeln, keine Wertung',
    teamSize: 5, winRounds: 13, swapAfter: 12, buyTime: 25, roundTime: 100, plantTime: 4,
    coreTimer: 45, defuseTime: 7, defuseCheckpoint: 3.5, endTime: 6, startCredits: 800,
    overtime: false, league: false,
  },
  quick: {
    id: 'quick', name: 'Schnelles Spiel', sub: 'Bis 5 Siege · Seitenwechsel nach 4 Runden',
    teamSize: 5, winRounds: 5, swapAfter: 4, buyTime: 15, roundTime: 85, plantTime: 4,
    coreTimer: 40, defuseTime: 7, defuseCheckpoint: 3.5, endTime: 5, startCredits: 1200,
    overtime: false, league: false,
  },
  single: {
    id: 'single', name: 'Einzelne Runde', sub: 'Eine Runde gegen Bots zum Ausprobieren',
    teamSize: 5, winRounds: 1, swapAfter: 99, buyTime: 20, roundTime: 100, plantTime: 4,
    coreTimer: 45, defuseTime: 7, defuseCheckpoint: 3.5, endTime: 6, startCredits: 3900,
    overtime: false, league: false,
  },
  training: {
    id: 'training', name: 'Training', sub: 'Schießstand, Rückstoß-Wand und Bewegung · unendlich Guthaben',
    teamSize: 1, winRounds: 0, swapAfter: 0, buyTime: 0, roundTime: 0, plantTime: 4,
    coreTimer: 45, defuseTime: 7, defuseCheckpoint: 3.5, endTime: 0, startCredits: 9000,
    overtime: false, league: false, training: true,
  },
};

export const OVERTIME = { credits: 5000, leadNeeded: 2, maxRoundsBeforeSuddenDeath: 4 };

export const ECON = {
  win: 3000, lossBase: 1900, lossStep: 500, lossMax: 2900, kill: 200,
  plantTeam: 300,      // jeder Angreifer, auch bei verlorener Runde
  defuseBonus: 200,    // nur der Entschärfer
  max: 9000,
  timeoutSurvivorPenalty: true, // Angreifer, die den Zeitablauf überleben, bekommen keinen Verlustbonus
};

export const MOVE = {
  run: 5.4, walk: 2.9, crouch: 2.0, accel: 48, decel: 62, airAccel: 9,
  jumpV: 6.0, gravity: 18, stepH: 0.46, radius: 0.36, height: 1.8, crouchHeight: 1.3,
  eye: 1.62, crouchEye: 1.18, accurateSpeed: 1.3,
};

// Hörweiten (Meter). 0 = lautlos.
export const SOUND_RANGE = {
  run: 26, walk: 0, crouch: 0, land: 20, jump: 14, shot: 85, reload: 9,
  plant: 30, defuse: 22, ability: 24, explosion: 90, pickup: 10,
};

// Rückstoßmuster: pro Schuss [seitlich, hoch] in Grad. Deterministisch.
function pattern(climb, drift) {
  const p = [];
  for (let i = 0; i < 40; i++) {
    const up = i < climb.length ? climb[i] : 0.1;
    const side = i < climb.length ? (i % 2 ? 0.04 : -0.03) : drift[(i - climb.length) % drift.length];
    p.push([side, up]);
  }
  return p;
}

export const WEAPONS = {
  funke: {
    id: 'funke', name: 'Funke', cls: 'Pistole', slot: 2, price: 0,
    dmg: [[0, 26], [18, 22], [35, 17]], head: 3.0, legs: 0.8,
    rate: 6.5, auto: false, mag: 12, reserve: 48, reload: 1.5, pen: 0.4,
    moveErr: 2.4, airErr: 7, crouchBonus: 0.8, recover: 0.16, viewKick: 0.45,
    pat: pattern([0.9, 1.0, 1.0, 1.1, 1.1, 1.1], [0.15, -0.15]), speed: 1.0,
    strong: 'Gratis, präzise beim ersten Schuss', weak: 'Wenig Schaden auf Distanz',
  },
  riegel: {
    id: 'riegel', name: 'Riegel', cls: 'Schwere Pistole', slot: 2, price: 600,
    dmg: [[0, 48], [20, 42], [40, 34]], head: 3.2, legs: 0.8,
    rate: 2.4, auto: false, mag: 7, reserve: 21, reload: 2.0, pen: 0.8,
    moveErr: 3.0, airErr: 8, crouchBonus: 0.8, recover: 0.32, viewKick: 0.6,
    pat: pattern([2.6, 2.8, 2.8], [0.3, -0.3]), speed: 1.0,
    strong: 'Ein Kopftreffer tötet ohne Weste', weak: 'Langsam, bestraft Fehlschüsse',
  },
  wespe: {
    id: 'wespe', name: 'Wespe', cls: 'Maschinenpistole', slot: 1, price: 1500,
    dmg: [[0, 25], [15, 21], [30, 17]], head: 2.6, legs: 0.8,
    rate: 13, auto: true, mag: 30, reserve: 90, reload: 2.1, pen: 0.5,
    moveErr: 1.0, airErr: 5, crouchBonus: 0.9, recover: 0.075, viewKick: 0.35,
    pat: pattern([0.35, 0.4, 0.45, 0.45, 0.4, 0.35, 0.3], [0.22, 0.22, -0.25, -0.25, -0.2, 0.25]), speed: 1.05,
    strong: 'Treffsicher im Laufen, schnell', weak: 'Schwach gegen Weste und auf Distanz',
  },
  brecher: {
    id: 'brecher', name: 'Brecher', cls: 'Schrotflinte', slot: 1, price: 1700,
    dmg: [[0, 15], [8, 10], [15, 5]], head: 2.0, legs: 0.8, pellets: 9,
    rate: 1.1, auto: false, mag: 6, reserve: 18, reload: 2.6, pen: 0.2,
    moveErr: 0.6, airErr: 2, crouchBonus: 1, recover: 0.5, viewKick: 0.8,
    pat: pattern([3.5], [0]), speed: 0.98, spreadPattern: 2.6,
    strong: 'Tödlich auf kurze Distanz', weak: 'Nutzlos ab etwa 15 Metern',
  },
  falke: {
    id: 'falke', name: 'Falke', cls: 'Sturmgewehr', slot: 1, price: 2900,
    dmg: [[0, 36], [30, 32], [50, 29]], head: 4.0, legs: 0.8,
    rate: 9.8, auto: true, mag: 25, reserve: 75, reload: 2.4, pen: 1.6,
    moveErr: 4.2, airErr: 10, crouchBonus: 0.85, recover: 0.1, viewKick: 0.5,
    pat: pattern([0.4, 0.55, 0.7, 0.75, 0.75, 0.65, 0.55, 0.5, 0.45], [0.38, 0.38, 0.38, 0.35, -0.4, -0.42, -0.42, -0.4, -0.35, 0.35]),
    speed: 0.94,
    strong: 'Kopftreffer tötet mit leichter Weste, gute Durchschlagskraft', weak: 'Rückstoß braucht Übung, ungenau im Laufen',
  },
  lanze: {
    id: 'lanze', name: 'Lanze', cls: 'Präzisionsgewehr', slot: 1, price: 4600,
    dmg: [[0, 145], [60, 140]], head: 2.0, legs: 0.85,
    rate: 0.75, auto: false, mag: 5, reserve: 15, reload: 3.4, pen: 2.6,
    moveErr: 9, airErr: 14, crouchBonus: 0.8, recover: 0.9, viewKick: 0.9,
    pat: pattern([4.0], [0]), speed: 0.86, scope: 2.6, unscopedErr: 4.5,
    strong: 'Ein Treffer am Oberkörper reicht fast immer', weak: 'Teuer, langsam, ungenau ohne Zielfernrohr',
  },
};

export const ARMOR = {
  light: { name: 'Leichte Weste', price: 400, points: 25 },
  heavy: { name: 'Schwere Weste', price: 1000, points: 50 },
  absorb: 0.7, // Anteil des Schadens, den die Weste aufnimmt, solange sie hält
};

export const NADES = {
  smoke: { name: 'Rauchgranate', price: 300, max: 1, fuse: 1.6, radius: 4.8, duration: 17, key: '1' },
  flash: { name: 'Blendgranate', price: 250, max: 2, fuse: 1.3, blind: 2.6, key: '2' },
  frag: { name: 'Splittergranate', price: 300, max: 1, fuse: 1.8, radius: 6.5, dmg: 98, key: '3' },
  fire: { name: 'Brandgranate', price: 450, max: 1, fuse: 1.7, radius: 4, duration: 7, dps: 32, key: '4' },
  decoy: { name: 'Lärmgranate', price: 150, max: 1, fuse: 1.2, duration: 7, key: '5' },
};
export const NADE_CARRY_MAX = 3;

// Fähigkeiten-Typen werden in abilities.js umgesetzt.
export const AGENTS = [
  {
    id: 'vela', name: 'Vela Kross', role: 'Einstieg', color: 0xff8a3d,
    bio: 'Ehemalige Rettungstaucherin der Talsperre. Seit dem Nullpunkt-Unglück geht sie als Erste durch jede Tür.',
    look: 'Leichte Panzerung, Schub-Rucksack mit zwei Düsen, orange Signalstreifen.',
    persona: 'Schnell, direkt, ungeduldig.',
    abilities: {
      C: { name: 'Blendscheibe', kind: 'flash', charges: 2, price: 200, desc: 'Geworfene Scheibe, blendet alle, die hinsehen. Prallt einmal ab.' },
      Q: { name: 'Schockfeld', kind: 'slow', charges: 1, price: 150, desc: 'Feld (4 m) verlangsamt Gegner 4 s um 45 %. Sichtbar und hörbar.' },
      E: { name: 'Sprungmodul', kind: 'dash', charges: 1, recharge: 25, desc: 'Kurzer Schub (7 m) in Laufrichtung. Laut.' },
      X: { name: 'Überlast', kind: 'overdrive', cost: 7, desc: '10 s: halbe Laufungenauigkeit, Sprungmodul lädt bei Abschuss neu.' },
    },
  },
  {
    id: 'juri', name: 'Juri Halden', role: 'Aufklärung', color: 0x7bd88f,
    bio: 'Früher Messtechniker im Staudamm. Kennt jede Leitung und jedes Echo im Beton.',
    look: 'Antennen-Rucksack, Bogen-Werfer am Unterarm, grüne Leuchtpunkte.',
    persona: 'Ruhig, genau, trockener Humor.',
    abilities: {
      C: { name: 'Horchwanze', kind: 'trap', charges: 1, price: 200, desc: 'Stolperdraht (6 m). Markiert Gegner beim Auslösen für 2 s. Zerstörbar.' },
      Q: { name: 'Rauchsonde', kind: 'smallsmoke', charges: 1, price: 100, desc: 'Kleiner Rauch (3,5 m) für 9 s.' },
      E: { name: 'Echo-Pfeil', kind: 'pulse', charges: 1, recharge: 35, desc: 'Pfeil pulst 2-mal und zeigt Gegner in 12 m mit Sichtlinie für 1 s.' },
      X: { name: 'Weitblick', kind: 'wide', cost: 8, desc: '3 Pulse (45 m) zeigen Gegner 1 s auf der Minikarte. Gegner hören die Pulse.' },
    },
  },
  {
    id: 'mara', name: 'Mara Steiner', role: 'Kontrolle', color: 0x9aa7ff,
    bio: 'Ingenieurin für Schleusentechnik. Steuert Nebel und Feuer wie früher Wasserstände.',
    look: 'Zwei Kanister am Rücken, Schutzmaske, violette Ventile.',
    persona: 'Kühl, planend, spricht in Zeitangaben.',
    abilities: {
      C: { name: 'Brandkanister', kind: 'fire', charges: 1, price: 250, desc: 'Brandfläche (4 m) für 7 s, 30 Schaden pro Sekunde.' },
      Q: { name: 'Ablenker', kind: 'decoy', charges: 1, price: 100, desc: 'Erzeugt 7 s falsche Schritte und Schüsse.' },
      E: { name: 'Nebelwerfer', kind: 'aimsmoke', charges: 2, recharge: 40, desc: 'Setzt Rauch (4,5 m, 16 s) auf den Zielpunkt, bis 45 m.' },
      X: { name: 'Schleier', kind: 'smokewall', cost: 7, desc: 'Rauchwand (20 m) in Blickrichtung für 14 s.' },
    },
  },
  {
    id: 'okan', name: 'Okan Brand', role: 'Absicherung', color: 0x52c7d8,
    bio: 'Hat den Werksschutz geleitet, bis es kein Werk mehr gab. Hält Positionen, die andere aufgeben.',
    look: 'Schwere Schulterplatte, Barriere-Generator am Gürtel, türkise Lampen.',
    persona: 'Geduldig, beschützend, wenige Worte.',
    abilities: {
      C: { name: 'Sperrdraht', kind: 'trap', charges: 2, price: 150, slowing: true, desc: 'Stolperdraht: verlangsamt 45 % und zeigt den Gegner 3 s.' },
      Q: { name: 'Feldverband', kind: 'heal', charges: 1, price: 150, desc: 'Heilt dich oder einen Verbündeten im Blick um 50 über 4 s.' },
      E: { name: 'Stahlbarriere', kind: 'wall', charges: 1, recharge: 45, desc: 'Wand (5 × 3 m, 600 Leben) für 30 s.' },
      X: { name: 'Bollwerk', kind: 'bulwark', cost: 7, desc: 'Zone (8 m) für 8 s: Verbündete darin nehmen 35 % weniger Schaden.' },
    },
  },
  {
    id: 'nia', name: 'Nia Sorel', role: 'Flexibel', color: 0xf2d35b,
    bio: 'Kurierin zwischen den Sektoren. Kann alles ein bisschen und improvisiert den Rest.',
    look: 'Kapuze, Gürteltaschen, gelbe Leuchtstreifen, Störsender-Antenne.',
    persona: 'Neugierig, frech, anpassungsfähig.',
    abilities: {
      C: { name: 'Splitterladung', kind: 'frag', charges: 1, price: 250, desc: 'Sprengladung (5 m), bis 80 Schaden.' },
      Q: { name: 'Rauchkapsel', kind: 'smoke', charges: 2, price: 100, desc: 'Geworfener Rauch (4 m) für 12 s.' },
      E: { name: 'Ortungsimpuls', kind: 'selfpulse', charges: 1, recharge: 40, desc: 'Zeigt Gegner in 15 m mit Sichtlinie für 1,5 s.' },
      X: { name: 'Störsender', kind: 'jammer', cost: 8, desc: '8 s: Gegner in 22 m können keine Fähigkeiten nutzen, Minikarte gestört.' },
    },
  },
];

export const ULT_POINTS = { kill: 1, death: 1, plant: 1, defuse: 1 };

export const DIFFICULTY = {
  easy: { name: 'Leicht', react: 0.6, aimErr: 4.5, turn: 220, spray: 0.25, head: 0.1, utility: 0.35, stopToShoot: 0.3 },
  normal: { name: 'Normal', react: 0.38, aimErr: 2.4, turn: 360, spray: 0.55, head: 0.3, utility: 0.6, stopToShoot: 0.8 },
  hard: { name: 'Schwer', react: 0.24, aimErr: 1.3, turn: 520, spray: 0.8, head: 0.45, utility: 0.85, stopToShoot: 1 },
};

export const RANKS = ['Schiefer', 'Basalt', 'Granit', 'Quarz', 'Obsidian', 'Kobalt', 'Nullpunkt'];
export function rankName(rp) {
  const tier = Math.min(RANKS.length - 1, Math.floor(rp / 300));
  if (tier === RANKS.length - 1) return RANKS[tier];
  const div = Math.min(3, Math.floor((rp - tier * 300) / 100) + 1);
  return RANKS[tier] + ' ' + div;
}

export const TEAM_NAMES = { atk: 'Angreifer', def: 'Verteidiger' };
