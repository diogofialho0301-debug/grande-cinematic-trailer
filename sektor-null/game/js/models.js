// Prozedurale Modelle: Operatoren, Waffen, Energiekern.
// Platzhalter-Qualität: klare Silhouetten, eigene Formen, keine Kopien.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as TX from './textures.js';

const fab = TX.fabric(128);
const MAT = {
  gun: new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.85, roughness: 0.32 }),
  poly: new THREE.MeshStandardMaterial({ color: 0x1d1f22, metalness: 0.1, roughness: 0.65 }),
  glass: new THREE.MeshStandardMaterial({ color: 0x0b1a22, metalness: 0.9, roughness: 0.05, emissive: 0x081820 }),
  glove: new THREE.MeshStandardMaterial({ color: 0x232323, roughness: 0.8 }),
  skin: new THREE.MeshStandardMaterial({ color: 0x9a7a62, roughness: 0.7 }),
};
const accent = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.3, roughness: 0.5 });
const glow = c => new THREE.MeshStandardMaterial({ color: 0x111111, emissive: c, emissiveIntensity: 3 });

function bx(w, h, d, m, x = 0, y = 0, z = 0, r = 0) {
  const g = r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.castShadow = true; return mesh;
}
function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, axis = 'z', seg = 16) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2; else if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z); mesh.castShadow = true; return mesh;
}

// ---------- Waffen (Lauf zeigt nach -z, Griff im Ursprung) ----------
const WCOL = { funke: 0x8a95a0, riegel: 0x6b4a32, wespe: 0xd8692b, brecher: 0x5b6b3a, falke: 0x3c8f96, lanze: 0x7d7f86 };
export function makeWeapon(id) {
  const g = new THREE.Group(), ac = accent(WCOL[id] || 0x888888);
  const add = (...m) => m.forEach(o => g.add(o));
  let muzzle = -0.3;
  switch (id) {
    case 'funke':
      add(bx(0.034, 0.042, 0.19, MAT.gun, 0, 0.055, -0.06, 0.006), bx(0.03, 0.11, 0.045, MAT.poly, 0, -0.01, 0.015, 0.01),
        bx(0.036, 0.012, 0.14, ac, 0, 0.03, -0.05)); muzzle = -0.16; break;
    case 'riegel':
      add(bx(0.04, 0.05, 0.24, MAT.gun, 0, 0.06, -0.08, 0.008), bx(0.036, 0.12, 0.05, ac, 0, -0.01, 0.015, 0.012),
        bx(0.044, 0.03, 0.06, MAT.gun, 0, 0.065, -0.22, 0.008), bx(0.012, 0.016, 0.02, MAT.poly, 0, 0.09, -0.17)); muzzle = -0.26; break;
    case 'wespe':
      add(bx(0.05, 0.08, 0.32, MAT.poly, 0, 0.05, -0.1, 0.012), bx(0.052, 0.03, 0.2, ac, 0, 0.1, -0.12, 0.01),
        cyl(0.014, 0.014, 0.12, MAT.gun, 0, 0.06, -0.32), bx(0.03, 0.16, 0.04, MAT.gun, 0, -0.06, -0.1, 0.008),
        bx(0.032, 0.1, 0.045, MAT.poly, 0, -0.02, 0.03, 0.01), bx(0.02, 0.02, 0.18, MAT.gun, 0, 0.06, 0.14));
      muzzle = -0.38; break;
    case 'brecher':
      add(bx(0.055, 0.08, 0.34, MAT.gun, 0, 0.05, -0.08, 0.01), cyl(0.02, 0.02, 0.62, MAT.gun, 0, 0.075, -0.5),
        cyl(0.017, 0.017, 0.5, MAT.gun, 0, 0.035, -0.45), bx(0.06, 0.05, 0.16, ac, 0, 0.035, -0.4, 0.015),
        bx(0.045, 0.09, 0.26, ac, 0, 0.02, 0.19, 0.015), bx(0.035, 0.1, 0.045, MAT.poly, 0, -0.02, 0.03, 0.01));
      muzzle = -0.82; break;
    case 'falke':
      add(bx(0.055, 0.085, 0.42, MAT.gun, 0, 0.055, -0.1, 0.01), bx(0.06, 0.065, 0.28, ac, 0, 0.055, -0.42, 0.012),
        cyl(0.012, 0.012, 0.24, MAT.gun, 0, 0.06, -0.66), cyl(0.02, 0.016, 0.05, MAT.gun, 0, 0.06, -0.78),
        bx(0.035, 0.18, 0.06, MAT.poly, 0, -0.06, -0.16, 0.01), bx(0.034, 0.1, 0.045, MAT.poly, 0, -0.02, 0.04, 0.01),
        bx(0.045, 0.08, 0.24, MAT.poly, 0, 0.04, 0.22, 0.015), bx(0.03, 0.045, 0.08, MAT.gun, 0, 0.12, -0.12, 0.006),
        bx(0.022, 0.03, 0.004, MAT.glass, 0, 0.125, -0.08));
      g.children[4].rotation.x = 0.18; muzzle = -0.82; break;
    case 'lanze':
      add(bx(0.06, 0.09, 0.5, MAT.gun, 0, 0.05, -0.1, 0.012), cyl(0.016, 0.018, 0.75, MAT.gun, 0, 0.065, -0.7),
        cyl(0.03, 0.03, 0.34, MAT.poly, 0, 0.15, -0.12), cyl(0.038, 0.032, 0.05, MAT.poly, 0, 0.15, -0.3),
        bx(0.05, 0.11, 0.3, ac, 0, 0.03, 0.26, 0.02), bx(0.034, 0.1, 0.045, MAT.poly, 0, -0.02, 0.04, 0.01),
        bx(0.03, 0.12, 0.05, MAT.gun, 0, -0.04, -0.2, 0.008));
      muzzle = -1.08; break;
  }
  g.userData.muzzle = new THREE.Vector3(0, 0.06, muzzle);
  return g;
}

// ---------- Operatoren ----------
const SUIT = { t1: 0x34373b, t2: 0x6c7277 };
export function makeCharacter(agent, teamKey) {
  const root = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ map: fab.map, normalMap: fab.normalMap, color: SUIT[teamKey], roughness: 0.9 });
  const armor = new THREE.MeshStandardMaterial({ color: teamKey === 't1' ? 0x5a4a3a : 0xb9bec4, metalness: 0.35, roughness: 0.45 });
  const ac = accent(agent.color);
  const strip = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff3b3b, emissiveIntensity: 2.5 });
  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  torso.add(bx(0.4, 0.5, 0.24, suit, 0, 0.27, 0, 0.08));
  torso.add(bx(0.44, 0.34, 0.29, armor, 0, 0.33, 0, 0.05));
  torso.add(bx(0.3, 0.05, 0.02, strip, 0, 0.42, -0.15)); // Brust-Kennung
  torso.add(bx(0.06, 0.04, 0.2, strip, -0.23, 0.48, 0)); torso.add(bx(0.06, 0.04, 0.2, strip, 0.23, 0.48, 0));
  torso.add(bx(0.4, 0.08, 0.26, ac, 0, 0.06, 0, 0.03)); // Gürtel in Operator-Farbe
  const head = new THREE.Group(); head.position.y = 0.67; torso.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), MAT.skin));
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), armor); helmet.position.y = 0.02; head.add(helmet);
  head.add(bx(0.2, 0.05, 0.05, glow(agent.color), 0, 0.01, -0.1, 0.02));
  head.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // Ausrüstung je Operator
  switch (agent.id) {
    case 'vela': torso.add(cyl(0.05, 0.06, 0.32, MAT.gun, -0.1, 0.32, 0.2, 'y'), cyl(0.05, 0.06, 0.32, MAT.gun, 0.1, 0.32, 0.2, 'y'), bx(0.05, 0.03, 0.03, glow(0xff8a3d), -0.1, 0.14, 0.2), bx(0.05, 0.03, 0.03, glow(0xff8a3d), 0.1, 0.14, 0.2)); break;
    case 'juri': torso.add(bx(0.3, 0.32, 0.14, suit, 0, 0.3, 0.2, 0.04), cyl(0.008, 0.008, 0.5, MAT.gun, 0.1, 0.65, 0.22, 'y'), bx(0.04, 0.04, 0.04, glow(0x7bd88f), 0.1, 0.9, 0.22)); break;
    case 'mara': torso.add(cyl(0.08, 0.08, 0.36, ac, -0.1, 0.3, 0.21, 'y'), cyl(0.08, 0.08, 0.36, ac, 0.1, 0.3, 0.21, 'y')); head.add(bx(0.14, 0.09, 0.07, MAT.poly, 0, -0.05, -0.1, 0.03)); break;
    case 'okan': torso.add(bx(0.2, 0.08, 0.3, armor, -0.29, 0.5, 0, 0.03), bx(0.16, 0.1, 0.08, glow(0x52c7d8), 0.14, 0.08, -0.15, 0.02)); break;
    case 'nia': { const hood = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), suit); hood.position.set(0, 0.0, 0.03); head.add(hood); torso.add(cyl(0.006, 0.006, 0.4, MAT.gun, -0.12, 0.6, 0.18, 'y')); break; }
  }
  const limb = (len, r, m) => { const g = new THREE.Group(); const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 4, 10), m); mesh.position.y = -len / 2 - r * 0.5; mesh.castShadow = true; g.add(mesh); return g; };
  const legL = limb(0.72, 0.085, suit), legR = limb(0.72, 0.085, suit);
  legL.position.set(-0.11, 0, 0); legR.position.set(0.11, 0, 0); hips.add(legL, legR);
  const boot = () => bx(0.12, 0.09, 0.2, MAT.poly, 0, -0.86, -0.03, 0.03);
  legL.add(boot()); legR.add(boot());
  const armR = limb(0.5, 0.06, suit), armL = limb(0.5, 0.06, suit);
  armR.position.set(0.25, 0.5, 0); armL.position.set(-0.25, 0.5, 0); torso.add(armR, armL);
  armR.rotation.x = 1.25; armL.rotation.x = 1.35; armL.rotation.z = -0.5;
  const gunMount = new THREE.Group(); gunMount.position.set(0.12, 0.38, -0.38); torso.add(gunMount);
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { root, hips, torso, head, legL, legR, armL, armR, gunMount, strip, gun: null, walkT: 0 };
}

export function setCharacterWeapon(ch, id) {
  if (ch.gunId === id) return;
  if (ch.gun) ch.gunMount.remove(ch.gun);
  ch.gun = makeWeapon(id); ch.gunMount.add(ch.gun); ch.gunId = id;
}

// Laufanimation und Haltung
export function animateCharacter(ch, a, dt) {
  const sp = Math.hypot(a.vel.x, a.vel.z);
  ch.walkT += dt * sp * 1.9;
  const sw = Math.sin(ch.walkT) * Math.min(1, sp / 4) * 0.7;
  const crouch = a.crouching ? 1 : 0;
  ch.hips.position.y += ((0.95 - crouch * 0.38) - ch.hips.position.y) * Math.min(1, dt * 12);
  ch.legL.rotation.x = sw - crouch * 0.9; ch.legR.rotation.x = -sw - crouch * 0.9;
  ch.torso.rotation.x = -a.pitch * 0.5 + crouch * 0.15;
  ch.root.position.set(a.pos.x, a.pos.y, a.pos.z);
  if (a.alive) { ch.root.rotation.set(0, a.yaw, 0); ch.deadT = 0; }
  else { ch.deadT = Math.min(1, (ch.deadT || 0) + dt * 3); ch.root.rotation.set(0, a.yaw, 0); ch.root.rotateX(ch.deadT * 1.45); ch.root.position.y = a.pos.y + 0.12 * ch.deadT; }
}

// ---------- Energiekern ----------
export function makeCore() {
  const g = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({ color: 0x2c3238, metalness: 0.8, roughness: 0.3 });
  const glowM = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0x5ef0ff, emissiveIntensity: 4 });
  g.add(cyl(0.16, 0.16, 0.42, glowM, 0, 0.26, 0, 'y', 20));
  for (const y of [0.08, 0.44]) g.add(cyl(0.22, 0.22, 0.08, shell, 0, y, 0, 'y', 24));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2; g.add(bx(0.04, 0.42, 0.04, shell, Math.cos(a) * 0.2, 0.26, Math.sin(a) * 0.2)); }
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 0.95, 48), new THREE.MeshBasicMaterial({ color: 0x5ef0ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; ring.visible = false; g.add(ring);
  const light = new THREE.PointLight(0x5ef0ff, 6, 8, 2); light.position.y = 0.5; g.add(light);
  g.userData = { glowM, ring, light };
  return g;
}
