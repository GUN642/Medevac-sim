// Begehbare Gebäude: kleine Häuser mit Tür, Fenstern, Decke und Kisten als Deckung.
// Wände sind echte Hindernisse für Soldaten zu Fuß, halten Kugeln auf und blockieren die Sicht –
// wer drinnen unter dem Fenster kauert, ist vor Feindfeuer geschützt.
// Platzierung deterministisch (gleich bei allen Mitspielern): am Rand der Dörfer und neben manchen Landezonen.
import * as THREE from './lib/three.module.min.js';
import { HALF } from './config.js';
import { T } from './theme.js';
import { P, merge, placeParts, worldUV, vcGrainMat } from './models.js';
import { dist2 } from './util.js';

const W = 8, D = 6, H = 2.8, TH = 0.3;      // Grundriss 8 × 6 m, Wandhöhe 2,8 m, Wandstärke 0,3 m
const DOOR = { y0: 0, y1: 2.1 };
const WIN = { y0: 1.0, y1: 1.9 };          // Fensterbrüstung 1 m: geduckt in Deckung

// Farben und Dachform je Einsatzgebiet
const STYLE = {
  vietnam: { wall: 0x8c7048, trim: 0x5e4a30, roof: 0x9b8752, gable: true, floor: 0x6a5a40 },
  afghanistan: { wall: 0xb59c72, trim: 0x8f7a58, roof: 0xa58e66, gable: false, floor: 0x9c8762 },
  mali: { wall: 0xb9865a, trim: 0x8e6442, roof: 0xa8784f, gable: false, floor: 0x9a7350 },
  ukraine: { wall: 0xd5cfc0, trim: 0x9a958a, roof: 0x5a4a44, gable: true, floor: 0x7a6a5a },
  norway: { wall: 0x8a2e24, trim: 0xe6e2d8, roof: 0x3a3a3c, gable: true, floor: 0x6e5a46 },
  flood: { wall: 0xc9a47c, trim: 0x8a6a50, roof: 0x8a3a2a, gable: true, floor: 0x7a6a5a },
};

function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Buildings {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    if (T.peaceful || world.real) return;   // Katastropheneinsatz: keine Gefechte zu Fuß; Google 3D hat echte Gebäude
    const rng = mulberry(T.id.length * 7919 + 1234);
    const spots = [];
    const ring = (cx, cz, r0, r1, n) => {
      for (let k = 0, placed = 0; k < 40 && placed < n; k++) {
        const a = rng() * Math.PI * 2, r = r0 + rng() * (r1 - r0);
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, rot = rng() * Math.PI * 2;
        if (this.fits(x, z, rot)) { spots.push({ x, z, rot }); this.list.push(this.make(x, z, rot)); placed++; }
      }
    };
    for (const v of world.villages || []) {
      let r0 = 55;
      if (v.compounds && v.compounds.length) r0 = Math.max(...v.compounds.map((c) => Math.hypot(c.x - v.x, c.z - v.z) + (c.r || 6))) + 6;
      ring(v.x, v.z, r0, r0 + 30, v.big ? 3 : 2);
    }
    // neben jeder zweiten Landezone ein Haus – außerhalb des Landeplatzes
    (world.sites || []).forEach((s, i) => { if (!s.hard && i % 2 === 0) ring(s.x, s.z, (s.r || 45) + 40, (s.r || 45) + 75, 1); });
    this.build();
  }

  // Platz frei, eben genug, kein Wasser, keine Bäume, Abstand zu FOB, Landezonen und anderen Bauten?
  fits(x, z, rot) {
    const w = this.world;
    if (Math.abs(x) > HALF - 150 || Math.abs(z) > HALF - 150) return false;
    if (dist2(x, z, w.fob.x, w.fob.z) < (w.fob.r || 230) + 80) return false;
    if ((w.sites || []).some((s) => dist2(s.x, s.z, x, z) < (s.r || 45) + 25)) return false;
    if (this.list.some((b) => dist2(b.x, b.z, x, z) < 16)) return false;
    if (w.houseHit && w.houseHit(x, z, 7, w.height(x, z) - 1)) return false;
    if (w.treeContact && w.treeContact(x, z, 7.5, -1e9, 1e9)) return false;
    if (w.nearFlat && w.nearFlat(x, z, 10)) return false;
    let lo = 1e9, hi = -1e9;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const [lx, lz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2], [0, 0]]) {
      const h = w.height(x + lx * c + lz * s, z - lx * s + lz * c);
      lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    return lo > 1 && hi - lo < 0.9;
  }

  // Ein Haus: sichtbare Teile + Kollisionsquader (lokal: x quer, z Tiefe, Tür vorn bei +z)
  make(x, z, rot) {
    const w = this.world, st = STYLE[T.id] || STYLE.afghanistan;
    const c = Math.cos(rot), s = Math.sin(rot);
    let fy = -1e9;
    for (const [lx, lz] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) fy = Math.max(fy, w.height(x + lx * c + lz * s, z - lx * s + lz * c));
    fy += 0.12;
    const b = { x, z, rot, c, s, y: fy, R: Math.hypot(W, D) / 2 + 0.5, boxes: [], parts: [] };
    const box = (cx, cy, cz, sx, sy, sz, col, solid = true) => {
      b.parts.push(P(new THREE.BoxGeometry(sx, sy, sz), col, [cx, cy, cz]));
      if (solid) b.boxes.push({ lx: cx, lz: cz, hx: sx / 2, hz: sz / 2, y0: fy + cy - sy / 2, y1: fy + cy + sy / 2 });
    };
    // Wand entlang einer Achse mit Öffnungen [{a, b, y0, y1}] (a/b: Position entlang der Wand)
    const wall = (alongX, fixed, from, to, openings) => {
      const piece = (a, bb, y0, y1) => {
        if (bb - a < 0.02 || y1 - y0 < 0.02) return;
        const m = (a + bb) / 2, L = bb - a, cy = (y0 + y1) / 2, hh = y1 - y0;
        if (alongX) box(m, cy, fixed, L, hh, TH, st.wall); else box(fixed, cy, m, TH, hh, L, st.wall);
      };
      let cur = from;
      for (const o of openings.sort((p, q) => p.a - q.a)) {
        piece(cur, o.a, 0, H);
        piece(o.a, o.b, 0, o.y0);
        piece(o.a, o.b, o.y1, H);
        // Fenster-/Türrahmen (nur Optik)
        const m = (o.a + o.b) / 2;
        if (alongX) box(m, o.y1 + 0.06, fixed, o.b - o.a + 0.2, 0.12, TH + 0.08, st.trim, false);
        else box(fixed, o.y1 + 0.06, m, TH + 0.08, 0.12, o.b - o.a + 0.2, st.trim, false);
        cur = o.b;
      }
      piece(cur, to, 0, H);
    };
    const hw = W / 2, hd = D / 2;
    // vorn (+z): Tür links, Fenster rechts
    wall(true, hd - TH / 2, -hw, hw, [{ a: -2.3, b: -1.0, ...DOOR }, { a: 1.0, b: 2.4, ...WIN }]);
    // hinten (-z): zwei Fenster
    wall(true, -hd + TH / 2, -hw, hw, [{ a: -2.6, b: -1.4, ...WIN }, { a: 1.2, b: 2.4, ...WIN }]);
    // Seiten: je ein Fenster, die rechte Seite zusätzlich mit Hintertür
    wall(false, -hw + TH / 2, -hd + TH, hd - TH, [{ a: -0.7, b: 0.7, ...WIN }]);
    wall(false, hw - TH / 2, -hd + TH, hd - TH, [{ a: -1.9, b: -0.8, ...WIN }, { a: 0.6, b: 1.7, ...DOOR }]);
    // Boden mit Sockel (reicht ins Gelände), Decke
    box(0, -0.45, 0, W + 0.2, 0.9, D + 0.2, st.floor, false);
    box(0, H + 0.12, 0, W + 0.5, 0.24, D + 0.5, st.trim);
    if (st.gable) {
      // Satteldach über der Decke (Längsachse x)
      const ang = 0.5, half = (D + 0.9) / 2, len = half / Math.cos(ang);
      for (const sg of [-1, 1]) b.parts.push(P(new THREE.BoxGeometry(W + 0.9, 0.16, len), st.roof, [0, H + 0.24 + Math.sin(ang) * len / 2, sg * half / 2], [sg * ang, 0, 0]));
      const ry = H + 0.24 + Math.tan(ang) * half;
      for (const ex of [-W / 2 - 0.05, W / 2 + 0.05]) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([ex, H + 0.24, -half, ex, H + 0.24, half, ex, ry, 0, ex, H + 0.24, half, ex, H + 0.24, -half, ex, ry, 0], 3));
        g.computeVertexNormals();
        b.parts.push(P(g, st.wall));
      }
    } else {
      // Flachdach mit Brüstung
      box(0, H + 0.42, hd + 0.1, W + 0.5, 0.36, 0.2, st.wall, false);
      box(0, H + 0.42, -hd - 0.1, W + 0.5, 0.36, 0.2, st.wall, false);
      box(hw + 0.1, H + 0.42, 0, 0.2, 0.36, D + 0.5, st.wall, false);
      box(-hw - 0.1, H + 0.42, 0, 0.2, 0.36, D + 0.5, st.wall, false);
    }
    // Kisten und ein Tisch als niedrige Deckung drinnen
    box(-2.6, 0.45, -1.6, 1.1, 0.9, 0.9, 0x5d6236);
    box(-2.6, 0.35, -0.6, 0.9, 0.7, 0.8, 0x6b5a3a);
    box(1.6, 0.4, -1.0, 1.6, 0.08, 0.9, 0x6a5038, false);
    box(1.6, 0.18, -1.0, 1.4, 0.36, 0.7, 0x4e3c2a, false);
    placeParts(b.parts, x, fy, z, rot);
    return b;
  }

  build() {
    if (!this.list.length) return;
    const parts = [];
    for (const b of this.list) { parts.push(...b.parts); b.parts = null; }
    this.mesh = new THREE.Mesh(worldUV(merge(parts)), vcGrainMat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.scene.add(this.mesh);
  }

  // ------------------------------------------------------------ Abfragen
  near(x, z, r) { return this.list.filter((b) => dist2(b.x, b.z, x, z) < b.R + r); }

  // Punkt im Grundriss (plus Rand pad)?
  covers(x, z, pad = 0) {
    for (const b of this.list) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) > b.R + pad || Math.abs(dz) > b.R + pad) continue;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) < W / 2 + pad && Math.abs(lz) < D / 2 + pad) return true;
    }
    return false;
  }

  // Fußboden unter einem Punkt (im Grundriss), sonst null
  floorAt(x, z) {
    for (const b of this.list) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) > b.R || Math.abs(dz) > b.R) continue;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) < W / 2 + 0.1 && Math.abs(lz) < D / 2 + 0.1) return b.y;
    }
    return null;
  }

  inside(x, z) {
    for (const b of this.list) {
      const dx = x - b.x, dz = z - b.z;
      if (Math.abs(dx) > b.R || Math.abs(dz) > b.R) continue;
      const lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      if (Math.abs(lx) < W / 2 - TH && Math.abs(lz) < D / 2 - TH) return b;
    }
    return null;
  }

  // Soldat (Kreis, Radius r) aus Wänden und Kisten schieben; feet = Fußhöhe
  push(p, r = 0.35) {
    for (const b of this.list) {
      const dx = p.x - b.x, dz = p.z - b.z;
      if (Math.abs(dx) > b.R + r || Math.abs(dz) > b.R + r) continue;
      let lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c;
      for (const q of b.boxes) {
        if (q.y1 < p.y + 0.35 || q.y0 > p.y + 1.5) continue;   // Sturz über der Tür / Decke: kein Hindernis
        const ox = lx - q.lx, oz = lz - q.lz;
        const cx = Math.max(-q.hx, Math.min(q.hx, ox)), cz = Math.max(-q.hz, Math.min(q.hz, oz));
        const ex = ox - cx, ez = oz - cz, d2 = ex * ex + ez * ez;
        if (d2 >= r * r) continue;
        if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (r - d) / d; lx += ex * k; lz += ez * k; }
        else {
          // Mittelpunkt im Quader: auf kürzestem Weg hinaus
          const px = q.hx - Math.abs(ox) + r, pz = q.hz - Math.abs(oz) + r;
          if (px < pz) lx += Math.sign(ox || 1) * px; else lz += Math.sign(oz || 1) * pz;
        }
      }
      p.x = b.x + lx * b.c + lz * b.s;
      p.z = b.z - lx * b.s + lz * b.c;
    }
  }

  // Erster Treffer der Strecke a→b mit einer Wand (0..1) oder -1
  segHit(ax, ay, az, bx, by, bz) {
    let best = -1;
    const sx = bx - ax, sz = bz - az, L2 = sx * sx + sz * sz;
    for (const b of this.list) {
      // grob: Abstand Hausmitte zur Strecke
      const t0 = L2 > 0 ? Math.max(0, Math.min(1, ((b.x - ax) * sx + (b.z - az) * sz) / L2)) : 0;
      if (dist2(ax + sx * t0, az + sz * t0, b.x, b.z) > b.R) continue;
      const dx0 = ax - b.x, dz0 = az - b.z, dx1 = bx - b.x, dz1 = bz - b.z;
      const lx0 = dx0 * b.c - dz0 * b.s, lz0 = dx0 * b.s + dz0 * b.c;
      const lx1 = dx1 * b.c - dz1 * b.s, lz1 = dx1 * b.s + dz1 * b.c;
      const vx = lx1 - lx0, vy = by - ay, vz = lz1 - lz0;
      for (const q of b.boxes) {
        let tmin = 0, tmax = 1;
        const slab = (o, v, lo, hi) => {
          if (Math.abs(v) < 1e-9) return o >= lo && o <= hi;
          let t1 = (lo - o) / v, t2 = (hi - o) / v;
          if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
          tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
          return tmin <= tmax;
        };
        if (!slab(lx0, vx, q.lx - q.hx, q.lx + q.hx)) continue;
        if (!slab(lz0, vz, q.lz - q.hz, q.lz + q.hz)) continue;
        if (!slab(ay, vy, q.y0, q.y1)) continue;
        if (best < 0 || tmin < best) best = tmin;
      }
    }
    return best;
  }
  blocked(a, b) { return this.segHit(a.x, a.y, a.z, b.x, b.y, b.z) >= 0; }

  // Hubschrauber (Rotorkreis) gegen Haus
  heliHit(x, z, r, yBottom) {
    for (const b of this.list) if (dist2(b.x, b.z, x, z) < b.R * 0.8 + r && yBottom < b.y + H + (STYLE[T.id] && STYLE[T.id].gable ? 2.2 : 0.8)) return true;
    return false;
  }
}
