// Einstellungen und Tastenbelegung (lokal gespeichert, falls der Browser es erlaubt).
export const DEFAULT_BINDS = {
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', crouch: 'KeyV', walk: 'ShiftLeft',
  reload: 'KeyR', use: 'KeyF', primary: 'Digit1', secondary: 'Digit2', nadeSel: 'Digit3', nadeThrow: 'KeyG',
  abC: 'KeyC', abQ: 'KeyQ', abE: 'KeyE', abX: 'KeyX', buy: 'KeyB', board: 'Tab', comms: 'KeyT', ping: 'KeyZ',
};
export const BIND_LABELS = {
  forward: 'Vorwärts', back: 'Rückwärts', left: 'Links', right: 'Rechts', jump: 'Springen', crouch: 'Ducken', walk: 'Gehen (leise)',
  reload: 'Nachladen', use: 'Benutzen (Kern platzieren/entschärfen)', primary: 'Hauptwaffe', secondary: 'Pistole', nadeSel: 'Granate wählen', nadeThrow: 'Granate werfen',
  abC: 'Fähigkeit C', abQ: 'Fähigkeit Q', abE: 'Signatur-Fähigkeit E', abX: 'Ultimative Fähigkeit X', buy: 'Kaufmenü', board: 'Punktetafel', comms: 'Schnellkommunikation', ping: 'Markieren',
};
export const DEFAULTS = {
  sens: 1, fov: 95, volMaster: 0.8, volSfx: 0.9, volMusic: 0.5,
  crosshair: '#ffffff', crossSize: 1, enemyColor: '#ff4d3d', uiScale: 1, mmSize: 1, mmRotate: false,
  reduceMotion: false, soundCues: true, subtitles: true, crouchToggle: false, walkToggle: false,
  quality: 'medium', difficulty: 'normal', padSens: 1, binds: { ...DEFAULT_BINDS },
};
export function loadSettings() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem('sektor-null-settings') || '{}'); } catch (e) { s = {}; }
  const out = { ...DEFAULTS, ...s, binds: { ...DEFAULT_BINDS, ...(s.binds || {}) } };
  return out;
}
export function saveSettings(s) { try { localStorage.setItem('sektor-null-settings', JSON.stringify(s)); } catch (e) { /* ohne Speicher weiter */ } }
export function loadRP() { try { return +localStorage.getItem('sektor-null-rp') || 0; } catch (e) { return 0; } }
export function saveRP(v) { try { localStorage.setItem('sektor-null-rp', String(v)); } catch (e) { /* ignorieren */ } }
export function keyName(code) {
  if (!code) return '–';
  const map = { Space: 'Leertaste', ShiftLeft: 'Umschalt', ShiftRight: 'Umschalt R', ControlLeft: 'Strg', AltLeft: 'Alt', Tab: 'Tab', Mouse3: 'Maus 4', Mouse4: 'Maus 5', Mouse1: 'Mausrad-Klick', CapsLock: 'Feststell' };
  if (map[code]) return map[code];
  return code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, 'Pfeil ');
}
