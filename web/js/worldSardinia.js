// Sardinien (Gallura, Nordostküste): Granithügel, Macchia, Korkeichen und Pinien, Buchten, Lagunen
// und ein Stausee – Sommer, trockener Mistral. Hauptaufgabe: Waldbrände mit dem Löschwasserbehälter bekämpfen.
import * as THREE from './lib/three.module.min.js';
import { HALF, CELL, FOB_POS } from './config.js';
import { World } from './world.js';
import { T } from './theme.js';
import { smoothstep, lerp, dist2, softAbs } from './util.js';
import * as M from './models.js';
import * as A from './afgModels.js';
import * as F from './floodModels.js';

const SITE_NAMES = [
  'Nuraghe Su Tesoru', 'Stazzo Li Conchi', 'Cantoniera Su Pranu', 'Agriturismo Sa Mandra', 'Sughereta Lu Fraili', 'Cava di Granito',
  'Chiesetta San Pietro', 'Fattoria Su Barchile', 'Bivio Monti', 'Rifugio Forestale Sas Molas', 'Campeggio Isuledda', 'Vigneto Surrau',
  'Ovile Sas Concas', 'Passo Sa Crestula', 'Belvedere Capo Coda', 'Torre Aragonese', 'Spiaggia Lu Impostu', 'Stazzo Lu Pinnenti',
  'Vivaio Forestale', 'Cantina Li Muri', 'Ovile Su Littu', 'Pineta Li Cucutti',
];
const VILLAGE_NAMES = ['Padru', 'Loiri', 'Monti', 'Telti', 'Budoni', 'Porto San Paolo', 'Lu Cuncheddu', 'Berchidda'];
const WALLS_SA = [0xf1ece0, 0xe8dcc0, 0xe3c896, 0xdcb98a, 0xefe6d6, 0xd9a98a, 0xc9b69a];
const ROOFS_SA = [0xa4532f, 0xb5633a, 0x9a4a2c, 0xc0704a];

// Mittelpunkt und Form der Landmasse: Buchten und Kaps, ringsum Meer
const LC = { x: 150, z: 150 };
export const LAGOON = { x: -1550, z: 1450, rx: 420, rz: 230 };
export const LAKE = { x: -650, z: -750, r: 300 };

export class SardiniaWorld extends World {
  get rockColor() { return 0x9a8f86; }
  get outerColor() { return 0x245a78; }
  get waterColor() { return 0x2a6f8c; }
  get villageClear() { return 70; }
  get outerHeight() { return -2; }

  // Meter landeinwärts (negativ: im Meer)
  inland(x, z) {
    const n = this.n, a = Math.atan2(z - LC.z, x - LC.x);
    const c = Math.cos(a), s = Math.sin(a);
    const R = 2480 + 300 * n.noise(c * 1.3 + 5, s * 1.3) + 300 * n.noise(x * 0.0011 + 2, z * 0.0011 + 9) + 80 * n.noise(x * 0.0035, z * 0.0035 - 3);
    return R - Math.hypot(x - LC.x, (z - LC.z) * 1.04);
  }

  rawHeight(x, z, out) {
    const n = this.n;
    const ind = this.inland(x, z);
    // Granithügel: gerundete Kuppen und Grate, dazwischen Ebenen mit Feldern
    const hills = n.fbm(x * 0.0007 + 3, z * 0.0007 - 2, 4);
    let ridge = 1 - softAbs(n.fbm(x * 0.0006 + 17, z * 0.0006 + 5, 3), 0.1);
    ridge = ridge * ridge;
    const patch = smoothstep(-0.55, 0.05, n.noise(x * 0.00045 + 11, z * 0.00045 - 4));
    // Küstenebene um die Basis bleibt flach
    const mtn = smoothstep(200, 1100, ind) * patch * smoothstep(500, 1300, Math.hypot(x - FOB_POS.x, z - FOB_POS.z));
    let h = 6 + Math.max(0, ind) * 0.012 + n.noise(x * 0.003, z * 0.003) * 2.5;
    h += mtn * (90 + hills * 150 + ridge * 280 + Math.max(0, n.noise(x * 0.011, z * 0.011)) * 14);
    // Steilküste stellenweise, sonst Strände und flache Buchten
    const cliff = smoothstep(0.15, 0.45, n.noise(x * 0.0012 + 31, z * 0.0012 + 7));
    const shoreW = lerp(170, 35, cliff);
    if (ind >= 0) h = lerp(0.7, h + cliff * 35, smoothstep(0, shoreW, ind));
    else h = Math.max(-30, -1.2 + ind * 0.06);
    // Lagune (Stagno) hinter einem Strandwall
    const lg = Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz) + 0.12 * n.noise(x * 0.004, z * 0.004);
    if (lg < 2.4) h = lerp(lg < 1 ? -2.6 : 1.4 + (lg - 1) * 3, h, smoothstep(1.2, 2.4, lg));
    // Stausee in einer Senke zwischen den Hügeln
    const ld = Math.hypot(x - LAKE.x, z - LAKE.z) + 70 * n.noise(x * 0.003 + 4, z * 0.003);
    h = lerp(-4, h, Math.pow(smoothstep(LAKE.r * 0.85, LAKE.r + 650, ld), 0.75));
    // Kartenrand: offenes Meer
    const e = smoothstep(HALF - 420, HALF - 60, Math.max(Math.abs(x), Math.abs(z)));
    h = lerp(h, -25, e);
    if (out) { out.paddy = 0; out.mountain = mtn; out.river = ind; out.slope = cliff; }
    return h;
  }

  generateHeights() {
    const N = this.N, o = {};
    for (let iz = 0; iz < N; iz++) {
      for (let ix = 0; ix < N; ix++) {
        const x = -HALF + ix * CELL, z = -HALF + iz * CELL;
        const i = iz * N + ix;
        this.h[i] = this.rawHeight(x, z, o);
        this.paddy[i] = 0;
        // Macchia fast überall, dichter an den Hängen; Felder und Weiden in den Ebenen frei
        const patch = smoothstep(-0.65, -0.05, this.n.noise(x * 0.0021 + 40, z * 0.0021) + o.mountain * 0.6);
        this.forest[i] = patch * smoothstep(1.5, 6, this.h[i]) * (1 - smoothstep(380, 520, this.h[i]) * 0.6);
      }
    }
    const fobH = Math.max(8, this.rawHeight(FOB_POS.x, FOB_POS.z));
    this.fob = { name: T.fobName, x: FOB_POS.x, z: FOB_POS.z, y: fobH, r: 230 };
    this.flatten(FOB_POS.x, FOB_POS.z, 240, 160, fobH, 'fob');
    const rng = this.rng, names = SITE_NAMES.slice();
    let tries = 0;
    while (this.sites.length < 20 && tries++ < 12000) {
      const x = rng.range(-HALF + 380, HALF - 380), z = rng.range(-HALF + 380, HALF - 380);
      const df = dist2(x, z, FOB_POS.x, FOB_POS.z);
      if (df < 2600 || df > 5800) continue;
      const h = this.rawHeight(x, z);
      if (h < 3 || h > 480) continue;
      let maxd = 0;
      for (const [dx, dz] of [[45, 0], [-45, 0], [0, 45], [0, -45]]) maxd = Math.max(maxd, Math.abs(this.rawHeight(x + dx, z + dz) - h));
      if (maxd > 24) continue;
      if (this.sites.some((s) => dist2(s.x, s.z, x, z) < 500)) continue;
      this.sites.push({ name: names.splice(Math.floor(rng() * names.length), 1)[0], x, z, y: h, r: 42 });
      this.flatten(x, z, 44, 60, h, 'site');
    }
    this.addHardSites(['Punta Cugnana', 'Monte Nieddu', 'Punta Maggiore', 'Monte Ruiu'], ['Gola Riu Pitrisconi', 'Canale Sos Lattos'], 180);
    this.addRidgeSites(['Granitkamm Sa Pedra', 'Felsplatte Li Conchi', 'Hangschulter Monte Pinu'], [], 140);
    // Dörfer: Ebenen und Küste
    const vn = VILLAGE_NAMES.slice();
    tries = 0;
    while (this.villages.length < 7 && tries++ < 8000) {
      const x = rng.range(-HALF + 400, HALF - 400), z = rng.range(-HALF + 400, HALF - 400);
      const h = this.rawHeight(x, z);
      if (h < 4 || h > 120) continue;
      let maxd = 0;
      for (const [dx, dz] of [[50, 0], [-50, 0], [0, 50], [0, -50]]) maxd = Math.max(maxd, Math.abs(this.rawHeight(x + dx, z + dz) - h));
      if (maxd > 14) continue;
      if (dist2(x, z, FOB_POS.x, FOB_POS.z) < 900 || this.sites.some((s) => dist2(s.x, s.z, x, z) < 320) || this.villages.some((v) => dist2(v.x, v.z, x, z) < 900)) continue;
      this.villages.push({ name: vn.shift(), x, z, y: h });
      this.flatten(x, z, 60, 50, h, 'village');
    }
  }

  // ------------------------------------------------------------ Farben (Sommer: trockenes Gras, Macchia, Granit)
  vertexColor(i, x, z, nY) {
    const h = this.h[i];
    const n = this.n.noise(x * 0.01, z * 0.01) * 0.5 + this.n.noise(x * 0.05, z * 0.05) * 0.5;
    // trockenes, goldbraunes Gras und abgeerntete Felder
    const fld = (Math.floor(x / 61 + this.n.noise(z * 0.002, 3) * 2) + Math.floor(z / 47)) & 1;
    let r = 0.66 + n * 0.05 + fld * 0.03, g = 0.57 + n * 0.04 + fld * 0.02, b = 0.34 + n * 0.02;
    // Macchia: dunkles Oliv
    const f = this.forest[i];
    r = lerp(r, 0.29 + n * 0.04, f * 0.85); g = lerp(g, 0.33 + n * 0.04, f * 0.85); b = lerp(b, 0.18, f * 0.85);
    // Granit an steilen Hängen und auf Kuppen
    const steep = smoothstep(0.86, 0.62, nY);
    r = lerp(r, 0.63 + n * 0.05, steep); g = lerp(g, 0.58 + n * 0.05, steep); b = lerp(b, 0.53 + n * 0.04, steep);
    // Strand: heller Sand
    const shore = smoothstep(3.2, 0.6, h);
    r = lerp(r, 0.9, shore); g = lerp(g, 0.85, shore); b = lerp(b, 0.72, shore);
    for (const fl of this.flats) {
      const d = Math.hypot(x - fl.x, z - fl.z);
      if (d > fl.r + 40) continue;
      const t = 1 - smoothstep(fl.r * 0.85, fl.r + 30, d);
      if (fl.kind === 'fob') { r = lerp(r, 0.58 + n * 0.04, t); g = lerp(g, 0.55 + n * 0.03, t); b = lerp(b, 0.48, t); }
      else if (fl.kind === 'site') { r = lerp(r, 0.72 + n * 0.05, t); g = lerp(g, 0.62 + n * 0.05, t); b = lerp(b, 0.4, t); }
      else { r = lerp(r, 0.7, t * 0.8); g = lerp(g, 0.62, t * 0.8); b = lerp(b, 0.48, t * 0.8); }
    }
    return [r, g, b];
  }

  buildWater() {
    super.buildWater();
    this.water.material.opacity = 0.9;
    this.water.material.specular.set(0xa8c0c8);
    this.water.material.shininess = 90;
  }

  // ------------------------------------------------------------ Hubschrauber-Basis des Brandschutzes
  buildFOB() {
    const f = this.fob;
    const parts = [];
    const add = (list, lx, lz, rot = 0) => { M.placeParts(list, f.x + lx, f.y, f.z + lz, rot); parts.push(...list); };
    f.pads = {
      troop: { x: f.x + 0, z: f.z + 40, name: 'H1' },
      med: { x: f.x - 64, z: f.z - 22, name: 'MED' },
      pol: { x: f.x + 64, z: f.z - 22, name: 'H3' },
      h2: { x: f.x - 46, z: f.z + 100, name: 'H2' },
    };
    add(A.padAfg('troop'), 0, 40);
    add(A.padAfg('med'), -64, -22);
    add(A.padAfg('troop'), 64, -22);
    add(A.padAfg('troop'), -46, 100);
    add(A.padAfg('troop'), 46, 100);
    add(M.hospitalParts(), -64, -66, Math.PI);
    f.hospitalDoor = { x: f.x - 64, z: f.z - 56 };
    add(A.fuelTruckAfg(), 88, -18, 0.1);
    f.truck = { x: f.x + 88, z: f.z - 18 };
    // Löschfahrzeuge, Wassertanks, Einsatzzentrale, Hangar
    for (let i = 0; i < 4; i++) add(F.truckParts(0xb3201c, 0xe8e2d0), 110 + i * 7, 40, 0);
    for (let i = 0; i < 2; i++) add([M.P(new THREE.CylinderGeometry(5, 5, 7, 16), 0xd8d2c4, [0, 3.5, 0])], 135, -70 + i * 14, 0);
    add([M.P(new THREE.BoxGeometry(22, 6, 12), 0xefe6d6, [0, 3, 0]), M.P(new THREE.BoxGeometry(23, 0.5, 13), 0xa4532f, [0, 6.2, 0])], -150, -10, 0);
    add([M.P(new THREE.CylinderGeometry(11, 11, 34, 14, 1, false, 0, Math.PI), 0xbfc2c4, [0, 0, 0], [0, 0, Math.PI / 2])], 140, 120, 0);
    for (let i = 0; i < 3; i++) add(A.containerParts(0xb3201c), -14 + i * 3, -16, 0);
    add([M.P(new THREE.BoxGeometry(30, 0.08, 380), 0x6a6862, [0, 0.04, 0])], 190, 60, 0.1);
    this.fobMesh = new THREE.Mesh(M.worldUV(M.merge(parts)), M.vcGrainMat);
    this.fobMesh.castShadow = this.fobMesh.receiveShadow = true;
    this.scene.add(this.fobMesh);
    // Italien und Sardinien (vier Mohren)
    this.buildFlag(f.x + 12, f.z - 5, (x) => { x.fillStyle = '#009246'; x.fillRect(0, 0, 64, 100); x.fillStyle = '#f1f2f1'; x.fillRect(63, 0, 64, 100); x.fillStyle = '#ce2b37'; x.fillRect(126, 0, 64, 100); });
    this.buildFlag(f.x + 18, f.z - 5, (x) => {
      x.fillStyle = '#fff'; x.fillRect(0, 0, 190, 100);
      x.fillStyle = '#c8102e'; x.fillRect(83, 0, 24, 100); x.fillRect(0, 38, 190, 24);
      for (const [cx, cy] of [[40, 19], [150, 19], [40, 81], [150, 81]]) {
        x.fillStyle = '#111'; x.beginPath(); x.arc(cx, cy, 12, 0, 7); x.fill();
        x.fillStyle = '#fff'; x.fillRect(cx - 13, cy - 8, 26, 4);
      }
    });
    this.buildParked([[-46, 100, 0.3], [46, 100, -0.2]]);
    this.fobFigures = [];
    for (const [x, z] of [[5, -8], [-25, -5], [-30, 2], [48, -40], [-55, -46], [110, 30], [-5, 30], [20, 15]]) {
      const fig = new M.Figure(T.friend());
      fig.group.position.set(f.x + x, f.y, f.z + z);
      fig.group.rotation.y = this.rng() * Math.PI * 2;
      this.scene.add(fig.group);
      this.fobFigures.push(fig);
    }
  }

  buildVillages() {
    const parts = [], rng = this.rng;
    for (const v of this.villages) {
      v.houses = [];
      for (let i = 0; i < 10 + Math.floor(rng() * 8); i++) {
        const a = rng() * Math.PI * 2, d = 8 + rng() * 62;
        const x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
        const g = this.height(x, z);
        if (g < 1 || g > v.y + 20) continue;
        const hs = F.germanHouse(rng, rng() < 0.2, WALLS_SA, ROOFS_SA);
        const rot = rng() * Math.PI;
        parts.push(...M.placeParts(hs.parts, x, g - 0.2, z, rot));
        v.houses.push({ x, z, g, rot, w: hs.w, d: hs.d, eave: hs.eave, ridge: hs.ridge });
      }
      // Dorfkirche mit Glockenturm
      parts.push(...M.placeParts(F.churchParts().parts, v.x, v.y - 0.2, v.z, rng() * Math.PI));
    }
    // Nuraghe (bronzezeitlicher Steinturm) bei manchen Einsatzorten
    for (const s of this.sites) {
      if (!/Nuraghe|Torre/.test(s.name)) continue;
      parts.push(...M.placeParts([
        M.P(new THREE.CylinderGeometry(6.5, 8.5, 11, 14), 0x8f8476, [0, 5.5, 0]),
        M.P(new THREE.CylinderGeometry(5.6, 6.5, 2, 14), 0x7d7366, [0, 12, 0]),
      ], s.x + 30, this.height(s.x + 30, s.z + 20) - 0.5, s.z + 20, 0));
    }
    if (parts.length) {
      this.villageMesh = new THREE.Mesh(M.worldUV(M.merge(parts)), M.vcGrainMat);
      this.villageMesh.castShadow = this.villageMesh.receiveShadow = true;
      this.scene.add(this.villageMesh);
    }
  }

  // ------------------------------------------------------------ Vegetation: Macchia, Korkeichen, Pinien
  get treeDefs() {
    const ico = (d) => new THREE.IcosahedronGeometry(1, d);
    const cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s);
    // Macchia-Busch (Mastix, Erdbeerbaum, Zistrosen): niedrig, dicht
    const shrub = (detail) => [
      M.P(ico(detail ? 1 : 0), 0x3d4a24, [0, 1.3, 0], [0, 0, 0], [2.4, 1.5, 2.2]),
      M.P(ico(0), 0x4a5a2c, [1.3, 1.0, 0.6], [0.3, 0.5, 0], [1.5, 1.1, 1.4]),
      ...(detail ? [M.P(ico(0), 0x35401f, [-1.2, 1.1, -0.7], [0.1, 1.1, 0], [1.6, 1.2, 1.5])] : []),
    ];
    // Korkeiche: dicker, rotbraun geschälter Stamm, breite, lockere Krone
    const cork = (detail) => [
      M.P(cyl(0.45, 0.7, 4.5, detail ? 8 : 5), 0x7a3e24, [0, 2.25, 0]),
      M.P(cyl(0.2, 0.35, 3.5, 5), 0x5a4030, [1.1, 5.0, 0.3], [0, 0, -0.6]),
      M.P(cyl(0.2, 0.35, 3.5, 5), 0x5a4030, [-1.0, 5.1, -0.4], [0.3, 0, 0.6]),
      M.P(ico(detail ? 1 : 0), 0x3a4a26, [0, 7.4, 0], [0, 0, 0], [5.2, 2.6, 5.0]),
      ...(detail ? [M.P(ico(0), 0x44562c, [2.6, 7.0, 1.2], [0.3, 0.4, 0], [2.8, 1.8, 2.6]), M.P(ico(0), 0x33421f, [-2.4, 7.2, -1.3], [0.1, 1.0, 0], [2.6, 1.7, 2.6])] : []),
    ];
    // Pinie (Schirmkiefer): langer, kahler Stamm, flache Schirmkrone
    const pine = (detail) => [
      M.P(cyl(0.25, 0.42, 12, detail ? 7 : 5), 0x6a4a32, [0, 6, 0], [0.06, 0, 0]),
      M.P(new THREE.SphereGeometry(1, detail ? 12 : 7, detail ? 6 : 4), 0x34502a, [0.4, 13, 0], [0, 0, 0], [5.6, 1.6, 5.4]),
      ...(detail ? [M.P(new THREE.SphereGeometry(1, 8, 4), 0x2e4824, [1.8, 12.6, 1.4], [0, 0, 0], [3.4, 1.2, 3.2])] : []),
    ];
    return [
      { geo: M.merge(shrub(false)), near: M.merge(shrub(true)), top: 2.6, r: 2.4, w: 0.62 },
      { geo: M.merge(cork(false)), near: M.merge(cork(true)), top: 9.5, r: 5.0, w: 0.26 },
      { geo: M.merge(pine(false)), near: M.merge(pine(true)), top: 14.6, r: 5.4, w: 0.12 },
    ];
  }

  // Art der Wasserentnahme für das Briefing
  waterKind(x, z) {
    if (Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz) < 1.6) return 'Lagune (Stagno)';
    if (Math.hypot(x - LAKE.x, z - LAKE.z) < LAKE.r * 1.5) return 'Stausee';
    return 'Meer (Bucht)';
  }

  // trockener Boden: Staub beim Landen, nicht über Wasser
  dustAt(x, z) { return super.height(x, z) < 0.5 ? 0 : 0.8; }
  coverAt() { return 0.15; }
  ambushSpot() { return false; }
}
