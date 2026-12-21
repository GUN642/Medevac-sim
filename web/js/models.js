// Prozedurale Low-Poly-Modelle (UH-1D, Figuren, Fahrzeuge, Gebäude, Wracks)
import * as THREE from './lib/three.module.min.js';
import { loft, grainTexture } from './loft.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

// Erzeugt ein transformiertes, eingefärbtes (nicht indiziertes) Geometrieteil
export function P(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  _e.set(rot[0], rot[1], rot[2], 'YXZ');
  _q.setFromEuler(_e);
  _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(scl[0], scl[1], scl[2]));
  g.applyMatrix4(_m);
  _c.set(color);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo !== g && geo.dispose && !geo.__keep && geo.dispose();
  return g;
}

// Verschmilzt Teile (position, normal, color) zu einer Geometrie
export function merge(parts) {
  let n = 0;
  for (const g of parts) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3);
    else col.fill(1, o * 3, (o + c) * 3);
    o += c;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

// Verschiebt/rotiert eine Liste von Teilen (für Platzierung von Bauten in der Welt)
export function placeParts(parts, x, y, z, rotY = 0) {
  _e.set(0, rotY, 0);
  _q.setFromEuler(_e);
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  for (const g of parts) g.applyMatrix4(_m);
  return parts;
}

export const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true });
export const vcMatDouble = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
// Bauten mit feiner Putz-/Sandstruktur (UV aus Weltkoordinaten, siehe worldUV)
export const vcGrainMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: grainTexture() });

// UV-Koordinaten aus der Position je nach Flächenausrichtung (für Mauern, Wälle, Dächer)
export function worldUV(geo, scale = 0.35) {
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }
    else if (ax >= az) { u = p.getZ(i); v = p.getY(i); }
    else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const sph = (r, ws = 10, hs = 8, ts = 0, tl = Math.PI) => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, ts, tl);
const cone = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const tor = (r, t, s = 12) => new THREE.TorusGeometry(r, t, 6, s);
const HALFPI = Math.PI / 2;

// ---------------------------------------------------------------- Farben
export const COL = {
  od: 0x4b5330, odDark: 0x3a4126, odLight: 0x5d6640,
  black: 0x1b1c1c, gun: 0x232425, metal: 0x6b6e70, rotor: 0x2a2b2b,
  tan: 0xb39a6c, sand: 0xa38a5c, canvas: 0x5b5f3c, white: 0xe8e6de, red: 0xb8221c,
  wood: 0x6e5134, thatch: 0xa88f55, bamboo: 0x8c7a4a,
};


// ---------------------------------------------------------------- Detail-Bausteine (Fahrzeuge, Gebäude)
const _dq = new THREE.Quaternion(), _dm = new THREE.Matrix4(), _dv = new THREE.Vector3(), _du = new THREE.Vector3(0, 1, 0), _ds = new THREE.Vector3(1, 1, 1);
export const D = {
  // Rad: Reifen mit Profilstollen, Felge, Nabe, Radmuttern (Achse entlang x, Außenseite = Vorzeichen von x)
  wheel(p, x, y, z, r, w, rim = 0x55574f, lite = false) {
    const s = Math.sign(x) || 1;
    p.push(P(cyl(r, r, w, 18), 0x151515, [x, y, z], [0, 0, HALFPI]));
    p.push(P(cyl(r * 0.88, r * 0.88, w + 0.03, 18), 0x1c1c1b, [x, y, z], [0, 0, HALFPI]));
    p.push(P(cyl(r * 0.6, r * 0.6, 0.05, 14), rim, [x + s * (w / 2 + 0.01), y, z], [0, 0, HALFPI]));
    p.push(P(cyl(r * 0.2, r * 0.25, 0.1, 8), 0x2c2c2a, [x + s * (w / 2 + 0.04), y, z], [0, 0, HALFPI]));
    if (lite) return;
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; p.push(P(box(0.05, 0.04, 0.04), 0x2c2c2a, [x + s * (w / 2 + 0.04), y + Math.cos(a) * r * 0.38, z + Math.sin(a) * r * 0.38])); }
    const n = 16;
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; p.push(P(box(w * 0.92, 0.05, r * 0.2), 0x0f0f0f, [x, y + Math.cos(a) * r, z + Math.sin(a) * r], [a, 0, 0])); }
  },
  // Scheinwerfer nach vorn (-z) bzw. hinten (+z, dir = 1)
  light(p, x, y, z, r = 0.11, dir = -1, lens = 0xe9e4c8) {
    p.push(P(cyl(r * 1.25, r * 1.25, 0.08, 12), 0x232323, [x, y, z], [HALFPI, 0, 0]));
    p.push(P(cyl(r, r, 0.04, 12), lens, [x, y, z + dir * 0.04], [HALFPI, 0, 0]));
  },
  tail(p, x, y, z, dir = 1) { p.push(P(box(0.18, 0.12, 0.05), 0x8a1a12, [x, y, z + dir * 0.02])); p.push(P(box(0.08, 0.12, 0.05), 0xc07a20, [x - Math.sign(x) * 0.15, y, z + dir * 0.02])); },
  mirror(p, x, y, z) {
    const s = Math.sign(x) || 1;
    p.push(P(box(0.32, 0.03, 0.03), 0x222222, [x + s * 0.14, y, z]));
    p.push(P(box(0.04, 0.26, 0.17), 0x1e1e1e, [x + s * 0.3, y, z]));
    p.push(P(box(0.01, 0.22, 0.13), 0x6f7f88, [x + s * 0.3, y, z - 0.09]));
  },
  // Fenster mit Rahmen; face 'x' (Seitenwand bei x) oder 'z' (Stirnseite bei z)
  win(p, face, x, y, z, w, h, frame = 0x2a2a28, glass = 0x27323a, depth = 0.04) {
    if (face === 'x') {
      const s = Math.sign(x) || 1;
      p.push(P(box(depth, h + 0.12, w + 0.12), frame, [x, y, z]));
      p.push(P(box(depth, h, w), glass, [x + s * 0.012, y, z]));
    } else {
      const s = Math.sign(z) || 1;
      p.push(P(box(w + 0.12, h + 0.12, depth), frame, [x, y, z]));
      p.push(P(box(w, h, depth), glass, [x, y, z + s * 0.012]));
    }
  },
  antenna(p, x, y, z, len = 2.2) {
    p.push(P(cyl(0.05, 0.06, 0.12, 6), 0x222222, [x, y + 0.06, z]));
    p.push(P(cyl(0.008, 0.014, len, 4), 0x1a1a1a, [x, y + 0.12 + len / 2, z + len * 0.05], [0.1, 0, 0]));
  },
  grille(p, x, y, z, w, h, col = 0x1c1c1b, n = 7) {
    p.push(P(box(w, h, 0.05), col, [x, y, z]));
    for (let k = 0; k < n; k++) p.push(P(box(0.035, h * 0.9, 0.07), 0x3a3a38, [x - w / 2 + (k + 0.5) * (w / n), y, z - 0.01]));
  },
  // Seil/Stange zwischen zwei Punkten
  rod(p, a, b, r, col, seg = 4) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz);
    const g = new THREE.CylinderGeometry(r, r, L, seg);
    _dq.setFromUnitVectors(_du, _dv.set(dx / L, dy / L, dz / L));
    _dm.compose(_dv.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _dq, _ds);
    g.applyMatrix4(_dm);
    p.push(P(g, col));
  },
  // Sandsackreihen (versetzt), entlang x, Länge len, Höhe h, Tiefe d
  bags(p, len, h, d, x = 0, y = 0, z = 0, col = 0xa38a5c) {
    const rows = Math.max(2, Math.round(h / 0.28)), rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 ? 0.3 : 0, n = Math.max(1, Math.floor((len - off) / 0.6));
      for (let i = 0; i < n; i++) {
        const t = ((i * 7 + r * 3) % 5) / 5;
        p.push(P(box(0.56, rh * 0.92, d), [col, 0x9a8255, 0xab9466, 0x958052, 0xa48d60][Math.floor(t * 5)], [x - len / 2 + off + (i + 0.5) * 0.6, y + rh * (r + 0.5), z], [0, 0, (t - 0.5) * 0.06], [1, 1, 0.94 + t * 0.1]));
      }
    }
  },
  // Plinthe: dunkler Spritzwasser-/Schmutzsockel um einen Quader
  plinth(p, w, d, h = 0.45, col = 0x6a5a44) { p.push(P(box(w + 0.04, h, d + 0.04), col, [0, h / 2, 0])); },
};

// ---------------------------------------------------------------- Figuren
const FIG_TYPES = {
  us:      { uni: 0x4f5c37, skin: 0xd2a07a, hat: 'm1', hatCol: 0x58623b, pack: 0x3f4a2b, gun: 0x1d1d1d },
  us2:     { uni: 0x4f5c37, skin: 0x6b4630, hat: 'm1', hatCol: 0x58623b, pack: 0x3f4a2b, gun: 0x1d1d1d },
  wounded: { uni: 0x4f5c37, skin: 0xd2a07a, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true },
  pilot:   { uni: 0x66705e, skin: 0xd8a882, hat: 'flight', hatCol: 0xcfd0c8, pack: 0x55604a, gun: null },
  player:  { uni: 0x4f5c37, skin: 0xd2a07a, hat: 'm1', hatCol: 0x58623b, pack: 0x3f4a2b, gun: null, armsAim: true },
  crew:    { uni: 0x535d3d, skin: 0xd2a07a, hat: 'flight', hatCol: 0x3d4630, pack: null, gun: null },
  vc:      { uni: 0x1c1c22, skin: 0xc9956a, hat: 'conical', hatCol: 0xc9b27a, pack: null, gun: 0x3b2a1b },
  nva:     { uni: 0x6f6b45, skin: 0xc9956a, hat: 'pith', hatCol: 0x7d7749, pack: 0x5a5638, gun: 0x3b2a1b },
  // Afghanistan
  isaf:     { uni: 0x857d5e, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x7a7055, pack: 0x6b6247, gun: 0x1d1d1d, vest: 0x6f6649, rifle: 'm4' },
  isaf2:    { uni: 0x857d5e, skin: 0x6b4630, hat: 'helmet', hatCol: 0x7a7055, pack: 0x6b6247, gun: 0x1d1d1d, vest: 0x6f6649, rifle: 'm4' },
  bw:       { uni: 0x9a8c66, skin: 0xd8a882, hat: 'helmet', hatCol: 0x8a7d5a, pack: 0x6e6446, gun: 0x222222, vest: 0x7d7252, rifle: 'm4' },
  woundedA: { uni: 0x857d5e, skin: 0xd2a07a, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true },
  crewA:    { uni: 0x6b6d55, skin: 0xd2a07a, hat: 'flight', hatCol: 0x4a4c3c, pack: null, gun: null },
  pilotA:   { uni: 0x6b6d55, skin: 0xd8a882, hat: 'flight', hatCol: 0x3f4133, pack: 0x55604a, gun: null },
  playerA:  { uni: 0x857d5e, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x7a7055, pack: 0x6b6247, gun: null, vest: 0x6f6649, armsAim: true },
  sof:      { uni: 0x7b7458, skin: 0xc99a70, hat: 'cap', hatCol: 0x5b5745, pack: 0x5a5440, gun: 0x1d1d1d, vest: 0x5e5a46, rifle: 'm4', beard: 0x3a2a1e },
  lrrp:     { uni: 0x3d4a2a, skin: 0xd2a07a, hat: 'boonie', hatCol: 0x3d4a2a, pack: 0x3f4a2b, gun: 0x1d1d1d },
  vipA:     { uni: 0xdcd6c6, skin: 0xb98560, hat: 'karakul', hatCol: 0x3a3028, pack: null, gun: null, robe: true, vest: 0x4a4a52, beard: 0x2a2a2a },
  vipV:     { uni: 0x5a6340, skin: 0xd2a07a, hat: 'cap', hatCol: 0x4a5236, pack: null, gun: null },
  tal:      { uni: 0x8d887c, skin: 0xb98560, hat: 'turban', hatCol: 0x1f1f1f, pack: null, gun: 0x3b2a1b, robe: true, beard: 0x1b1612 },
  // Mali: Blauhelme, Dschihadisten
  un:       { uni: 0x8d7f5c, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x3c7fd0, pack: 0x6b6247, gun: 0x1d1d1d, vest: 0x6f6649, rifle: 'm4' },
  un2:      { uni: 0x8d7f5c, skin: 0x5a3a26, hat: 'helmet', hatCol: 0x3c7fd0, pack: 0x6b6247, gun: 0x1d1d1d, vest: 0x6f6649, rifle: 'm4' },
  jih:      { uni: 0xc4b18c, skin: 0x6a4630, hat: 'turban', hatCol: 0x1c1c1c, pack: null, gun: 0x3b2a1b, robe: true },
  jih2:     { uni: 0x6a6448, skin: 0x5a3a26, hat: 'turban', hatCol: 0xc8b48a, pack: 0x3d3a30, gun: 0x3b2a1b, robe: true, vest: 0x5a5440 },
  // Norwegen: Winterbekleidung
  bwW:      { uni: 0xe2e5e6, skin: 0xd8a882, hat: 'helmet', hatCol: 0xdde0e1, pack: 0xcfd3d2, gun: 0x222222, vest: 0xc9cdcc, rifle: 'm4' },
  noW:      { uni: 0xdfe2e0, skin: 0xe0b08a, hat: 'helmet', hatCol: 0x4a5a3a, pack: 0xd2d6d4, gun: 0x222222, vest: 0xc4c9c6, rifle: 'm4' },
  sofW:     { uni: 0xd8dcdc, skin: 0xd2a07a, hat: 'cap', hatCol: 0xc8cccc, pack: 0xcfd3d2, gun: 0x1d1d1d, vest: 0xb8bdbc, rifle: 'm4', beard: 0x5a4030 },
  woundedW: { uni: 0xe2e5e6, skin: 0xd8a882, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true },
  // Hochwasser: Zivilisten, Helfer, Besatzung
  civ:      { uni: 0xb03a2e, skin: 0xe0b08a, hat: null, pack: null, gun: null },
  civ2:     { uni: 0x3a5a8a, skin: 0xd8a882, hat: null, pack: null, gun: null },
  civ3:     { uni: 0xd8c040, skin: 0xe0b08a, hat: 'cap', hatCol: 0xd8c040, pack: null, gun: null },
  woundedF: { uni: 0x5a6a7a, skin: 0xe0b08a, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true },
  thw:      { uni: 0x1f3a7a, skin: 0xd8a882, hat: 'helmet', hatCol: 0x1f3a7a, pack: null, gun: null, vest: 0xd8c43a },
  fw:       { uni: 0x1c2638, skin: 0xd2a07a, hat: 'helmet', hatCol: 0xe8e0b0, pack: null, gun: null, vest: 0xc9c27a },
  dlrg:     { uni: 0xc02a20, skin: 0xd8a882, hat: 'helmet', hatCol: 0xe8e8e8, pack: null, gun: null, vest: 0xe8d23a },
  crewF:    { uni: 0x5a5e58, skin: 0xd8a882, hat: 'flight', hatCol: 0x4a4e4a, pack: null, gun: null },
  vipF:     { uni: 0x2a2e38, skin: 0xe0b08a, hat: null, pack: null, gun: null },
  // Sardinien: Corpo Forestale (oliv, gelber Helm), Vigili del Fuoco (dunkelblau, rote Helme), Brandverletzte
  cfva:     { uni: 0x55603c, skin: 0xd2a07a, hat: 'helmet', hatCol: 0xe0c020, pack: 0x4a5236, gun: null, vest: 0xd8c43a },
  vvf:      { uni: 0x1e2636, skin: 0xc99a70, hat: 'helmet', hatCol: 0xb5241c, pack: null, gun: null, vest: 0xd0c070 },
  woundedS: { uni: 0x55603c, skin: 0xd2a07a, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true },
  // Ukraine: eigene Truppen (Pixeltarn, gelbes Erkennungsband), Gegner (weißes Band)
  ua:       { uni: 0x5c6646, skin: 0xd8a882, hat: 'helmet', hatCol: 0x556040, pack: 0x4d553a, gun: 0x1d1d1d, vest: 0x4f5739, rifle: 'm4', tape: 0xf2d33a },
  ua2:      { uni: 0x5c6646, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x556040, pack: 0x4d553a, gun: 0x3b2a1b, vest: 0x4f5739, rifle: 'ak', tape: 0xf2d33a },
  woundedU: { uni: 0x5c6646, skin: 0xd8a882, hat: 'band', hatCol: 0xeeeeee, pack: null, gun: null, blood: true, tape: 0xf2d33a },
  crewU:    { uni: 0x5a5f4c, skin: 0xd2a07a, hat: 'flight', hatCol: 0x4a4e3e, pack: null, gun: null, tape: 0xf2d33a },
  pilotU:   { uni: 0x5a5f4c, skin: 0xd8a882, hat: 'flight', hatCol: 0x3f4133, pack: 0x55604a, gun: null, tape: 0xf2d33a },
  playerU:  { uni: 0x5c6646, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x556040, pack: 0x4d553a, gun: null, vest: 0x4f5739, armsAim: true, tape: 0xf2d33a },
  sofU:     { uni: 0x6a6650, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x5a5644, pack: 0x4d4a3a, gun: 0x1d1d1d, vest: 0x4a483a, rifle: 'm4', beard: 0x4a3626, tape: 0xf2d33a },
  vipU:     { uni: 0x4a5236, skin: 0xd8a882, hat: 'cap', hatCol: 0x3e4630, pack: null, gun: null, tape: 0xf2d33a },
  ru:       { uni: 0x5f6250, skin: 0xd8a882, hat: 'helmet', hatCol: 0x4f5440, pack: 0x4a4c3c, gun: 0x3b2a1b, vest: 0x50523f, tape: 0xe6e6e6 },
  ru2:      { uni: 0x58604a, skin: 0xd2a07a, hat: 'helmet', hatCol: 0x4a5040, pack: 0x45483a, gun: 0x3b2a1b, vest: 0x4a4c3a, tape: 0xe6e6e6 },
  tal2:     { uni: 0x6e5f4a, skin: 0xb07a55, hat: 'turban', hatCol: 0xd8d2c0, pack: 0x3d3a30, gun: 0x3b2a1b, robe: true, beard: 0x1b1612 },
};

const figGeoCache = {};
const _fq = new THREE.Quaternion(), _fm = new THREE.Matrix4(), _fa = new THREE.Vector3(), _fb = new THREE.Vector3(), _fy = new THREE.Vector3(0, 1, 0);

// Gliedmaße als Zylinder zwischen zwei Punkten (mit Gelenkkugel am Ende)
function limb(parts, a, b, r0, r1, color, seg = 7) {
  _fa.set(...a); _fb.set(...b);
  const d = _fb.clone().sub(_fa), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, seg, 1);
  _fq.setFromUnitVectors(_fy, d.normalize());
  _fm.compose(_fa.clone().add(_fb).multiplyScalar(0.5), _fq, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_fm);
  parts.push(P(g, color));
  parts.push(P(sph(r1 * 1.02, seg, 5), color, b));
}

// Vorgefärbte Geometrie (z. B. Waffe) verschoben/gedreht übernehmen
function Pc(geo, pos, rot) {
  const g = geo.clone();
  _fq.setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ'));
  _fm.compose(new THREE.Vector3(...pos), _fq, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_fm);
  return g;
}

// Rumpf als runde Form (Hüfte -> Schultern), Höhe entlang y
function torsoGeo(keys, seg) {
  const g = loft(keys, { radial: seg, steps: 2, dz: 0.2, capStart: true, capEnd: true });
  g.rotateX(-HALFPI);
  return g;
}

function figureGeos(type) {
  if (figGeoCache[type]) return figGeoCache[type];
  const t = FIG_TYPES[type];
  const parts = [];
  const seg = 10;
  // Oberkörper mit Gürtel
  parts.push(P(torsoGeo([
    { z: 0.84, w: 0.34, top: 0.1, bot: -0.11 }, { z: 1.0, w: 0.35, top: 0.11, bot: -0.12 },
    { z: 1.25, w: 0.4, top: 0.13, bot: -0.12 }, { z: 1.4, w: 0.44, top: 0.12, bot: -0.11 },
    { z: 1.47, w: 0.3, top: 0.08, bot: -0.08 },
  ], seg), t.uni));
  parts.push(P(cyl(0.18, 0.18, 0.06, 12), 0x2a2a20, [0, 0.92, 0], [0, 0, 0], [1, 1, 0.68]));
  // Hals, Kopf, Nase, Ohren
  parts.push(P(cyl(0.05, 0.055, 0.1, 8), t.skin, [0, 1.5, 0]));
  parts.push(P(sph(0.105, 12, 10), t.skin, [0, 1.6, -0.005], [0, 0, 0], [0.92, 1.08, 1]));
  parts.push(P(box(0.025, 0.04, 0.03), t.skin, [0, 1.585, -0.105]));
  for (const sx of [-1, 1]) parts.push(P(sph(0.025, 6, 4), t.skin, [sx * 0.097, 1.6, 0.0]));
  // Kopfbedeckung
  if (t.hat === 'm1') { parts.push(P(sph(0.15, 12, 6, 0, HALFPI), t.hatCol, [0, 1.62, 0], [0, 0, 0], [1, 0.9, 1.08])); parts.push(P(cyl(0.165, 0.165, 0.015, 14), t.hatCol, [0, 1.625, 0], [0, 0, 0], [1, 1, 1.1])); }
  if (t.hat === 'helmet') {
    parts.push(P(sph(0.135, 12, 6, 0, HALFPI * 1.1), t.hatCol, [0, 1.62, 0.005], [0, 0, 0], [1.02, 0.95, 1.1]));
    parts.push(P(box(0.05, 0.04, 0.04), 0x222222, [0, 1.72, -0.13]));                     // NVG-Halter
    parts.push(P(box(0.08, 0.05, 0.03), 0x3a3a30, [0, 1.68, 0.13]));                      // Batteriepack
  }
  if (t.hat === 'cap') { parts.push(P(sph(0.115, 12, 6, 0, HALFPI), t.hatCol, [0, 1.63, 0.0])); parts.push(P(box(0.16, 0.015, 0.1), t.hatCol, [0, 1.635, -0.13])); }
  if (t.hat === 'boonie') { parts.push(P(sph(0.115, 12, 6, 0, HALFPI), t.hatCol, [0, 1.64, 0])); parts.push(P(cyl(0.2, 0.21, 0.015, 14), t.hatCol, [0, 1.645, 0], [0.05, 0, 0])); }
  if (t.hat === 'karakul') parts.push(P(cyl(0.1, 0.11, 0.1, 12), t.hatCol, [0, 1.71, 0]));
  if (t.hat === 'band') parts.push(P(cyl(0.112, 0.112, 0.06, 12), t.hatCol, [0, 1.64, 0]));
  if (t.hat === 'flight') { parts.push(P(sph(0.135, 12, 7, 0, Math.PI * 0.62), t.hatCol, [0, 1.61, 0], [0, 0, 0], [1, 1, 1.08])); parts.push(P(box(0.18, 0.05, 0.03), 0x1a1d1f, [0, 1.66, -0.13])); }
  if (t.hat === 'conical') parts.push(P(cone(0.32, 0.2, 14), t.hatCol, [0, 1.77, 0]));
  if (t.hat === 'pith') {
    parts.push(P(sph(0.14, 12, 6, 0, HALFPI), t.hatCol, [0, 1.63, 0], [0, 0, 0], [1.1, 0.85, 1.2]));
    parts.push(P(cyl(0.23, 0.23, 0.02, 14), t.hatCol, [0, 1.64, 0]));
  }
  if (t.hat === 'turban') {
    parts.push(P(tor(0.095, 0.045, 12), t.hatCol, [0, 1.68, 0], [HALFPI + 0.15, 0, 0]));
    parts.push(P(sph(0.1, 10, 6, 0, HALFPI), t.hatCol, [0, 1.69, 0.01]));
    parts.push(P(box(0.3, 0.2, 0.04), t.hatCol, [0, 1.42, 0.13], [0.15, 0, 0]));
  }
  if (t.beard) parts.push(P(sph(0.075, 8, 6), t.beard, [0, 1.52, -0.06], [0, 0, 0], [1.1, 1.2, 0.8]));
  // Ausrüstung: Plattenträger mit Magazintaschen, Koppel, Rucksack
  if (t.vest) {
    parts.push(P(torsoGeo([
      { z: 1.02, w: 0.42, top: 0.15, bot: -0.15 }, { z: 1.2, w: 0.45, top: 0.16, bot: -0.15 }, { z: 1.4, w: 0.46, top: 0.14, bot: -0.13 },
    ], seg), t.vest));
    for (let i = 0; i < 3; i++) parts.push(P(box(0.08, 0.12, 0.05), t.vest, [-0.1 + i * 0.1, 1.1, -0.165]));
    parts.push(P(box(0.07, 0.09, 0.04), 0x222222, [0.14, 1.3, -0.15]));                    // Funkgerät
  } else if (t.gun) {
    for (const sx of [-1, 1]) parts.push(P(box(0.08, 0.1, 0.06), 0x3a3a2a, [sx * 0.1, 0.96, -0.12]));
  }
  if (t.robe) parts.push(P(torsoGeo([{ z: 0.55, w: 0.42, top: 0.16, bot: -0.16 }, { z: 0.75, w: 0.4, top: 0.14, bot: -0.14 }, { z: 0.92, w: 0.36, top: 0.12, bot: -0.12 }], seg), t.uni));
  if (t.pack) { parts.push(P(box(0.32, 0.4, 0.16), t.pack, [0, 1.2, 0.2])); parts.push(P(cyl(0.06, 0.06, 0.3, 8), t.pack, [0, 1.43, 0.2], [0, 0, HALFPI])); }
  // Erkennungsband (Klebeband) am linken Oberarm
  if (t.tape) parts.push(P(cyl(0.065, 0.065, 0.07, 10), t.tape, [-0.21, 1.3, 0]));
  if (t.blood) { parts.push(P(box(0.25, 0.16, 0.26), 0x7a1612, [0.04, 1.1, -0.01])); parts.push(P(box(0.3, 0.06, 0.27), 0xe8e6de, [0.02, 1.2, 0])); }
  // Arme: mit Waffe im Anschlag, ohne Waffe entspannt nach vorn
  const sh = 0.205, sy = 1.4;
  if (t.gun || t.armsAim) {
    // Spielerfigur: Waffe sitzt separat (schwenkbar) etwas höher und weiter vorn
    const oy = t.armsAim ? 0.13 : 0, oz = t.armsAim ? -0.1 : 0;
    limb(parts, [sh, sy, 0], [0.2, 1.16 + oy * 0.5, -0.1 + oz * 0.5], 0.055, 0.048, t.uni);
    limb(parts, [0.2, 1.16 + oy * 0.5, -0.1 + oz * 0.5], [0.11, 1.12 + oy, -0.2 + oz], 0.046, 0.04, t.uni);
    limb(parts, [-sh, sy, 0], [-0.2, 1.2 + oy * 0.5, -0.22 + oz * 0.5], 0.055, 0.048, t.uni);
    limb(parts, [-0.2, 1.2 + oy * 0.5, -0.22 + oz * 0.5], [-0.02, 1.15 + oy, -0.46 + oz], 0.046, 0.04, t.uni);
    parts.push(P(sph(0.04, 6, 5), t.skin, [0.11, 1.11 + oy, -0.22 + oz]), P(sph(0.04, 6, 5), t.skin, [-0.01, 1.14 + oy, -0.48 + oz]));
    const id = t.rifle || (t.gun === 0x3b2a1b ? 'ak' : 'm16');
    if (t.gun) parts.push(Pc(weaponGeo(id), [0.08, 1.13, -0.2], [0.12, 0.08, 0]));
  } else {
    for (const sx of [-1, 1]) {
      limb(parts, [sx * sh, sy, 0], [sx * 0.24, 1.15, -0.08], 0.055, 0.048, t.uni);
      limb(parts, [sx * 0.24, 1.15, -0.08], [sx * 0.2, 1.02, -0.3], 0.046, 0.04, t.uni);
      parts.push(P(sph(0.042, 6, 5), t.skin, [sx * 0.2, 1.0, -0.33]));
    }
  }
  const body = merge(parts);
  // Bein: Oberschenkel, Knie, Unterschenkel, Stiefel (Drehpunkt an der Hüfte)
  const lp = [];
  limb(lp, [0, 0.02, 0], [0, -0.42, -0.02], 0.085, 0.07, t.uni);
  limb(lp, [0, -0.42, -0.02], [0, -0.78, 0.01], 0.068, 0.055, t.uni);
  if (t.vest || t.hat === 'helmet') lp.push(P(box(0.11, 0.1, 0.05), 0x2a2a24, [0, -0.42, -0.08]));       // Knieschoner
  lp.push(P(box(0.13, 0.11, 0.26), t.robe ? 0x3a2c1e : 0x2a2420, [0, -0.81, -0.04]));
  const leg = merge(lp);
  figGeoCache[type] = { body, leg };
  return figGeoCache[type];
}

export class Figure {
  constructor(type) {
    const g = figureGeos(type);
    this.type = type;
    this.group = new THREE.Group();
    this.body = new THREE.Mesh(g.body, vcMat);
    this.legL = new THREE.Mesh(g.leg, vcMat);
    this.legR = new THREE.Mesh(g.leg, vcMat);
    this.legL.position.set(-0.11, 0.86, 0);
    this.legR.position.set(0.11, 0.86, 0);
    this.body.castShadow = this.legL.castShadow = this.legR.castShadow = true;
    this.group.add(this.body, this.legL, this.legR);
    this.phase = Math.random() * 6;
  }
  walk(dt, speed) {
    this.phase += dt * speed * 3.2;
    const s = Math.sin(this.phase) * Math.min(0.7, speed * 0.25);
    this.legL.rotation.x = s;
    this.legR.rotation.x = -s;
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.05 * Math.min(1, speed);
  }
  stand() { this.legL.rotation.x = this.legR.rotation.x = 0; this.body.position.y = 0; this.body.rotation.x = 0; }
  kneel() { this.legL.rotation.x = 1.4; this.legR.rotation.x = 0; this.body.position.y = -0.4; }
  sit(legAngle, hipY) {
    this.legL.rotation.x = legAngle; this.legR.rotation.x = legAngle * 0.92;
    this.group.position.y = hipY - 0.86;
  }
}

export function buildLitter() {
  return merge([
    P(box(0.58, 0.05, 1.9), 0x4e5235, [0, 0.62, 0]),
    P(box(0.04, 0.04, 2.3), COL.wood, [-0.3, 0.64, 0]),
    P(box(0.04, 0.04, 2.3), COL.wood, [0.3, 0.64, 0]),
  ]);
}

// ---------------------------------------------------------------- UH-1D
export function textTexture(text, w, h, font, color) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.font = font;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function m60Geo() {
  return merge([
    P(box(0.1, 0.13, 0.46), COL.gun, [0, 0, 0]),
    P(cyl(0.022, 0.022, 0.62, 6), COL.gun, [0, 0.01, -0.52], [HALFPI, 0, 0]),
    P(cyl(0.035, 0.035, 0.1, 6), COL.gun, [0, 0.01, -0.84], [HALFPI, 0, 0]),
    P(box(0.07, 0.11, 0.3), 0x3a2c1e, [0, -0.02, 0.36]),
    P(box(0.05, 0.12, 0.05), COL.gun, [0, -0.1, 0.12]),
    P(box(0.08, 0.08, 0.04), COL.gun, [0, 0.1, -0.05]),
    P(box(0.16, 0.16, 0.22), 0x45502c, [-0.14, -0.06, 0.02]),
  ]);
}

// ---------------------------------------------------------------- FOB-Objekte (Teilelisten)
export function tentParts(w, l, h, color = COL.canvas) {
  const wallH = h * 0.55, roofY = wallH + w * 0.17;
  const dark = new THREE.Color(color).multiplyScalar(0.72).getHex();
  const p = [
    P(box(w, wallH, l), color, [0, wallH / 2, 0]),
    P(cyl(w * 0.62, w * 0.62, l, 3), color, [0, roofY, 0], [-HALFPI, 0, 0], [1, 1, 0.55]),
  ];
  // Dachnähte/Spriegel, Türplane, Fensterklappen, Spannseile mit Heringen
  const n = Math.max(2, Math.round(l / 2.2));
  for (let i = 0; i <= n; i++) {
    const z = -l / 2 + (i * l) / n;
    p.push(P(cyl(w * 0.625, w * 0.625, 0.08, 3), dark, [0, roofY, z], [-HALFPI, 0, 0], [1, 1, 0.55]));
    if (i > 0 && i < n) for (const sx of [-1, 1]) {
      D.rod(p, [sx * (w / 2), wallH, z], [sx * (w / 2 + 1.6), 0.02, z], 0.012, 0x8a8470);
      p.push(P(box(0.05, 0.25, 0.05), 0x5a4a32, [sx * (w / 2 + 1.6), 0.1, z]));
    }
    if (i < n) for (const sx of [-1, 1]) p.push(P(box(0.03, 0.55, 0.9), dark, [sx * (w / 2 + 0.01), wallH * 0.62, z + l / n / 2]));
  }
  for (const sz of [-1, 1]) {
    p.push(P(box(1.5, Math.min(2.0, wallH + 0.6), 0.05), dark, [0, Math.min(2.0, wallH + 0.6) / 2, sz * (l / 2 + 0.02)]));
    p.push(P(box(0.08, 0.08, 0.08), 0x2a2a28, [0.5, 1.0, sz * (l / 2 + 0.05)]));
  }
  p.push(P(box(w + 0.1, 0.12, l + 0.1), dark, [0, 0.06, 0]));
  return p;
}

// Ablage mit Panzerfäusten (Kiste, darauf mehrere Rohre)
export function launcherRackParts(afg) {
  const tube = afg ? 0x6f6a4e : 0x4b5330;
  const p = [P(box(1.5, 0.5, 0.7), afg ? 0x6b5a3e : 0x4f4a2c, [0, 0.25, 0])];
  for (let k = 0; k < 4; k++) p.push(P(cyl(0.05, 0.05, 1.05, 10), tube, [0, 0.56 + (k % 2) * 0.09, -0.22 + k * 0.15], [0, 0, HALFPI]));
  p.push(P(box(0.4, 0.25, 0.03), 0xd8d0b0, [0, 0.3, -0.36]));
  return p;
}

export function hospitalParts() {
  const p = tentParts(9, 16, 4, 0x6a6e48);
  p.push(P(box(3.2, 0.05, 1.0), COL.white, [0, 4.25, 0], [0, 0, 0]));
  p.push(P(box(3.6, 3.6, 0.05), COL.white, [0, 2.0, -8.03]));
  p.push(P(box(2.6, 0.7, 0.06), COL.red, [0, 2.0, -8.06]));
  p.push(P(box(0.7, 2.6, 0.06), COL.red, [0, 2.0, -8.06]));
  return p;
}

export function fuelTruckParts() {
  const c = 0x4a5232;
  const p = [
    P(box(2.2, 0.35, 7.5), 0x2a2a24, [0, 0.95, 0]),
    P(box(2.3, 1.6, 1.7), c, [0, 1.95, -2.75]),
    P(box(2.0, 0.9, 1.3), c, [0, 1.5, -4.0]),
    P(cyl(1.05, 1.05, 4.6, 16), 0x535b3a, [0, 2.25, 0.8], [HALFPI, 0, 0]),
    P(box(0.8, 0.3, 0.8), c, [0, 3.35, 0.2]),
    P(cyl(0.12, 0.12, 2.0, 8), 0x111111, [1.3, 1.2, 2.6], [0, 0, HALFPI]),
    P(box(2.4, 0.22, 0.2), 0x2a2a28, [0, 0.95, -4.75]),
  ];
  for (const z of [-0.8, 0.8, 2.4]) p.push(P(cyl(1.08, 1.08, 0.12, 16), 0x3a4128, [0, 2.25, z], [HALFPI, 0, 0]));
  for (let k = 0; k < 5; k++) p.push(P(box(0.05, 0.05, 0.05), 0x2a2a28, [0.9 - k * 0.04, 1.2 + k * 0.45, 3.2]));
  D.rod(p, [0.95, 1.1, 3.15], [0.75, 3.2, 3.15], 0.025, 0x2a2a28); D.rod(p, [0.55, 1.1, 3.15], [0.35, 3.2, 3.15], 0.025, 0x2a2a28);
  D.win(p, 'z', 0, 2.25, -3.62, 2.0, 0.6);
  for (const sx of [-1, 1]) { D.win(p, 'x', sx * 1.16, 2.25, -2.6, 0.9, 0.55); D.mirror(p, sx * 1.15, 2.35, -3.4); D.light(p, sx * 0.75, 1.4, -4.66); D.tail(p, sx * 0.95, 1.0, 3.76); }
  D.grille(p, 0, 1.45, -4.67, 1.0, 0.55);
  for (const z of [-3.9, 1.4, 2.7]) for (const sx of [-1, 1]) D.wheel(p, sx * 1.05, 0.55, z, 0.55, 0.4);
  D.antenna(p, -0.9, 2.75, -2.4, 1.8);
  return p;
}

export function bladderParts() {
  return [P(sph(1, 12, 6), 0x161714, [0, 0.45, 0], [0, 0, 0], [3, 0.55, 5])];
}

export function towerParts() {
  const p = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(P(box(0.25, 8, 0.25), COL.wood, [sx * 1.6, 4, sz * 1.6]));
  // Kreuzverstrebungen
  for (const [a, b] of [[[-1.6, 0.5, -1.6], [1.6, 6.5, -1.6]], [[1.6, 0.5, -1.6], [-1.6, 6.5, -1.6]], [[-1.6, 0.5, 1.6], [1.6, 6.5, 1.6]], [[1.6, 0.5, 1.6], [-1.6, 6.5, 1.6]],
    [[-1.6, 0.5, -1.6], [-1.6, 6.5, 1.6]], [[1.6, 0.5, 1.6], [1.6, 6.5, -1.6]]]) D.rod(p, a, b, 0.07, 0x5a4128);
  p.push(P(box(4, 0.25, 4), COL.wood, [0, 7.0, 0]));
  for (const [x, z, len, rot] of [[0, 1.75, 4, 0], [0, -1.75, 4, 0], [1.75, 0, 3.0, HALFPI], [-1.75, 0, 3.0, HALFPI]]) {
    const q = []; D.bags(q, len, 1.1, 0.45, 0, 0, 0); for (const g of q) { g.rotateY(rot); g.translate(x, 7.12, z); } p.push(...q);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(P(box(0.12, 1.8, 0.12), COL.wood, [sx * 1.9, 9.0, sz * 1.9]));
  p.push(P(cyl(0.1, 3.4, 1.0, 4), 0x3d3f2c, [0, 10.2, 0], [0, Math.PI / 4, 0]));
  // Leiter
  D.rod(p, [-0.35, 0, 2.6], [-0.35, 7.1, 1.85], 0.04, 0x5a4128); D.rod(p, [0.35, 0, 2.6], [0.35, 7.1, 1.85], 0.04, 0x5a4128);
  for (let k = 1; k < 18; k++) { const t = k / 18; p.push(P(box(0.7, 0.05, 0.05), 0x5a4128, [0, 7.1 * t, 2.6 - 0.75 * t])); }
  return p;
}

export function sandbagWall(len, h = 1.2) {
  const p = [P(box(len, h * 0.96, 0.9), 0x8c7550, [0, h * 0.48, 0])];
  if (len <= 6) { D.bags(p, len, h, 0.5, 0, 0, -0.22); D.bags(p, len, h, 0.5, 0, 0, 0.22); }
  else for (let r = 1; r < Math.round(h / 0.28); r++) for (const sz of [-0.46, 0.46]) p.push(P(box(len, 0.03, 0.03), 0x6e5c3e, [0, r * 0.28, sz]));
  return p;
}

export function bunkerParts() {
  const p = [
    P(box(6, 1.8, 5), 0x8c7550, [0, 0.9, 0]),
    P(box(3, 0.4, 0.1), 0x111111, [0, 1.3, -2.52]),
  ];
  D.bags(p, 6, 1.8, 0.45, 0, 0, -2.55); D.bags(p, 6, 1.8, 0.45, 0, 0, 2.55);
  for (let i = 0; i < 9; i++) p.push(P(cyl(0.16, 0.16, 5.8, 7), [0x5a4128, 0x4e3a24, 0x624a30][i % 3], [-2.9 + i * 0.72, 1.98, 0], [HALFPI, 0, 0]));
  p.push(P(box(6.4, 0.3, 5.6), 0x7a6a48, [0, 2.3, 0]));
  return p;
}

export function padParts(kind) {
  const p = [P(box(22, 0.12, 22), 0x4c4f44, [0, 0.06, 0])];
  if (kind === 'med') {
    p.push(P(box(10, 0.02, 10), COL.white, [0, 0.13, 0]));
    p.push(P(box(8, 0.03, 2.4), COL.red, [0, 0.145, 0]));
    p.push(P(box(2.4, 0.03, 8), COL.red, [0, 0.145, 0]));
  } else {
    p.push(P(box(1.2, 0.03, 8), COL.white, [-2.4, 0.135, 0]));
    p.push(P(box(1.2, 0.03, 8), COL.white, [2.4, 0.135, 0]));
    p.push(P(box(3.6, 0.03, 1.2), COL.white, [0, 0.135, 0]));
  }
  if (kind === 'pol') {
    // gelber Rand für Tankstelle
    p.push(P(box(22, 0.03, 0.6), 0xc8a420, [0, 0.135, 10.7]));
    p.push(P(box(22, 0.03, 0.6), 0xc8a420, [0, 0.135, -10.7]));
    p.push(P(box(0.6, 0.03, 22), 0xc8a420, [10.7, 0.135, 0]));
    p.push(P(box(0.6, 0.03, 22), 0xc8a420, [-10.7, 0.135, 0]));
  }
  return p;
}

export function howitzerParts() {
  return [
    P(cyl(0.12, 0.14, 3.6, 8), 0x3c4228, [0, 1.15, -1.6], [HALFPI - 0.25, 0, 0]),
    P(box(1.2, 0.8, 1.2), 0x3c4228, [0, 0.9, 0]),
    P(box(1.8, 0.9, 0.08), 0x3c4228, [0, 1.0, -0.5]),
    P(cyl(0.45, 0.45, 0.25, 12), 0x161616, [-0.9, 0.45, 0], [0, 0, HALFPI]),
    P(cyl(0.45, 0.45, 0.25, 12), 0x161616, [0.9, 0.45, 0], [0, 0, HALFPI]),
    P(box(0.15, 0.15, 3), 0x3c4228, [-0.4, 0.3, 1.6], [0, 0.2, 0]),
    P(box(0.15, 0.15, 3), 0x3c4228, [0.4, 0.3, 1.6], [0, -0.2, 0]),
  ];
}

export function jeepParts() {
  const c = 0x4a5232, p = [
    P(box(1.6, 0.55, 3.3), c, [0, 0.85, 0]),
    P(box(1.5, 0.3, 1.2), c, [0, 1.25, -1.05]),
    P(box(1.5, 0.45, 0.05), 0x2a2d22, [0, 1.6, -0.4], [-0.15, 0, 0]),
    P(box(1.3, 0.35, 0.03), 0x6f8a98, [0, 1.6, -0.42], [-0.15, 0, 0]),
  ];
  for (const sx of [-1, 1]) { p.push(P(box(0.25, 0.08, 0.9), c, [sx * 0.72, 1.12, -1.15])); p.push(P(box(0.25, 0.08, 0.8), c, [sx * 0.72, 1.12, 1.1])); }
  D.grille(p, 0, 1.0, -1.67, 1.0, 0.35, 0x2a2d22, 9);
  for (const sx of [-1, 1]) { D.light(p, sx * 0.55, 1.08, -1.69, 0.09); D.tail(p, sx * 0.62, 0.95, 1.66); }
  p.push(P(cyl(0.34, 0.34, 0.22, 14), 0x151515, [0, 1.15, 1.75], [HALFPI, 0, 0]));
  p.push(P(box(0.5, 0.3, 0.45), 0x3a3f28, [-0.4, 1.25, 0.25]), P(box(0.5, 0.3, 0.45), 0x3a3f28, [0.4, 1.25, 0.25]));
  for (const sx of [-1, 1]) for (const sz of [-1.05, 1.05]) D.wheel(p, sx * 0.78, 0.38, sz, 0.38, 0.25);
  D.antenna(p, 0.65, 1.15, 1.4, 2.4);
  return p;
}

export function crateParts() {
  return [P(box(1.2, 0.8, 0.8), 0x4f4a2c, [0, 0.4, 0])];
}

export function hutParts(rng) {
  const w = 4 + rng() * 2.5, l = 5 + rng() * 3, stilt = rng() < 0.5 ? 0.7 : 0;
  const m = Math.max(w, l);
  const p = [P(box(w, 2.2, l), COL.bamboo, [0, 1.1 + stilt, 0])];
  if (stilt) for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) p.push(P(cyl(0.09, 0.11, stilt + 0.2, 6), 0x5e4a2c, [sx * (w / 2 - 0.2), (stilt + 0.2) / 2, sz * (l / 2 - 0.2)]));
  // Bambus-Eckpfosten und Wandriegel
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(P(cyl(0.08, 0.08, 2.3, 6), 0x6e5a32, [sx * (w / 2 + 0.03), 1.15 + stilt, sz * (l / 2 + 0.03)]));
  for (const y of [0.15, 1.1, 2.1]) for (const sx of [-1, 1]) p.push(P(box(0.07, 0.07, l + 0.1), 0x6e5a32, [sx * (w / 2 + 0.04), y + stilt, 0]));
  // Strohdach mit Überstand, First
  p.push(P(cone(m * 0.86, 2.6, 4), COL.thatch, [0, 3.45 + stilt, 0], [0, Math.PI / 4, 0], [w / m, 1, l / m]));
  p.push(P(cone(m * 0.9, 0.35, 4), 0x8f7845, [0, 2.3 + stilt, 0], [0, Math.PI / 4, 0], [w / m, 1, l / m]));
  p.push(P(box(0.14, 0.14, 0.7), 0x5e4a2c, [0, 4.72 + stilt, 0]));
  // Tür mit Rahmen, Fensteröffnung
  p.push(P(box(1.0, 1.6, 0.05), 0x2a2015, [0, 0.8 + stilt, -l / 2 - 0.03]));
  p.push(P(box(1.2, 0.08, 0.08), 0x5e4a2c, [0, 1.65 + stilt, -l / 2 - 0.05]));
  p.push(P(box(0.05, 0.6, 0.8), 0x2a2015, [w / 2 + 0.03, 1.4 + stilt, 0]));
  if (stilt) for (let k = 0; k < 3; k++) p.push(P(box(0.9, 0.05, 0.25), 0x6e5a32, [0, stilt * (k + 0.5) / 3, -l / 2 - 0.3 - (2 - k) * 0.25]));
  // Vorratskorb / Wasserkrug
  if (rng() < 0.6) p.push(P(cyl(0.3, 0.22, 0.55, 8), 0x6a4a30, [w / 2 + 0.5, 0.28, l / 2 - 0.6]));
  return p;
}

export function palmParts() {
  // für Dorfpalmen (statisch zusammengefügt)
  const p = [P(cyl(0.18, 0.28, 9, 6), 0x6a5a3e, [0, 4.5, 0], [0.08, 0, 0])];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(P(box(0.9, 0.06, 4.2), 0x3f6a2a, [Math.sin(a) * 1.8, 9.0, Math.cos(a) * 1.8], [0.35, a, 0]));
  }
  return p;
}

// ---------------------------------------------------------------- Wracks
export function wreckParts(kind) {
  const p = [];
  const burnt = 0x24221e;
  p.push(P(new THREE.CircleGeometry(14, 16), 0x2a2620, [0, 0.08, 0], [-HALFPI, 0, 0]));
  if (kind === 'f4') {
    const tan = 0x9c8a5c, grn = 0x4d5a33, dg = 0x2f3a25;
    p.push(P(cyl(0.95, 0.75, 8, 10), grn, [0, 0.8, -1], [HALFPI, 0.1, 0.2]));
    p.push(P(cone(0.75, 3.2, 10), tan, [0.3, 0.7, -6.4], [-HALFPI, 0.1, 0.3]));
    p.push(P(box(5.2, 0.18, 4.2), dg, [-3.5, 0.5, 0], [0, 0.4, 0.15]));
    p.push(P(box(4.5, 0.18, 3.6), tan, [3.3, 1.2, 0.6], [0, -0.5, -0.45]));
    p.push(P(cyl(0.8, 0.6, 4, 10), burnt, [4, 0.7, 7.5], [HALFPI, 0.8, 0]));
    p.push(P(box(0.18, 2.6, 2.2), grn, [4.2, 2.0, 8.8], [0.5, 0.8, 0.4]));
    p.push(P(box(3.4, 0.14, 1.5), tan, [3.6, 0.9, 9.0], [0, 0.8, 0.4]));
    p.push(P(box(1.8, 0.8, 0.6), burnt, [-6, 0.3, 4], [0.3, 1, 0]));
  } else if (kind === 'huey') {
    p.push(P(box(2.3, 2.0, 5.0), 0x353a24, [0, 1.0, 0], [0, 0.4, 1.1]));
    p.push(P(cyl(0.3, 0.55, 5.0, 8), 0x3b4127, [3.5, 0.5, 5], [HALFPI, 1.0, 0.2]));
    p.push(P(box(7, 0.06, 0.5), COL.rotor, [-4, 0.3, -3], [0.2, 0.7, 0.1]));
    p.push(P(box(5, 0.06, 0.5), COL.rotor, [5, 0.2, -2], [-0.1, -0.5, 0.2]));
    p.push(P(cyl(0.06, 0.06, 4.5, 6), COL.metal, [-2, 0.6, 1], [HALFPI, 0.4, 1.1]));
  } else if (kind === 'o1') {
    p.push(P(box(1.0, 1.1, 5.5), 0x8a8e88, [0, 0.6, 0], [0.1, 0.3, 0.25]));
    p.push(P(box(10.5, 0.12, 1.6), 0x9a9e98, [0.4, 1.4, -0.6], [0, 0.3, 0.3]));
    p.push(P(box(3.2, 0.1, 1.0), 0x8a8e88, [1.2, 0.5, 2.9], [0, 0.3, 0.2]));
    p.push(P(box(0.1, 1.2, 1.0), 0x8a8e88, [1.2, 1.0, 3.0], [0, 0.3, 0.2]));
  } else {
    // A-1 Skyraider
    p.push(P(cyl(0.8, 0.5, 9, 10), 0x5b6044, [0, 0.8, 0], [HALFPI, 0.6, 0.3]));
    p.push(P(cyl(0.9, 0.9, 1.2, 12), burnt, [2.5, 0.9, -3.8], [HALFPI, 0.6, 0]));
    p.push(P(box(7, 0.18, 2.6), 0x4b5236, [-2.2, 0.4, 0.8], [0, 0.6, 0.12]));
    p.push(P(box(6, 0.18, 2.6), burnt, [3.4, 1.0, -0.5], [0, 0.6, -0.4]));
    p.push(P(box(0.18, 2.2, 1.8), 0x5b6044, [-2.4, 1.6, 3.8], [0.3, 0.6, 0.6]));
  }
  return p;
}

// ---------------------------------------------------------------- Handwaffen (Ursprung = Griff, Lauf zeigt nach -Z)
// Afghanistan-Waffen nutzen die Grundformen der Vietnam-Waffen mit Kunststoff statt Holz
// Holografisches Visier (EOTech 552): Fenster mittig auf der Visierlinie H, Mitte bei z = zc
export const OPTICS = { m4: { H: 0.165, zc: -0.07, base: 0.075 }, m249: { H: 0.155, zc: -0.05, base: 0.06 } };
export function eotechParts(H, zc, base) {
  const c = 0x1d1e1d;
  return [
    P(box(0.04, H - 0.03 - base, 0.11), c, [0, (base + H - 0.03) / 2, zc]),
    P(box(0.052, 0.012, 0.13), c, [0, H - 0.034, zc]),
    P(box(0.006, 0.058, 0.085), c, [0.026, H - 0.002, zc - 0.005]),
    P(box(0.006, 0.058, 0.085), c, [-0.026, H - 0.002, zc - 0.005]),
    P(box(0.058, 0.007, 0.085), c, [0, H + 0.03, zc - 0.005]),
    P(box(0.044, 0.03, 0.04), c, [0, H - 0.05, zc + 0.065]),
    P(box(0.01, 0.01, 0.012), 0x3a3a3a, [0.018, H - 0.03, zc + 0.088]),
  ];
}

// Bauteile entlang der Laufachse (z von z0 bis z1, Lauf zeigt nach -Z)
const WK = 0x1a1b1c, WG = 0x2c2e2f, WP = 0x232425, WOOD = 0x6b4527, WOODD = 0x4a2f19, WOD = 0x565c3c, WTAN = 0x7c6f50;
const tubeZ = (r, z0, z1, y, col, seg = 12, x = 0) => P(cyl(r, r, Math.abs(z1 - z0), seg), col, [x, y, (z0 + z1) / 2], [HALFPI, 0, 0]);
const boxZ = (w, h, z0, z1, y, col, x = 0, rot = [0, 0, 0]) => P(box(w, h, Math.abs(z1 - z0)), col, [x, y, (z0 + z1) / 2], rot);
const coneZ = (r0, r1, z0, z1, y, col, seg = 12) => P(cyl(r1, r0, Math.abs(z1 - z0), seg), col, [0, y, (z0 + z1) / 2], [HALFPI, 0, 0]);

// AR-15-Grundteile (M16A1, M4A1): Unter- und Oberschale, Magazinschacht, Griff, Abzugsbügel
function arLower(parts, col = WK) {
  parts.push(
    boxZ(0.042, 0.052, -0.16, 0.1, 0.006, col),                       // Unterschale
    boxZ(0.04, 0.05, -0.16, -0.065, -0.036, col),                     // Magazinschacht
    boxZ(0.006, 0.008, -0.07, 0.035, -0.047, col),                    // Abzugsbügel
    boxZ(0.006, 0.03, -0.072, -0.064, -0.034, col),
    P(box(0.004, 0.022, 0.006), WG, [0, -0.032, -0.02]),              // Abzug
    P(box(0.032, 0.105, 0.044), WP, [0, -0.083, 0.062], [-0.36, 0, 0]),   // Pistolengriff
    P(box(0.012, 0.012, 0.02), WG, [0.024, 0.006, 0.03]),             // Sicherungshebel
    P(box(0.008, 0.016, 0.018), WG, [0.022, -0.012, -0.1]),           // Magazinhalter
  );
}

export function weaponGeo(id) {
  const optic = OPTICS[id];
  const parts = [];
  const add = (...p) => parts.push(...p);
  if (id === 'at4') {
    // AT4: Glasfaserrohr mit Stoßdämpfern vorn und hinten, Visiergehäuse, Spannhebel, Schulterstütze
    const c = 0x6f6a4e;
    add(
      tubeZ(0.045, 0.34, -0.66, 0.04, c, 16),
      tubeZ(0.054, -0.6, -0.68, 0.04, 0x2a2a26, 16), tubeZ(0.054, 0.3, 0.38, 0.04, 0x2a2a26, 16),
      coneZ(0.045, 0.05, 0.38, 0.44, 0.04, 0x2a2a26, 16),
      boxZ(0.03, 0.022, -0.47, -0.43, 0.094, 0x2a2a26), boxZ(0.03, 0.03, 0.16, 0.2, 0.098, 0x2a2a26),   // Visiergehäuse
      P(box(0.03, 0.03, 0.12), 0x2a2a26, [-0.045, 0.07, -0.1]),        // Spannhebel
      P(box(0.035, 0.1, 0.05), 0x2a2a26, [0, -0.045, 0.02], [-0.3, 0, 0]),   // Griff
      P(box(0.035, 0.08, 0.04), 0x2a2a26, [0, -0.03, -0.22]),          // vorderer Griff
      boxZ(0.06, 0.02, 0.18, 0.3, -0.01, 0x2a2a26),                    // Schulterstütze
      P(box(0.002, 0.03, 0.4), 0xd8c070, [0.046, 0.04, -0.1]),          // Warnstreifen
    );
    return merge(parts);
  }
  if (id === 'law') {
    // M72 LAW: ausgezogenes Teleskoprohr, Endkappen, Abzugsgummi oben
    add(
      tubeZ(0.034, -0.05, -0.62, 0.04, WOD, 14), tubeZ(0.037, 0.36, -0.05, 0.04, WOD, 14),
      tubeZ(0.04, -0.62, -0.66, 0.04, 0x2a2a24, 14), tubeZ(0.04, 0.36, 0.4, 0.04, 0x2a2a24, 14),
      boxZ(0.028, 0.012, -0.47, -0.43, 0.077, 0x2a2a24), boxZ(0.03, 0.012, 0.1, 0.14, 0.079, 0x2a2a24),
      P(box(0.03, 0.025, 0.06), 0x222222, [0, 0.085, -0.15]),           // Abzug (Gummitaste)
      P(box(0.005, 0.03, 0.5), 0xd8c070, [0.035, 0.04, 0.05]),
      P(box(0.012, 0.012, 0.4), 0x3a3a30, [-0.04, 0.04, 0.0]),          // Trageriemen
    );
    return merge(parts);
  }
  if (id === 'sniper') {
    // Scharfschützengewehr (AR-10-Bauart): langer schwerer Lauf, Zielfernrohr mit Türmen, Zweibein, Lochschaft
    const C = 0x3d3f35;
    arLower(parts, C);
    add(
      boxZ(0.048, 0.046, -0.24, 0.14, 0.052, C),                         // Oberschale
      boxZ(0.022, 0.012, -0.5, 0.14, 0.081, WK),                         // Montageschiene
      tubeZ(0.034, -0.24, -0.62, 0.045, C, 10),                          // Handschutz
      tubeZ(0.013, -0.62, -0.98, 0.045, WK, 8),                          // Lauf
      tubeZ(0.02, -0.98, -1.06, 0.045, WK, 10),                          // Mündungsbremse
      tubeZ(0.024, -0.14, 0.12, 0.118, WK, 14),                          // Zielfernrohr-Mittelrohr
      coneZ(0.024, 0.032, -0.14, -0.2, 0.118, WK, 14), tubeZ(0.032, -0.2, -0.3, 0.118, WK, 14),   // Objektiv
      coneZ(0.024, 0.03, 0.12, 0.17, 0.118, WK, 14),                     // Okular
      P(cyl(0.016, 0.016, 0.03, 10), WK, [0, 0.152, -0.02]), P(cyl(0.016, 0.016, 0.03, 10), WK, [0.036, 0.118, -0.02], [0, 0, HALFPI]),
      boxZ(0.02, 0.03, -0.1, -0.08, 0.095, WK), boxZ(0.02, 0.03, 0.06, 0.08, 0.095, WK),   // Ringe
      boxZ(0.04, 0.06, 0.14, 0.42, 0.0, C),                              // Schaft
      P(box(0.04, 0.12, 0.05), C, [0, -0.04, 0.4]),                      // Schaftkappe
      P(box(0.03, 0.1, 0.07), WK, [0, -0.08, -0.12], [0.1, 0, 0]),       // Magazin
      P(box(0.012, 0.012, 0.03), WK, [0.03, 0.06, 0.06]),                // Spannhebel
      P(box(0.012, 0.2, 0.012), WK, [0.025, -0.06, -0.58], [0.5, 0, 0.25]), P(box(0.012, 0.2, 0.012), WK, [-0.025, -0.06, -0.58], [0.5, 0, -0.25]),   // Zweibein
    );
    return merge(parts);
  }
  if (id === 'ak') {
    add(
      boxZ(0.05, 0.075, -0.2, 0.09, 0.0, 0x2e2f2c),                     // Gehäuse
      boxZ(0.046, 0.022, -0.2, 0.06, 0.047, 0x353633),                  // Deckel
      boxZ(0.054, 0.05, -0.4, -0.2, -0.004, WOOD),                      // unterer Handschutz
      boxZ(0.036, 0.024, -0.4, -0.22, 0.048, WOOD),                     // oberer Handschutz
      tubeZ(0.012, -0.22, -0.46, 0.05, 0x2e2f2c, 8),                    // Gasrohr
      tubeZ(0.011, -0.2, -0.64, 0.012, 0x2e2f2c, 8),                    // Lauf
      tubeZ(0.015, -0.64, -0.7, 0.012, 0x2e2f2c, 8),                    // Mündungsbremse
      boxZ(0.012, 0.05, -0.6, -0.58, 0.045, 0x2e2f2c),                  // Kornträger
      P(box(0.03, 0.09, 0.07), 0x6a3a1a, [0, -0.09, -0.13], [0.18, 0, 0]),   // Magazin (Bakelit)
      P(box(0.03, 0.08, 0.066), 0x6a3a1a, [0, -0.17, -0.105], [0.45, 0, 0]),
      P(box(0.03, 0.095, 0.04), WOODD, [0, -0.075, 0.07], [-0.35, 0, 0]),
      P(box(0.042, 0.075, 0.3), WOOD, [0, -0.03, 0.24], [-0.13, 0, 0]),
      boxZ(0.044, 0.09, 0.38, 0.4, -0.05, 0x2e2f2c),
      boxZ(0.006, 0.008, -0.06, 0.02, -0.044, 0x2e2f2c),
    );
    return merge(parts);
  }
  if (id === 'm16') {
    // M16A1: Tragegriff mit Kimme, dreieckiger Handschutz, Vogelkäfig-Mündungsfeuerdämpfer, 20-Schuss-Magazin
    arLower(parts);
    add(
      boxZ(0.046, 0.042, -0.21, 0.12, 0.05, WK),                        // Oberschale
      boxZ(0.002, 0.024, -0.08, 0.02, 0.05, WG, 0.024),                 // Hülsenauswurf
      tubeZ(0.008, 0.0, 0.05, 0.06, WK, 8, 0.027),                      // Schließhilfe
      boxZ(0.03, 0.012, 0.11, 0.15, 0.066, WK),                         // Spannhebel
      boxZ(0.02, 0.018, -0.21, -0.005, 0.105, WK),                      // Tragegriff
      boxZ(0.018, 0.035, -0.21, -0.18, 0.085, WK), boxZ(0.018, 0.035, -0.03, 0.0, 0.085, WK),
      boxZ(0.026, 0.03, -0.02, 0.02, 0.12, WK),                         // Kimmengehäuse
      tubeZ(0.034, -0.205, -0.225, 0.04, WK, 14),                       // Deltaring
      P(cyl(0.031, 0.03, 0.27, 3), WP, [0, 0.036, -0.36], [HALFPI, 0, Math.PI]),   // Handschutz (dreieckig)
      tubeZ(0.026, -0.495, -0.505, 0.04, WK, 12),
      tubeZ(0.0105, -0.5, -0.74, 0.04, WK, 8),                          // Lauf
      boxZ(0.026, 0.026, -0.68, -0.64, 0.04, WK),                       // Kornfuß
      P(box(0.01, 0.07, 0.016), WK, [0, 0.08, -0.66], [0.15, 0, 0]),    // Kornträger
      boxZ(0.012, 0.014, -0.7, -0.66, 0.016, WK),                       // Bajonetthalter
      tubeZ(0.0135, -0.74, -0.8, 0.04, WK, 6),                          // Mündungsfeuerdämpfer
      P(box(0.03, 0.125, 0.066), WG, [0, -0.115, -0.112], [0.06, 0, 0]),   // 20-Schuss-Magazin
      boxZ(0.04, 0.055, 0.1, 0.24, 0.03, WP),                           // Schaft
      boxZ(0.04, 0.085, 0.24, 0.4, 0.012, WP),
      boxZ(0.043, 0.1, 0.4, 0.42, 0.01, WK),                            // Schaftkappe
      P(box(0.006, 0.02, 0.03), WK, [0, -0.04, 0.36]),                  // Riemenbügel
    );
    return merge(parts);
  }
  if (id === 'm4') {
    // M4A1: Flat-Top mit Schiene, Quad-Rail-Handschutz, Griff vorn, Laser, Teleskopschaft, 30-Schuss-Magazin
    arLower(parts);
    add(
      boxZ(0.046, 0.04, -0.21, 0.12, 0.046, WK),                        // Oberschale
      boxZ(0.026, 0.01, -0.21, 0.11, 0.071, WK),                        // Picatinny-Schiene
      boxZ(0.002, 0.024, -0.08, 0.02, 0.046, WG, 0.024),
      tubeZ(0.008, 0.0, 0.05, 0.056, WK, 8, 0.027),
      boxZ(0.03, 0.012, 0.11, 0.15, 0.062, WK),
      boxZ(0.054, 0.054, -0.42, -0.21, 0.04, WG),                       // Quad-Rail
      boxZ(0.022, 0.008, -0.42, -0.21, 0.07, WK), boxZ(0.022, 0.008, -0.42, -0.21, 0.01, WK),
      boxZ(0.008, 0.022, -0.42, -0.21, 0.04, WK, 0.03), boxZ(0.008, 0.022, -0.42, -0.21, 0.04, WK, -0.03),
      P(box(0.012, 0.05, 0.018), WK, [0, 0.085, -0.43], [0.15, 0, 0]),  // Kornträger
      tubeZ(0.01, -0.42, -0.6, 0.04, WK, 8),
      tubeZ(0.013, -0.6, -0.65, 0.04, WK, 6),
      P(cyl(0.017, 0.015, 0.09, 10), WP, [0, -0.035, -0.31]),           // Griff vorn
      boxZ(0.03, 0.03, -0.36, -0.27, 0.04, WTAN, 0.046),                // Laser-Lichtmodul
      tubeZ(0.009, -0.4, -0.37, 0.04, 0x334455, 8, 0.046),
      P(box(0.03, 0.085, 0.068), WG, [0, -0.08, -0.112], [0.1, 0, 0]),  // 30-Schuss-Magazin (gebogen)
      P(box(0.03, 0.075, 0.066), WG, [0, -0.152, -0.095], [0.32, 0, 0]),
      tubeZ(0.016, 0.1, 0.27, 0.035, WK, 10),                           // Puffer-Rohr
      P(box(0.04, 0.085, 0.13), WP, [0, 0.012, 0.25]),                  // Teleskopschaft
      boxZ(0.042, 0.1, 0.31, 0.325, 0.012, WK),
      boxZ(0.02, 0.02, 0.17, 0.25, -0.03, WP),
    );
    if (optic) add(...eotechParts(optic.H, optic.zc, optic.base));
    return merge(parts);
  }
  if (id === 'm60') {
    // M60: Gehäuse mit Zuführdeckel, Lauf mit Tragegriff, Zweibein, Gurtbeutel
    add(
      boxZ(0.07, 0.1, -0.26, 0.15, 0.005, WK),
      boxZ(0.074, 0.024, -0.2, 0.05, 0.066, WG),                        // Zuführdeckel
      boxZ(0.06, 0.068, -0.5, -0.26, -0.008, WP),                       // Vorderschaft
      tubeZ(0.014, -0.5, -0.78, -0.034, WK, 8),                         // Gaszylinder
      tubeZ(0.02, -0.26, -0.98, 0.01, WK, 10),                          // Lauf
      tubeZ(0.024, -0.98, -1.05, 0.01, WK, 8),                          // Mündungsfeuerdämpfer
      boxZ(0.008, 0.04, -0.94, -0.92, 0.05, WK),                        // Korn
      boxZ(0.01, 0.012, -0.66, -0.44, 0.058, WK, 0.04),                 // Tragegriff
      boxZ(0.01, 0.03, -0.62, -0.6, 0.038, WK, 0.04), boxZ(0.01, 0.03, -0.5, -0.48, 0.038, WK, 0.04),
      P(box(0.008, 0.008, 0.28), WK, [0.02, -0.045, -0.72], [0.06, 0, 0]),   // Zweibein (eingeklappt)
      P(box(0.008, 0.008, 0.28), WK, [-0.02, -0.045, -0.72], [0.06, 0, 0]),
      P(box(0.035, 0.11, 0.045), WP, [0, -0.1, 0.02], [-0.3, 0, 0]),
      boxZ(0.006, 0.008, -0.07, 0.0, -0.06, WK),
      boxZ(0.05, 0.085, 0.15, 0.48, -0.012, WP),                        // Schaft
      boxZ(0.054, 0.1, 0.48, 0.5, -0.016, WK),
      boxZ(0.09, 0.095, -0.21, -0.05, -0.06, WOD, -0.085),              // Gurtbeutel
      boxZ(0.03, 0.012, -0.16, -0.1, 0.0, 0xb08a3a, -0.05),             // Gurt
      P(box(0.012, 0.03, 0.04), WG, [0.04, 0.02, -0.15]),               // Spannschieber
    );
    return merge(parts);
  }
  if (id === 'm249') {
    // M249: Gehäuse mit Schiene, Hitzeschild, Gurtkasten, Zweibein, Skelettschaft
    add(
      boxZ(0.07, 0.09, -0.23, 0.12, 0.0, WK),
      boxZ(0.032, 0.012, -0.15, 0.05, 0.054, WK),                       // Schiene auf dem Deckel
      boxZ(0.064, 0.058, -0.42, -0.23, -0.006, WP),                     // Handschutz
      boxZ(0.066, 0.006, -0.4, -0.25, 0.012, WK), boxZ(0.066, 0.006, -0.4, -0.25, -0.02, WK),
      tubeZ(0.016, -0.23, -0.9, 0.0, WK, 10),                           // Lauf
      boxZ(0.03, 0.01, -0.64, -0.42, 0.028, WK),                        // Hitzeschild
      tubeZ(0.02, -0.9, -0.96, 0.0, WK, 8),
      tubeZ(0.012, -0.42, -0.72, -0.036, WK, 8),                        // Gasrohr
      boxZ(0.014, 0.05, -0.9, -0.86, 0.03, WK),                         // Kornträger
      boxZ(0.01, 0.012, -0.6, -0.42, 0.055, WK, 0.038),                 // Tragegriff
      P(box(0.008, 0.008, 0.26), WK, [0.02, -0.04, -0.72], [0.05, 0, 0]),
      P(box(0.008, 0.008, 0.26), WK, [-0.02, -0.04, -0.72], [0.05, 0, 0]),
      boxZ(0.1, 0.12, -0.2, -0.04, -0.1, WTAN, -0.02),                  // 200-Schuss-Kasten
      boxZ(0.1, 0.012, -0.2, -0.04, -0.035, 0x5f5640, -0.02),
      P(box(0.034, 0.105, 0.044), WP, [0, -0.09, 0.03], [-0.32, 0, 0]),
      boxZ(0.006, 0.008, -0.06, 0.01, -0.05, WK),
      boxZ(0.04, 0.03, 0.12, 0.42, 0.022, WP),                          // Skelettschaft
      boxZ(0.04, 0.025, 0.15, 0.41, -0.06, WP),
      P(box(0.04, 0.09, 0.025), WP, [0, -0.02, 0.2]),
      boxZ(0.046, 0.12, 0.41, 0.44, -0.02, WK),
    );
    if (optic) add(...eotechParts(optic.H, optic.zc, optic.base));
    return merge(parts);
  }
  if (id === 'm79') {
    // M79: Kipplauf 40 mm, Holzschaft mit Gummikappe, Klappvisier
    add(
      tubeZ(0.034, -0.08, -0.5, 0.03, WK, 18),
      tubeZ(0.037, -0.485, -0.5, 0.03, WK, 18),
      P(new THREE.CircleGeometry(0.028, 16), 0x080808, [0, 0.03, -0.501], [0, Math.PI, 0]),
      boxZ(0.064, 0.075, -0.11, 0.05, 0.004, WK),                       // Verschluss
      boxZ(0.012, 0.016, -0.06, -0.02, 0.05, WK, 0.025),                // Kipphebel
      boxZ(0.05, 0.034, -0.36, -0.12, -0.018, WOOD),                    // Vorderschaft
      boxZ(0.006, 0.008, -0.05, 0.03, -0.045, WK),
      P(box(0.004, 0.02, 0.006), WG, [0, -0.032, -0.01]),
      P(box(0.05, 0.085, 0.3), WOOD, [0, -0.034, 0.2], [-0.09, 0, 0]),  // Schaft
      boxZ(0.054, 0.105, 0.34, 0.375, -0.05, 0x2a2a2a),                 // Gummikappe
      boxZ(0.03, 0.01, -0.09, -0.03, 0.04, WK),                         // Klappvisier (Rahmen)
    );
    return merge(parts);
  }
  if (id === 'm320') {
    // M320 als eigenständige Waffe: seitlich abklappbarer Lauf, Pistolengriff, Teleskopschaft
    add(
      tubeZ(0.032, -0.06, -0.47, 0.03, WG, 18),
      tubeZ(0.035, -0.455, -0.47, 0.03, WG, 18),
      P(new THREE.CircleGeometry(0.026, 16), 0x080808, [0, 0.03, -0.471], [0, Math.PI, 0]),
      boxZ(0.07, 0.085, -0.22, 0.06, 0.0, WP),                          // Gehäuse
      boxZ(0.02, 0.012, -0.2, 0.05, 0.065, WK),                         // Schiene
      boxZ(0.02, 0.06, -0.12, -0.04, 0.0, WK, 0.04),                    // Laufverriegelung
      P(box(0.032, 0.105, 0.044), WP, [0, -0.085, 0.07], [-0.36, 0, 0]),
      boxZ(0.006, 0.008, -0.05, 0.04, -0.05, WP), boxZ(0.006, 0.04, -0.06, -0.05, -0.03, WP),
      tubeZ(0.016, 0.06, 0.24, 0.03, WK, 10),
      P(box(0.04, 0.085, 0.13), WP, [0, 0.005, 0.22]),
      boxZ(0.042, 0.1, 0.28, 0.295, 0.005, WK),
      boxZ(0.03, 0.01, -0.09, -0.03, 0.04, WK),
    );
    return merge(parts);
  }
  if (id === 'ithaca' || id === 'm590') {
    // Vorderschaftrepetierflinte: Gehäuse, Lauf mit Röhrenmagazin, gerippter Vorderschaft, Schaft
    const modern = id === 'm590';
    const st = modern ? WP : WOOD, fore = modern ? WP : WOODD;
    add(
      boxZ(0.05, 0.072, -0.13, 0.08, 0.008, WK),
      boxZ(0.002, 0.03, -0.09, -0.01, 0.012, WG, 0.026),                // Auswurföffnung
      tubeZ(0.016, -0.13, -0.73, 0.02, WK, 10),                         // Lauf
      tubeZ(0.013, -0.13, -0.62, -0.018, WK, 10),                       // Röhrenmagazin
      tubeZ(0.014, -0.62, -0.64, -0.018, WG, 10),
      tubeZ(0.025, -0.2, -0.42, -0.012, fore, 12),                      // Vorderschaft
      boxZ(0.006, 0.008, -0.05, 0.03, -0.04, WK),
      P(box(0.004, 0.02, 0.006), WG, [0, -0.03, -0.01]),
      P(box(0.04, 0.085, 0.07), st, [0, -0.045, 0.1], [-0.35, 0, 0]),   // Kolbenhals
      P(box(0.044, 0.085, 0.27), st, [0, -0.045, 0.27], [-0.1, 0, 0]),  // Schaft
      boxZ(0.046, 0.1, 0.4, 0.42, -0.06, 0x2a2a2a),
    );
    for (let i = 0; i < 7; i++) add(tubeZ(0.0265, -0.22 - i * 0.028, -0.23 - i * 0.028, -0.012, WK, 12));   // Rillen
    if (modern) {
      for (let i = 0; i < 4; i++) add(tubeZ(0.009, -0.1 + i * 0.025, -0.08 + i * 0.025, 0.0, 0x8a2a1e, 8, -0.033));   // Seitenträger mit Patronen
      add(boxZ(0.006, 0.04, -0.11, -0.0, 0.0, WP, -0.028));
    }
    return merge(parts);
  }
  if (id === 'm9' || id === 'm1911') {
    // Pistole: Schlitten mit Riefen, Rahmen, Griffschalen, Abzugsbügel, Hahn
    const m9 = id === 'm9', c = m9 ? 0x1c1d1e : 0x2b2e30, grip = m9 ? 0x222222 : 0x5a3820;
    add(
      boxZ(0.028, 0.034, -0.19, 0.03, 0.028, c),                        // Schlitten
      boxZ(0.026, 0.024, -0.17, 0.025, 0.0, c),                         // Rahmen
      tubeZ(0.009, -0.19, -0.196, 0.02, 0x111111, 8),                   // Mündung
      boxZ(0.006, 0.006, -0.075, -0.03, -0.028, c),                     // Abzugsbügel
      boxZ(0.006, 0.028, -0.078, -0.072, -0.016, c),
      P(box(0.004, 0.018, 0.006), WG, [0, -0.016, -0.045]),
      P(box(0.03, 0.11, 0.048), c, [0, -0.06, 0.012], [-0.24, 0, 0]),   // Griffstück
      P(box(0.032, 0.085, 0.036), grip, [0, -0.06, 0.012], [-0.24, 0, 0]),   // Griffschalen
      P(box(0.01, 0.018, 0.012), c, [0, 0.032, 0.035], [-0.4, 0, 0]),   // Hahn
      boxZ(0.012, 0.008, -0.03, 0.0, 0.0, WG, m9 ? -0.016 : 0.016),     // Sicherung / Schlittenfang
    );
    for (let i = 0; i < 5; i++) add(boxZ(0.029, 0.026, 0.0 - i * 0.008, -0.003 - i * 0.008, 0.028, 0x0e0e0e));
    if (m9) add(boxZ(0.016, 0.01, -0.17, -0.06, 0.046, 0x0e0e0e));     // offener Schlitten (Beretta)
    return merge(parts);
  }
  // Fallback: einfache Pistole
  add(boxZ(0.035, 0.05, -0.18, 0.02, 0.02, WK), P(box(0.03, 0.11, 0.05), WOOD, [0, -0.05, 0.0], [-0.2, 0, 0]));
  return merge(parts);
}

// Schweres MG M2 (.50) für Stellungen und Fahrzeuge: Gehäuse, Kühlmantel, Spatengriffe, Munitionskasten
export function m2Geo() {
  const parts = [
    boxZ(0.16, 0.17, -0.45, 0.42, 0.0, 0x2a2c2c),
    boxZ(0.17, 0.03, -0.45, 0.3, 0.095, 0x1e2020),                     // Deckel
    tubeZ(0.042, -0.45, -0.75, 0.01, 0x262828, 14),                     // gelochter Kühlmantel
    tubeZ(0.022, -0.75, -1.55, 0.01, 0x1c1d1d, 10),                     // Lauf
    tubeZ(0.03, -1.55, -1.63, 0.01, 0x1c1d1d, 10),                      // Mündungsfeuerdämpfer
    boxZ(0.012, 0.05, -1.5, -1.47, 0.05, 0x1c1d1d),
    boxZ(0.03, 0.11, 0.42, 0.44, 0.0, 0x1c1d1d),                        // Rückplatte
    P(box(0.026, 0.12, 0.03), 0x1c1d1d, [0.07, -0.02, 0.5], [0.15, 0, 0]),   // Spatengriffe
    P(box(0.026, 0.12, 0.03), 0x1c1d1d, [-0.07, -0.02, 0.5], [0.15, 0, 0]),
    boxZ(0.03, 0.03, 0.44, 0.52, -0.06, 0x1c1d1d),
    P(box(0.04, 0.05, 0.1), 0x1c1d1d, [0.1, 0.03, -0.1]),               // Spannhebel
    boxZ(0.12, 0.2, -0.25, 0.05, -0.08, 0x4f5636, -0.17),               // Munitionskasten
    boxZ(0.06, 0.02, -0.15, -0.05, 0.03, 0xb08a3a, -0.1),               // Gurt
    boxZ(0.1, 0.03, 0.15, 0.33, 0.13, 0x1e2020),                        // Visier
  ];
  for (let i = 0; i < 5; i++) parts.push(tubeZ(0.044, -0.48 - i * 0.055, -0.5 - i * 0.055, 0.01, 0x101111, 14));
  return merge(parts);
}
