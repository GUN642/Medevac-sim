// Reale Luftfahrthindernisse für die Google-3D-Karte (Daten: OpenStreetMap über Overpass):
// Hochspannungsleitungen (Masten + durchhängende Leiterseile), Seilbahnen, Windräder, Sendemasten,
// Türme und Schornsteine. Die 3D-Kacheln zeigen Seile gar nicht und Masten nur als Klumpen –
// deshalb werden sie hier als eigene Modelle gezeichnet und für Kollision/Warnung ausgewertet.
import * as THREE from './lib/three.module.min.js';
import { P, merge, vcMat } from './models.js';
import { pylonParts, PYLON_ARMS } from './floodModels.js';
import { overpass } from './gmap.js';
import { HALF } from './config.js';
import { clamp } from './util.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (rt, rb, h, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const CELL = 250;          // Raster für die Kollisionssuche
const PYLON_H = 42;        // Höhe des Mastmodells (floodModels)
const WIND_YAW = 0.8;      // alle Windräder stehen gleich im Wind

// ------------------------------------------------------------------ Laden
// Leitungen und Punkt-Hindernisse getrennt abfragen (kleinere Abfragen laufen seltener in Zeitlimits);
// Ergebnis im Browser-Cache halten, damit der nächste Start am selben Ort nicht wieder warten muss
export async function fetchObstacles(lat, lon, half) {
  const key = `https://hotlz.local/osm-obst/v1/${lat.toFixed(3)}/${lon.toFixed(3)}/${Math.round(half / 1000)}`;
  let cache = null;
  try {
    cache = await caches.open('hotlz-osm');
    const hit = await cache.match(key);
    if (hit) return await hit.json();
  } catch (e) { cache = null; }
  const dLat = half / 111320, dLon = half / (111320 * Math.cos((lat * Math.PI) / 180));
  const bb = `${(lat - dLat).toFixed(5)},${(lon - dLon).toFixed(5)},${(lat + dLat).toFixed(5)},${(lon + dLon).toFixed(5)}`;
  const lines = await overpass(`[out:json][timeout:90];(way["power"="line"](${bb});way["aerialway"~"^(cable_car|gondola|chair_lift|mixed_lift|goods)$"](${bb}););out geom qt;`, 100000);
  let pts = [];
  try {
    pts = await overpass(`[out:json][timeout:60];(node["power"="generator"]["generator:source"="wind"](${bb});node["man_made"~"^(mast|tower|chimney)$"](${bb}););out qt;`, 70000);
  } catch (e) { console.warn('Hindernisse (Punkte)', e); }
  const els = lines.concat(pts);
  try { if (cache) await cache.put(key, new Response(JSON.stringify(els), { headers: { 'Content-Type': 'application/json' } })); } catch (e) { /* egal */ }
  return els;
}

const num = (v) => { const m = /[\d.]+/.exec(String(v || '')); return m ? parseFloat(m[0]) : NaN; };
const voltOf = (t) => Math.max(0, ...String(t.voltage || '').split(/[;,]/).map((v) => parseFloat(v) || 0));

// ------------------------------------------------------------------ Modelle
function pylonGeo() { return merge(pylonParts()); }
function windStaticGeo() {
  // normiert auf 100 m Nabenhöhe; Nabe vorne bei z = +4
  const p = [];
  for (let i = 0; i < 5; i++) {
    const y0 = i * 20, r0 = 2.6 - i * 0.22, r1 = r0 - 0.22;
    p.push(P(cyl(r1, r0, 20, 14), 0xe9ebe6, [0, y0 + 10, 0]));
  }
  p.push(P(box(3.6, 3.8, 12), 0xe4e6e1, [0, 101.6, -1.5]));
  p.push(P(new THREE.SphereGeometry(2, 10, 8), 0xe4e6e1, [0, 101.6, 4.2], [0, 0, 0], [1, 1, 1.3]));
  return merge(p);
}
function rotorGeo() {
  // drei Blätter in der x/y-Ebene, Radius 45 m (normiert)
  const p = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    const g = new THREE.BufferGeometry();
    // flaches, spitz zulaufendes Blatt
    const v = new Float32Array([-1.3, 1.5, 0, 1.6, 1.5, 0, 0.35, 45, 0, -1.3, 1.5, 0, 0.35, 45, 0, -0.35, 45, 0]);
    g.setAttribute('position', new THREE.BufferAttribute(v, 3));
    g.computeVertexNormals();
    const b = P(g, 0xeef0ec, [0, 0, 0], [0, 0, a]);
    p.push(b);
    // Rückseite
    const bb = b.clone();
    const pos = bb.attributes.position.array;
    for (let i = 0; i < pos.length; i += 9) { for (let j = 0; j < 3; j++) { const t = pos[i + 3 + j]; pos[i + 3 + j] = pos[i + 6 + j]; pos[i + 6 + j] = t; } }
    bb.computeVertexNormals();
    p.push(bb);
  }
  return merge(p);
}
function bandedGeo() {
  // Höhe 1, Radius 1 (per Instanz skaliert): rot/weiß gestreift
  const p = [];
  const n = 7;
  for (let i = 0; i < n; i++) p.push(P(cyl(1, 1, 1 / n, 10), i % 2 ? 0xeeeeea : 0xc8321e, [0, (i + 0.5) / n, 0]));
  return merge(p);
}
function concreteGeo() {
  const p = [P(cyl(0.7, 1, 0.82, 12), 0xb8b6ae, [0, 0.41, 0]), P(cyl(1.15, 1.15, 0.06, 12), 0xa8a69e, [0, 0.8, 0])];
  p.push(P(cyl(0.12, 0.2, 0.18, 6), 0xc8321e, [0, 0.91, 0]));
  return merge(p);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _m2 = new THREE.Matrix4();

export class Obstacles {
  constructor(world, elements) {
    this.w = world;
    this.lines = [];     // { kind, name, towers:[{x,z,y,H,s,rot}], spans:[{a,b,wires:[Float32Array]}], obj }
    this.points = [];    // { kind, x, z, y, H, r, hub, R }
    this.grid = new Map();
    this.group = new THREE.Group();
    this.parse(elements || []);
    for (const t of this.anchors()) t.y = this.groundAt(t.x, t.z, t.s ? 4 + 4 * t.s : t.kind === 'wind' ? 9 : (t.r || 3) + 4);
    for (const L of this.lines) this.layoutLine(L);
    this.buildMeshes();
    this.buildGrid();
  }

  *anchors() { for (const L of this.lines) yield* L.towers; yield* this.points; }

  parse(els) {
    const geo = this.w.geo, lim = HALF - 50;
    const inside = (q) => Math.abs(q.x) < lim && Math.abs(q.z) < lim;
    for (const e of els) {
      const t = e.tags || {};
      if (e.type === 'way' && e.geometry) {
        const power = t.power === 'line';
        if (!power && !t.aerialway) continue;
        const v = voltOf(t);
        const H = power ? (v >= 300000 ? 62 : v >= 200000 ? 52 : v >= 100000 ? 40 : v > 0 && v < 60000 ? 22 : 36) : 13;
        // zusammenhängende Abschnitte innerhalb der Karte, nahe Doppelpunkte weglassen
        let run = [];
        const flush = () => { if (run.length >= 2) this.lines.push({ kind: power ? 'power' : 'aerial', name: t.name || t.ref || '', volt: v, towers: run, spans: [] }); run = []; };
        for (const g of e.geometry) {
          if (!g) { flush(); continue; }
          const q = geo.toGame(g.lat, g.lon, 0);
          if (!inside(q)) { flush(); continue; }
          const last = run[run.length - 1];
          if (last && Math.hypot(q.x - last.x, q.z - last.z) < 25) continue;
          if (last && Math.hypot(q.x - last.x, q.z - last.z) > 1600) flush();
          run.push({ kind: 'tower', x: q.x, z: q.z, y: 0, H, s: H / PYLON_H, rot: 0, lvl: 0 });
        }
        flush();
      } else if (e.type === 'node') {
        const q = geo.toGame(e.lat, e.lon, 0);
        if (!inside(q)) continue;
        if (t.power === 'generator') {
          const hub = clamp(num(t['height:hub']) || (num(t.height) ? num(t.height) * 0.7 : 0) || 110, 40, 170);
          const R = clamp((num(t['rotor:diameter']) || hub * 0.9) / 2, 15, 85);
          this.points.push({ kind: 'wind', x: q.x, z: q.z, y: 0, hub, R, H: hub + R, r: 3.5, lvl: 0, phase: Math.random() * 6 });
        } else {
          const mm = t.man_made;
          const ht = num(t.height);
          const H = ht || (mm === 'chimney' ? 70 : mm === 'mast' ? 60 : /communication|radio|tv/.test(t['tower:type'] || '') ? 90 : 0);
          if (!H || H < 25) continue;   // Aussichtstürme, Kirchtürme o. Ä. ohne Höhe: stecken schon in den Kacheln
          const r = mm === 'chimney' ? clamp(H * 0.04, 2, 5) : mm === 'mast' ? 1.1 : clamp(H * 0.05, 3, 9);
          this.points.push({ kind: mm, x: q.x, z: q.z, y: 0, H, r, lvl: 0, name: t.name || '' });
        }
      }
    }
  }

  // Bodenhöhe ohne Mast/Bäume: kleinster Wert in einem Ring
  groundAt(x, z, r, G = null) {
    const w = this.w;
    const h = (px, pz) => (G ? w.sample(G, px, pz) : w.height(px, pz));
    let best = h(x, z);
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      for (const rr of [r * 0.6, r]) { const v = h(x + Math.cos(a) * rr, z + Math.sin(a) * rr); if (v === v && !(v >= best)) best = v; }
    }
    return best === best ? best : w.height(x, z);
  }

  // Masten ausrichten (Traversen quer zur Leitung) und Seile rechnen
  layoutLine(L) {
    const T = L.towers;
    for (let i = 0; i < T.length; i++) {
      const a = T[Math.max(0, i - 1)], b = T[Math.min(T.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      T[i].rot = Math.atan2(-dz / l, dx / l) + Math.PI / 2;
    }
    L.spans = [];
    for (let i = 0; i < T.length - 1; i++) L.spans.push(this.span(L, T[i], T[i + 1]));
  }
  arms(L, t) {
    if (L.kind === 'aerial') return [[-2.2, t.H], [2.2, t.H]];
    return PYLON_ARMS.map(([ax, ay]) => [ax * t.s, (ay - 1.4) * t.s]);
  }
  span(L, a, b) {
    const A = this.arms(L, a), B = this.arms(L, b);
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const sagK = L.kind === 'aerial' ? 0.02 : 0.032;
    const wires = [];
    for (let k = 0; k < A.length; k++) {
      const [ax, ay] = A[k], [bx, by] = B[k];
      const pa = [a.x + Math.cos(a.rot) * ax, a.y + ay, a.z - Math.sin(a.rot) * ax];
      // gleiche Seite am Nachbarmast (Masten können um 180° verdreht sein)
      let pb = [b.x + Math.cos(b.rot) * bx, b.y + by, b.z - Math.sin(b.rot) * bx];
      const pb2 = [b.x - Math.cos(b.rot) * bx, b.y + by, b.z + Math.sin(b.rot) * bx];
      if (Math.hypot(pb2[0] - pa[0], pb2[2] - pa[2]) < Math.hypot(pb[0] - pa[0], pb[2] - pa[2])) pb = pb2;
      const n = 10, f = new Float32Array((n + 1) * 3), sag = len * sagK;
      for (let j = 0; j <= n; j++) {
        const u = j / n;
        f[j * 3] = pa[0] + (pb[0] - pa[0]) * u;
        f[j * 3 + 1] = pa[1] + (pb[1] - pa[1]) * u - sag * 4 * u * (1 - u);
        f[j * 3 + 2] = pa[2] + (pb[2] - pa[2]) * u;
      }
      wires.push(f);
    }
    const xs = [a.x, b.x], zs = [a.z, b.z], m = 25;
    return { a, b, wires, bb: { minX: Math.min(...xs) - m, maxX: Math.max(...xs) + m, minZ: Math.min(...zs) - m, maxZ: Math.max(...zs) + m }, mx: (a.x + b.x) / 2, mz: (a.z + b.z) / 2 };
  }

  // ------------------------------------------------------------------ Darstellung
  buildMeshes() {
    const g = this.group;
    const towers = this.lines.filter((L) => L.kind === 'power').flatMap((L) => L.towers);
    const aerial = this.lines.filter((L) => L.kind === 'aerial').flatMap((L) => L.towers);
    if (towers.length) { this.pylons = new THREE.InstancedMesh(pylonGeo(), vcMat, towers.length); this.pylons.userData.list = towers; g.add(this.pylons); }
    if (aerial.length) {
      const geo = merge([P(cyl(0.35, 0.55, 1, 6), 0x9aa0a4, [0, 0.5, 0]), P(box(4.8, 0.06, 0.4), 0x9aa0a4, [0, 1, 0])]);
      this.apylons = new THREE.InstancedMesh(geo, vcMat, aerial.length); this.apylons.userData.list = aerial; g.add(this.apylons);
    }
    const wind = this.points.filter((p) => p.kind === 'wind');
    if (wind.length) {
      this.windS = new THREE.InstancedMesh(windStaticGeo(), vcMat, wind.length); this.windS.userData.list = wind; g.add(this.windS);
      this.windR = new THREE.InstancedMesh(rotorGeo(), vcMat, wind.length); this.windR.userData.list = wind; g.add(this.windR);
      this.windR.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    }
    const banded = this.points.filter((p) => p.kind === 'mast' || p.kind === 'chimney');
    if (banded.length) { this.banded = new THREE.InstancedMesh(bandedGeo(), vcMat, banded.length); this.banded.userData.list = banded; g.add(this.banded); }
    const conc = this.points.filter((p) => p.kind === 'tower');
    if (conc.length) { this.conc = new THREE.InstancedMesh(concreteGeo(), vcMat, conc.length); this.conc.userData.list = conc; g.add(this.conc); }
    // Leiterseile: dünne Linien (immer mindestens 1 Pixel sichtbar), in der Nähe zusätzlich als Röhren
    this.wireMat = new THREE.LineBasicMaterial({ color: 0x1c1d1e, transparent: true, opacity: 0.85 });
    for (const L of this.lines) { L.obj = new THREE.LineSegments(this.lineGeo(L), this.wireMat); L.obj.frustumCulled = true; g.add(L.obj); }
    // Hindernisbefeuerung (rot, blinkt nachts)
    const lit = this.points.filter((p) => p.H >= 80 || p.kind === 'wind');
    if (lit.length) {
      const pos = new Float32Array(lit.length * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      this.lightMat = new THREE.PointsMaterial({ color: 0xff2a14, size: 5, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false });
      this.lights = new THREE.Points(geo, this.lightMat);
      this.lights.userData.list = lit;
      this.lights.frustumCulled = false;
      g.add(this.lights);
    }
    this.updateInstances();
  }
  lineGeo(L) {
    let n = 0;
    for (const s of L.spans) for (const f of s.wires) n += f.length / 3 - 1;
    const pos = new Float32Array(n * 6);
    let o = 0;
    for (const s of L.spans) for (const f of s.wires) for (let j = 0; j < f.length / 3 - 1; j++) { pos.set(f.subarray(j * 3, j * 3 + 6), o); o += 6; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.computeBoundingSphere();
    return g;
  }
  updateInstances() {
    const set = (mesh, f) => {
      if (!mesh) return;
      mesh.userData.list.forEach((t, i) => { f(t); mesh.setMatrixAt(i, _m); });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    };
    set(this.pylons, (t) => _m.compose(_p.set(t.x, t.y - 0.3, t.z), _q.setFromEuler(_e.set(0, t.rot, 0)), _s.setScalar(t.s)));
    set(this.apylons, (t) => _m.compose(_p.set(t.x, t.y - 0.2, t.z), _q.setFromEuler(_e.set(0, t.rot, 0)), _s.set(1, t.H, 1)));
    set(this.windS, (t) => _m.compose(_p.set(t.x, t.y - 0.5, t.z), _q.setFromEuler(_e.set(0, WIND_YAW, 0)), _s.setScalar(t.hub / 100)));
    set(this.banded, (t) => _m.compose(_p.set(t.x, t.y - 0.5, t.z), _q.identity(), _s.set(t.r, t.H, t.r)));
    set(this.conc, (t) => _m.compose(_p.set(t.x, t.y - 0.5, t.z), _q.identity(), _s.set(t.r, t.H, t.r)));
    if (this.lights) {
      const a = this.lights.geometry.attributes.position;
      this.lights.userData.list.forEach((t, i) => a.setXYZ(i, t.x, t.y + (t.kind === 'wind' ? t.hub + 4 : t.H + 1), t.z));
      a.needsUpdate = true;
    }
    this.spinRotors(0);
  }
  spinRotors(t) {
    const m = this.windR;
    if (!m) return;
    const yawQ = _q.setFromEuler(_e.set(0, WIND_YAW, 0)).clone();
    m.userData.list.forEach((w, i) => {
      const s = w.hub / 100;
      _m.compose(_p.set(w.x, w.y + w.hub + 1.6 * s - 0.5, w.z), yawQ, _s.setScalar(1));
      _m2.makeTranslation(0, 0, 6.5 * s);
      _m.multiply(_m2);
      _m2.makeRotationZ(w.phase + t * 1.35 * (60 / w.R) * 0.5);
      _m.multiply(_m2);
      _m2.makeScale(w.R / 45, w.R / 45, w.R / 45);
      _m.multiply(_m2);
      m.setMatrixAt(i, _m);
    });
    m.instanceMatrix.needsUpdate = true;
    if (!t) m.computeBoundingSphere();
  }

  // Seile in der Nähe als Röhren (sieht man aus der Nähe deutlich besser)
  buildNearTubes(cx, cz) {
    if (this.tubes) { this.group.remove(this.tubes); this.tubes.geometry.dispose(); this.tubes = null; }
    const parts = [];
    for (const L of this.lines) for (const s of L.spans) {
      if (Math.hypot(s.mx - cx, s.mz - cz) > 1400) continue;
      for (let k = 0; k < s.wires.length; k++) {
        const f = s.wires[k], pts = [];
        for (let j = 0; j < f.length; j += 3) pts.push(new THREE.Vector3(f[j], f[j + 1], f[j + 2]));
        const top = L.kind === 'power' && k === s.wires.length - 1;
        parts.push(P(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, L.kind === 'aerial' ? 0.1 : top ? 0.07 : 0.12, 4, false), 0x2a2b2c));
      }
    }
    if (!parts.length) return;
    this.tubes = new THREE.Mesh(merge(parts), vcMat);
    this.group.add(this.tubes);
  }

  // ------------------------------------------------------------------ Kollision
  buildGrid() {
    const G = this.grid;
    G.clear();
    const add = (minX, maxX, minZ, maxZ, item) => {
      for (let i = Math.floor(minX / CELL); i <= Math.floor(maxX / CELL); i++) for (let j = Math.floor(minZ / CELL); j <= Math.floor(maxZ / CELL); j++) {
        const k = i * 100003 + j;
        let a = G.get(k);
        if (!a) G.set(k, (a = []));
        a.push(item);
      }
    };
    for (const L of this.lines) for (const s of L.spans) add(s.bb.minX, s.bb.maxX, s.bb.minZ, s.bb.maxZ, s);
    for (const p of this.points) { const r = p.kind === 'wind' ? p.R + 5 : p.r + 5; add(p.x - r, p.x + r, p.z - r, p.z + r, p); }
    for (const L of this.lines) for (const t of L.towers) add(t.x - 10, t.x + 10, t.z - 10, t.z + 10, t);
  }
  near(x, z, d) {
    const out = new Set();
    for (let i = Math.floor((x - d) / CELL); i <= Math.floor((x + d) / CELL); i++) for (let j = Math.floor((z - d) / CELL); j <= Math.floor((z + d) / CELL); j++) {
      const a = this.grid.get(i * 100003 + j);
      if (a) for (const it of a) out.add(it);
    }
    return out;
  }
  // kleinster Abstand zu einem Seil (3D)
  wireDistance(p, maxD = 200) {
    let best = 1e9;
    for (const it of this.near(p.x, p.z, maxD)) {
      if (!it.wires) continue;
      const b = it.bb;
      if (p.x < b.minX - maxD || p.x > b.maxX + maxD || p.z < b.minZ - maxD || p.z > b.maxZ + maxD) continue;
      for (const f of it.wires) for (let j = 0; j < f.length - 3; j += 3) {
        const ax = f[j], ay = f[j + 1], az = f[j + 2], dx = f[j + 3] - ax, dy = f[j + 4] - ay, dz = f[j + 5] - az;
        const l2 = dx * dx + dy * dy + dz * dz || 1;
        const t = clamp(((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / l2, 0, 1);
        const d = Math.hypot(ax + dx * t - p.x, ay + dy * t - p.y, az + dz * t - p.z);
        if (d < best) best = d;
      }
    }
    return best;
  }
  // Abstand zu Masten, Windrädern, Türmen (3D, grob); liefert { d, what }
  pointDistance(p, maxD = 200) {
    let best = 1e9, what = null;
    for (const it of this.near(p.x, p.z, maxD)) {
      if (it.wires) continue;
      const hd = Math.hypot(p.x - it.x, p.z - it.z);
      let d;
      if (it.kind === 'wind') {
        // Turm
        const dyT = Math.max(0, p.y - (it.y + it.hub));
        d = Math.hypot(Math.max(0, hd - 3), dyT);
        // Rotorscheibe (senkrecht, quer zur Windrichtung)
        const nx = Math.sin(WIND_YAW), nz = Math.cos(WIND_YAW);
        const hx = it.x + nx * 6.5 * (it.hub / 100), hz = it.z + nz * 6.5 * (it.hub / 100), hy = it.y + it.hub;
        const rx = p.x - hx, ry = p.y - hy, rz = p.z - hz;
        const ax = rx * nx + rz * nz;
        const rad = Math.hypot(rx - ax * nx, ry, rz - ax * nz);
        d = Math.min(d, Math.hypot(Math.max(0, Math.abs(ax) - 2), Math.max(0, rad - it.R)));
      } else {
        const r = it.kind === 'tower' && it.s ? 2.5 + 2.6 * it.s : it.r;
        d = Math.hypot(Math.max(0, hd - r), Math.max(0, p.y - (it.y + it.H)));
      }
      if (d < best) { best = d; what = it.kind; }
    }
    return { d: best, what };
  }
  // waagerechter Abstand zum nächsten Seil/Hindernis (für die Landezonensuche)
  clearance(x, z, maxD = 120) {
    let best = 1e9;
    for (const it of this.near(x, z, maxD)) {
      if (it.wires) {
        for (const f of it.wires) for (let j = 0; j < f.length - 3; j += 3) {
          const ax = f[j], az = f[j + 2], dx = f[j + 3] - ax, dz = f[j + 5] - az, l2 = dx * dx + dz * dz || 1;
          const t = clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1);
          best = Math.min(best, Math.hypot(ax + dx * t - x, az + dz * t - z));
        }
      } else best = Math.min(best, Math.hypot(x - it.x, z - it.z) - (it.kind === 'wind' ? it.R : it.r || 6));
    }
    return best;
  }

  // ------------------------------------------------------------------ Laufzeit
  // Feineres Höhenraster da (Nahfeld): Masten und Windräder genau auf den Boden setzen
  reground(G) {
    const x0 = G.x0 + 20, z0 = G.z0 + 20, x1 = G.x0 + G.S - 20, z1 = G.z0 + G.S - 20;
    const dirty = new Set();
    let pts = false;
    for (const L of this.lines) for (const t of L.towers) {
      if (t.lvl >= 2 || t.x < x0 || t.x > x1 || t.z < z0 || t.z > z1) continue;
      const y = this.groundAt(t.x, t.z, 4 + 4 * t.s, G);
      if (y === y && Math.abs(y - t.y) > 0.3) { t.y = y; dirty.add(L); }
      t.lvl = 2;
    }
    for (const p of this.points) {
      if (p.lvl >= 2 || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      const y = this.groundAt(p.x, p.z, p.kind === 'wind' ? 9 : (p.r || 3) + 4, G);
      if (y === y && Math.abs(y - p.y) > 0.3) { p.y = y; pts = true; }
      p.lvl = 2;
    }
    if (!dirty.size && !pts) return;
    for (const L of dirty) {
      this.layoutLine(L);
      L.obj.geometry.dispose();
      L.obj.geometry = this.lineGeo(L);
    }
    this.updateInstances();
    this.buildGrid();
    this.tubesAt = null;   // Röhren neu bauen
  }

  update(dt, t, camera, night) {
    this.spinRotors(t);
    const p = camera.position;
    if (!this.tubesAt || Math.hypot(p.x - this.tubesAt.x, p.z - this.tubesAt.z) > 450) {
      this.tubesAt = { x: p.x, z: p.z };
      this.buildNearTubes(p.x, p.z);
    }
    if (this.lightMat) {
      const on = (t % 1.5) < 0.9;   // „Feuer W rot“: 1 s an, 0,5 s aus
      this.lightMat.opacity = night * (on ? 1 : 0.08);
      this.lights.visible = night > 0.02;
    }
  }

  // Lagekarte/Minikarte: Leitungen und Hindernisse einzeichnen
  drawMap(c, toS, k, size) {
    const inView = (x, y, m = 20) => x > -m && y > -m && x < size + m && y < size + m;
    c.save();
    c.lineCap = 'round';
    for (const L of this.lines) {
      c.strokeStyle = L.kind === 'power' ? 'rgba(255,176,46,0.95)' : 'rgba(200,210,255,0.95)';
      c.lineWidth = L.kind === 'power' && L.volt >= 200000 ? 2.2 : 1.5;
      c.beginPath();
      L.towers.forEach((t, i) => { const [x, y] = toS(t.x, t.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); });
      c.stroke();
      if (k > 0.04) {
        c.fillStyle = c.strokeStyle;
        for (const t of L.towers) { const [x, y] = toS(t.x, t.z); if (inView(x, y)) c.fillRect(x - 2, y - 2, 4, 4); }
      }
    }
    for (const p of this.points) {
      const [x, y] = toS(p.x, p.z);
      if (!inView(x, y)) continue;
      if (p.kind === 'wind') {
        c.strokeStyle = '#fff'; c.lineWidth = 1.5;
        c.beginPath();
        for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 - Math.PI / 2; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); }
        c.stroke();
      } else {
        c.fillStyle = p.kind === 'tower' ? '#ddd' : '#ff5a3c';
        c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x + 4, y + 3); c.lineTo(x - 4, y + 3); c.closePath(); c.fill();
      }
    }
    c.restore();
  }
}
