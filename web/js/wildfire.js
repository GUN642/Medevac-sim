// Waldbrand (Sardinien): mehrere Feuerfronten wandern mit dem Wind auf Dörfer zu. Jeder Transporthubschrauber hat einen
// eigenen Löschbehälter. Ein Abwurf schwächt eine Front und hält sie kurz auf; wer zu spät kommt, verliert Haus um Haus.
// Der Host rechnet, Mitspieler bekommen Lage der Fronten und Behälter mit jedem Schnappschuss (net / applyNet).
import * as THREE from './lib/three.module.min.js';
import { T } from './theme.js';
import { rand, clamp, bearing, dirName, fmtDist, fmtBearing, dist2 } from './util.js';
import { HALF } from './config.js';
import { SlingLoad, ROPE, SLING_MASS } from './sling.js';
import { gableGeo } from './floodModels.js';
import { tr } from './i18n.js';

const NAMES = ['A', 'B', 'C'];
export const HOUSES = 6;      // so viele Häuser, dann ist das Dorf verloren
const EDGE = 85;              // ab hier (m bis Dorfmitte) brennen Häuser
const STOP = 45;              // näher rückt die Front nicht heran
const HOUSE_T = 32;           // s je Haus
const DROP_R = 45;            // Trefferradius eines Abwurfs
const FILL_T = 2.2;
const burntMat = new THREE.MeshLambertMaterial({ color: 0x1c1816 });

// Kriegsschauplätze: kein Löschen (dort fliegt man keine Löscheinsätze). Eintrag je Karte schaltet den Auftrag frei.
const FIRE_TXT = {
  sardinia: {
    title: 'WALDBRAND – LÖSCHEINSATZ', unit: 'Corpo Forestale, Einsatzleitung (COP)',
    what: (n) => rand.pick([
      `Die Macchia brennt an ${n} Stellen – der Wind treibt das Feuer auf die Dörfer zu`,
      `Waldbrand mit ${n} Feuerfronten – die Bodentrupps kommen nicht heran`,
      `Pinienwald und Weiden stehen in Flammen, ${n} Fronten laufen auf Häuser zu`,
    ]),
  },
};

const transports = (g) => g.helis.filter((h) => h.spec.capacity > 0);
const alive = (F) => F.fronts.filter((f) => f.hp > 0);
const vilOf = (w, f) => w.villages[f.v];
const toVillage = (w, f) => { const v = vilOf(w, f); return dist2(f.x, f.z, v.x, v.z); };
// Häuser in der Reihenfolge, in der die Front sie erreicht
function housesOf(w, f) {
  const v = vilOf(w, f);
  return (v.houses || []).slice().sort((a, b) => dist2(a.x, a.z, f.sx, f.sz) - dist2(b.x, b.z, f.sx, f.sz)).slice(0, HOUSES);
}
const maxHouses = (w, f) => Math.max(1, Math.min(HOUSES, (vilOf(w, f).houses || []).length || HOUSES));

// nächste Wasserstelle, an der ein Behälter eintauchen kann
function nearestWater(w, x, z, maxR = 2400) {
  for (let r = 40; r <= maxR; r += 40) {
    const n = Math.max(12, Math.round(r / 12));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Math.abs(px) > HALF - 150 || Math.abs(pz) > HALF - 150 || w.height(px, pz) > -1.3) continue;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) { const b = (k / 8) * Math.PI * 2; if (w.height(px + Math.cos(b) * 22, pz + Math.sin(b) * 22) > -0.7) ok = false; }
      if (ok) return { x: px, z: pz };
    }
  }
  return null;
}

// Tempo einer Front (m/s): starke Fronten und Wind (Mistral) machen sie schneller
function speed(M, f) {
  const ws = M.game.weatherSys, gust = ws && ws.cur ? ws.cur.gust || 0 : 0;
  return 0.75 * (0.55 + 0.2 * f.hp) * (1 + 0.55 * gust);
}

export const fire = {
  can(M) {
    const g = M.game, w = g.world;
    const nh = transports(g).length;
    if (!FIRE_TXT[T.id] || !nh) return null;
    const want = M.campForce && M.campForce.fronts ? Math.max(M.campForce.fronts, nh > 1 ? 3 : 2) : nh > 1 ? 3 : 2;
    const path = (v, dx, dz, d) => {
      for (let s = 0; s <= d; s += 35) {
        const x = v.x - dx * s, z = v.z - dz * s;
        if (Math.abs(x) > HALF - 250 || Math.abs(z) > HALF - 250 || w.height(x, z) < 1.5) return false;
      }
      return dist2(v.x - dx * d, v.z - dz * d, w.fob.x, w.fob.z) > 450;
    };
    let best = null;
    for (let k = 0; k < 40 && !(best && best.fronts.length >= want); k++) {
      // Mistral: aus Nordwest, mit etwas Streuung
      const a = Math.PI / 4 + rand.range(-0.6, 0.6), dx = Math.cos(a), dz = Math.sin(a);
      const list = [];
      const vils = w.villages.map((v, i) => ({ v, i })).filter((o) => !M.fireSeen || k > 20 || !M.fireSeen.includes(o.i)).sort(() => rand() - 0.5);
      for (const { v, i } of vils) {
        if (list.length >= want) break;
        if (list.length && dist2(v.x, v.z, list[0].vx, list[0].vz) > 3000) continue;
        const d = 380 + list.length * 110 + rand() * 90;
        if (!path(v, dx, dz, d)) continue;
        const x = v.x - dx * d, z = v.z - dz * d;
        const water = nearestWater(w, x, z);
        if (water) list.push({ v: i, vx: v.x, vz: v.z, x, z, water });
      }
      if (!best || list.length > best.fronts.length) best = { fronts: list, wind: [dx, dz] };
    }
    return best && best.fronts.length ? best : null;
  },

  gen(M, m, plan) {
    const g = M.game, w = g.world, tx = FIRE_TXT[T.id];
    const pad = w.fob.pads.troop;
    m.title = tx.title;
    m.unit = tx.unit;
    m.from = M.fobPoint(pad);
    const p0 = plan.fronts[0];
    M.fireSeen = plan.fronts.map((f) => f.v);
    m.waters = plan.fronts.map((f) => ({ x: f.water.x, z: f.water.z, kind: w.waterKind ? w.waterKind(f.water.x, f.water.z) : 'Fluss/See' }));
    m.fire = {
      wind: plan.wind, drops: 0,
      fronts: plan.fronts.map((f, i) => {
        const hp = i === 0 ? 2 : 3;
        // erst loslaufen, wenn der Hubschrauber da sein kann
        const hold = 45 + dist2(w.fob.x, w.fob.z, f.x, f.z) / 40;
        return { n: NAMES[i], v: f.v, x: Math.round(f.x), z: Math.round(f.z), sx: Math.round(f.x), sz: Math.round(f.z), hp, max: hp, hold, growT: 170 + i * 30, burnT: 0, lost: 0, gone: false };
      }),
    };
    m.to = { name: `Front ${m.fire.fronts[0].n}`, short: `Front ${m.fire.fronts[0].n}`, x: p0.x, z: p0.z, y: w.height(p0.x, p0.z), kind: 'fire', radius: 40 };
    m.fireWhat = tx.what(m.fire.fronts.length);
    m.count = 1;
    m.noSmoke = true;
    m.hot = false; m.hotAt = null;
    m.buckets = [];
    for (let i = 0; i < Math.min(3, transports(g).length); i++) m.buckets.push(this.newBucket(M, i));
  },

  newBucket(M, i) {
    const P = M.game.world.fob.pads, pad = [P.troop, P.h2, P.pol][i] || P.troop;
    return { kind: 'bucket', pad: pad.name, x: pad.x + 8, z: pad.z + 6, att: false, hookT: 0, relT: 0, dmg: 0, heli: -1, full: false, fillT: 0, wait: 0 };
  },

  describe(M, m, rows) {
    const w = M.game.world, F = m.fire, W = F.wind;
    rows.push(['Auftrag', 'Brandbekämpfung aus der Luft mit Außenlastbehälter („Bambi Bucket“)']);
    rows.push(['Lage', m.fireWhat, 'hot']);
    rows.push(['Wind', `aus ${dirName(bearing(W[0], W[1], 0, 0))} – die Fronten laufen nach ${dirName(bearing(0, 0, W[0], W[1]))}`]);
    for (const f of F.fronts) rows.push([`Front ${f.n}`, `${Math.round(toVillage(w, f) / 10) * 10} m vor ${vilOf(w, f).name} · Stärke ${f.hp} · Planquadrat ${w.gridRef(f.x, f.z)}`, 'hot']);
    rows.push(['Wasserentnahme', m.waters.map((q) => `${tr(q.kind)} ${w.gridRef(q.x, q.z)}`).filter((x, i, a) => a.indexOf(x) === i).join(' · ')]);
    rows.push(['Ablauf', `Behälter an Pad ${m.buckets.map((b) => b.pad).join(', ')} anschlagen, im Wasser füllen, unter 50 m über der Front öffnet er von selbst. Jeder Abwurf schwächt die Front und hält sie auf.`]);
    rows.push(['Hinweis', 'Sie entscheiden, welche Front zuerst dran ist – erreicht das Feuer ein Dorf, brennt Haus um Haus']);
    return `„${M.game.callsign}, hier ${m.unit}. ${m.fireWhat}. Wir brauchen Löschwasser aus der Luft – entscheiden Sie selbst, wo zuerst.“`;
  },

  accept(M, m) {
    m.buckets.forEach((_, i) => this.load(M, m, i));
    this.sync(M, m);
  },

  // Last-Objekt eines Behälters (wird bei Bedarf angelegt, auch bei Mitspielern)
  load(M, m, i) {
    const slings = M.slings || (M.slings = new Map()), key = m.id + '#' + i;
    let L = slings.get(key);
    if (!L) {
      const S = m.buckets[i], w = M.game.world;
      L = new SlingLoad(M.game.scene, 'bucket', S.x, Math.max(w.height(S.x, S.z), 0), S.z, M.slingRef());
      slings.set(key, L);
    }
    return L;
  },
  setMass(S, L) { L.mass = L.baseMass * (S.full ? SLING_MASS.bucketFull / SLING_MASS.bucket : 1); },

  // Behälter eines Hubschraubers: angehängter, sonst der nächste freie
  bucketOf(M, h, m) {
    let k = m.buckets.findIndex((S) => S.att && S.heli === h.index);
    if (k < 0) {
      let bd = 1e9;
      m.buckets.forEach((S, i) => { if (S.att || S.wait > 0) return; const L = this.load(M, m, i), d = dist2(h.pos.x, h.pos.z, L.pos.x, L.pos.z); if (d < bd) { bd = d; k = i; } });
    }
    return k < 0 ? null : { S: m.buckets[k], L: this.load(M, m, k), i: k };
  },

  // Empfohlene Front: die, über der man schon ist, sonst die dringendste (zweiter Hubschrauber: die nächstdringende)
  frontFor(M, h, m) {
    const w = M.game.world, L = alive(m.fire);
    if (!L.length) return null;
    const near = L.filter((f) => dist2(h.pos.x, h.pos.z, f.x, f.z) < 350).sort((a, b) => dist2(h.pos.x, h.pos.z, a.x, a.z) - dist2(h.pos.x, h.pos.z, b.x, b.z))[0];
    if (near) return near;
    const eta = (f) => Math.max(0, toVillage(w, f) - EDGE) / speed(M, f) + Math.max(0, f.hold);
    const s = L.sort((a, b) => eta(a) - eta(b));
    return s[Math.min(s.length - 1, transports(M.game).indexOf(h) > 0 ? 1 : 0)];
  },

  // ------------------------------------------------------------ Darstellung (Host und Mitspieler)
  sync(M, m) {
    const g = M.game, e = g.effects, F = m.fire, w = g.world;
    if (!F || !F.fronts) return;
    const X = m.fireEm || (m.fireEm = { fr: [], houses: {} });
    const add = (o) => { e.addEmitter(o); m.emitters.push(o); return o; };
    const del = (o) => { e.removeEmitter(o); const i = m.emitters.indexOf(o); if (i >= 0) m.emitters.splice(i, 1); };
    const gy = (x, z) => Math.max(0, w.height(x, z));
    const [wx, wz] = F.wind;
    F.fronts.forEach((f, i) => {
      const R = X.fr[i] || (X.fr[i] = { fl: [], col: null, tail: null });
      const want = f.hp > 0 ? 2 + f.hp : 0;
      while (R.fl.length < want) R.fl.push(add({ type: 'fire', x: f.x, y: 0, z: f.z, rate: 7, acc: 0, size: [3.5, 20], life: 8, rise: 6, alpha: 0.55 }));
      while (R.fl.length > want) del(R.fl.pop());
      if (want && !R.col) {
        R.col = add({ type: 'smoke', x: f.x, y: 0, z: f.z, c: [0.42, 0.38, 0.33], rate: 3.5, acc: 0, size: [14, 85], life: 24, rise: 9, alpha: 0.6 });
        R.tail = add({ type: 'smoke', x: f.x, y: 0, z: f.z, c: [0.5, 0.48, 0.45], rate: 3, acc: 0, size: [5, 24], life: 9, rise: 2.2, alpha: 0.35 });
      } else if (!want && R.col) { del(R.col); del(R.tail); R.col = R.tail = null; }
      // Flammenlinie quer zum Wind, in der Mitte vorausgewölbt
      R.fl.forEach((o, k) => {
        const s = (k - (R.fl.length - 1) / 2) * 15, bow = -Math.abs(s) * 0.35 + ((k * 37) % 5);
        o.x = f.x - wz * s + wx * bow; o.z = f.z + wx * s + wz * bow; o.y = gy(o.x, o.z);
      });
      if (R.col) { R.col.x = f.x; R.col.z = f.z; R.col.y = gy(f.x, f.z) + 6; R.tail.x = f.x - wx * 28; R.tail.z = f.z - wz * 28; R.tail.y = gy(R.tail.x, R.tail.z); }
      // brennende und ausgebrannte Häuser
      if (f.lost > 0) {
        const hs = housesOf(w, f);
        for (let k = 0; k < Math.min(f.lost, hs.length); k++) {
          const key = i + ':' + k, h = hs[k];
          if (!X.houses[key]) {
            const mesh = this.burntHouse(h);
            g.scene.add(mesh);
            X.houses[key] = { t: g.time, mesh, em: add({ type: 'fire', x: h.x, y: h.g + h.eave * 0.8, z: h.z, rate: 7, acc: 0, size: [3, 18], life: 8, rise: 6, alpha: 0.6 }) };
          }
          const H = X.houses[key];
          if (H.em && g.time - H.t > 75) { del(H.em); H.em = null; add({ type: 'smoke', x: h.x, y: h.g + 2, z: h.z, c: [0.2, 0.19, 0.18], rate: 1.6, acc: 0, size: [2, 16], life: 9, rise: 3, alpha: 0.45 }); }
        }
      }
    });
  },

  // Verkohlte Hülle über dem Haus
  burntHouse(h) {
    const grp = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.5, h.eave, h.d + 0.5), burntMat);
    wall.position.y = h.eave / 2;
    const roof = new THREE.Mesh(gableGeo(h.w + 1.1, h.ridge - h.eave + 0.25, h.d + 1.1), burntMat);
    roof.position.y = h.eave;
    grp.add(wall, roof);
    grp.position.set(h.x, h.g - 0.15, h.z);
    grp.rotation.y = h.rot;
    return grp;
  },

  cleanup(M, m) {
    const X = m.fireEm;
    if (!X || !X.houses) return;
    for (const k in X.houses) { const o = X.houses[k].mesh; M.game.scene.remove(o); o.children.forEach((c) => c.geometry.dispose()); }
    X.houses = {};
  },

  // ------------------------------------------------------------ Wegpunkte
  target(M, m, h) { return m.buckets.some((S) => S.att && (!h || S.heli === h.index)) ? 'to' : 'from'; },

  waypoint(M, h, m) {
    const w = M.game.world, f = this.frontFor(M, h, m);
    if (M.phase === 'briefing') return f ? { x: f.x, z: f.z, y: Math.max(0, w.height(f.x, f.z)), label: `Front ${f.n}`, radius: DROP_R } : null;
    if (h.spec.capacity === 0) return null;
    const B = this.bucketOf(M, h, m);
    if (!B || !f) return null;
    const { S, L } = B;
    if (!S.att) return { x: L.pos.x, z: L.pos.z, y: L.pos.y, label: 'Löschbehälter', radius: 8, winch: true, hoverY: L.pos.y + L.top + 11 };
    if (!S.full) { const q = this.waterFor(m, h, f); return { x: q.x, z: q.z, y: 0, label: 'Wasser', radius: 30, winch: true, hoverY: ROPE + L.top - 1 }; }
    const gy = Math.max(0, w.height(f.x, f.z));
    return { x: f.x, z: f.z, y: gy, label: `Front ${f.n}`, radius: DROP_R, winch: true, hoverY: gy + ROPE + L.top + 15 };
  },
  // kürzester Weg Hubschrauber → Wasser → Front
  waterFor(m, h, f) {
    return m.waters.reduce((a, q) => { const d = dist2(h.pos.x, h.pos.z, q.x, q.z) + dist2(q.x, q.z, f.x, f.z); return !a || d < a.d ? { q, d } : a; }, null).q;
  },

  // ------------------------------------------------------------ Ablauf (Host / Einzelspieler)
  update(M, dt) {
    const g = M.game, m = M.current, w = g.world;
    const nb = Math.min(3, transports(g).length);
    while (m.buckets.length < nb) { m.buckets.push(this.newBucket(M, m.buckets.length)); this.load(M, m, m.buckets.length - 1); g.radio(`Einsatzleitung: Weiterer Löschbehälter steht an Pad ${m.buckets[m.buckets.length - 1].pad} bereit.`, 'Einsatzleitung'); M.changed(); }
    m.buckets.forEach((S, i) => { if (M.phase === 'active') this.updateBucket(M, m, S, this.load(M, m, i), i, dt); });
    if (M.phase !== 'active') return true;
    this.updateFronts(M, m, dt);
    if (M.phase !== 'active') return true;
    this.sync(M, m);
    const left = alive(m.fire).length;
    if (!left) {
      if (m.fire.fronts.every((f) => f.gone)) { this.fail(M, m); return true; }
      g.radio(`Einsatzleitung: Alle Fronten sind aus! Großartige Arbeit, ${g.callsign}!`, 'Einsatzleitung');
      for (const h of g.helis) h.extMass = 0;
      m.buckets.forEach((S, i) => { S.att = false; this.load(M, m, i).update(0, null, w); });
      M.complete();
    }
    return true;
  },

  updateFronts(M, m, dt) {
    const g = M.game, F = m.fire, w = g.world, [wx, wz] = F.wind;
    const ws = g.weatherSys, gust = ws && ws.cur ? ws.cur.gust || 0 : 0;
    if (gust > 0.7 && !F.mistral) { F.mistral = true; g.radio(`Einsatzleitung: Der Mistral frischt auf – die Fronten laufen jetzt deutlich schneller!`, 'Einsatzleitung', true); }
    if (gust < 0.3) F.mistral = false;
    for (const f of F.fronts) {
      if (f.hp <= 0) continue;
      const v = vilOf(w, f);
      f.growT -= dt;
      if (f.growT <= 0) {
        f.growT = 150;
        if (f.hp < Math.min(4, f.max + 1)) { f.hp++; g.radio(`Einsatzleitung: Front ${f.n} wird stärker!`, 'Einsatzleitung', true); M.changed(); }
      }
      if (f.hold > 0) f.hold -= dt;
      const d = toVillage(w, f);
      if (d > STOP && f.hold <= 0) {
        const s = speed(M, f) * dt;
        f.x += wx * s; f.z += wz * s;
      }
      if (d < EDGE + 90 && !f.warned) { f.warned = true; g.radio(`Einsatzleitung: Front ${f.n} steht kurz vor ${v.name}! Die Häuser sind in Gefahr!`, 'Einsatzleitung', true); }
      if (d < EDGE) {
        if (f.hold <= 0) f.burnT += dt;
        if (f.burnT > HOUSE_T || (!f.lost && f.burnT > 4)) {
          f.burnT = 0; f.lost++;
          const n = maxHouses(w, f);
          if (f.lost >= n) {
            f.gone = true; f.hp = 0;
            g.radio(`Einsatzleitung: ${v.name} ist verloren – alle Bewohner sind evakuiert.${alive(F).length ? ' Halten Sie die anderen Fronten auf!' : ''}`, 'Einsatzleitung', true);
          } else g.radio(f.lost === 1 ? `Einsatzleitung: In ${v.name} brennt das erste Haus!` : `Einsatzleitung: In ${v.name} brennt ein weiteres Haus – ${f.lost} von ${n}!`, 'Einsatzleitung', true);
          M.changed();
        }
      }
    }
    // m.to folgt der dringendsten Front (Funk, Ergebnis)
    const f = this.frontFor(M, g.heli, m);
    if (f) { m.to.x = f.x; m.to.z = f.z; m.to.name = m.to.short = `Front ${f.n}`; }
  },

  fail(M, m) {
    const g = M.game;
    for (const h of g.helis) h.extMass = 0;
    m.buckets.forEach((S) => { S.att = false; });
    M.phase = 'failed';
    g.radio('TOC: Das Feuer hat die Dörfer erreicht – der Auftrag ist gescheitert. Neuer Auftrag folgt.', 'TOC', true);
    M.retire(m);
    M.nextTimer = 8;
    M.changed();
  },

  // Behälter verloren oder zerstört: nach kurzer Zeit steht Ersatz am Pad
  resetBucket(M, m, S, L, why) {
    const h = S.att && M.game.helis[S.heli];
    if (h) h.extMass = 0;
    Object.assign(S, { att: false, heli: -1, full: false, fillT: 0, hookT: 0, dmg: 0, hookMsg: false, wait: 15 });
    L.update(0, null, M.game.world);
    L.mesh.visible = false;
    M.game.radio(`TOC: ${why} Ersatzbehälter kommt an Pad ${S.pad}.`, 'TOC', true);
    M.changed();
  },

  updateBucket(M, m, S, L, i, dt) {
    const g = M.game, w = g.world, F = m.fire;
    if (S.wait > 0) {
      S.wait -= dt;
      if (S.wait <= 0) { L.pos.set(S.x, Math.max(w.height(S.x, S.z), 0), S.z); L.vel.set(0, 0, 0); L.mesh.visible = true; this.setMass(S, L); M.changed(); }
      return;
    }
    const r = M.stepLoad(S, L, dt, 'Behälter');
    if (r === 'destroyed') { this.resetBucket(M, m, S, L, 'Behälter zerstört.'); return; }
    if (r === 'lost') { this.resetBucket(M, m, S, L, 'Behälter verloren.'); return; }
    if (!S.att) return;
    if (!S.full) {
      // Behälter taucht ins Wasser
      if (w.height(L.pos.x, L.pos.z) < -0.6 && L.pos.y < 0.7) {
        if (S.fillT === 0) this.say(M, S, 'Crew: Behälter ist im Wasser – füllt sich, Position halten!');
        S.fillT += dt;
        if (rand() < dt * 10) g.effects.puff(L.pos.x + rand.range(-1, 1), 0.3, L.pos.z + rand.range(-1, 1), 0.85, 0.9, 0.95, 2, 1.4, 1.2, 0.8);
        if (S.fillT > FILL_T) {
          S.full = true; S.fillT = 0;
          this.setMass(S, L);
          this.say(M, S, 'Crew: Behälter voll – 3000 Liter am Haken. Langsam anheben!');
          M.changed();
        }
      } else S.fillT = Math.max(0, S.fillT - dt * 0.5);
      return;
    }
    // Abwurf über einer Front
    const gy = Math.max(0, w.height(L.pos.x, L.pos.z)), hgt = L.pos.y - gy;
    if (hgt > 50 || hgt < 2) return;
    const f = alive(F).map((x) => ({ x, d: dist2(L.pos.x, L.pos.z, x.x, x.z) })).sort((a, b) => a.d - b.d)[0];
    if (!f || f.d > DROP_R) return;
    this.drop(M, m, S, L, f.x, gy);
  },

  say(M, S, text) { M.game.radio(text, 'Crew'); },

  drop(M, m, S, L, f, gy) {
    const g = M.game, w = g.world, F = m.fire;
    S.full = false;
    this.setMass(S, L);
    f.hp--; F.drops++;
    f.hold = Math.max(f.hold, 45);          // aufgehalten
    f.growT = Math.max(f.growT, 90);
    f.burnT = 0;
    this.splash(M, L.pos.x, L.pos.y, L.pos.z, f.x, gy, f.z);
    const v = vilOf(w, f);
    if (f.hp <= 0) g.radio(alive(F).length ? `Einsatzleitung: Front ${f.n} ist aus – ${v.name} ist sicher! Weiter zur nächsten Front.` : `Einsatzleitung: Front ${f.n} ist aus – ${v.name} ist sicher!`, 'Einsatzleitung');
    else g.radio(`Crew: Wasser marsch! Front ${f.n} aufgehalten – noch Stärke ${f.hp}. Zurück zum Wasser!`, 'Crew');
    this.sync(M, m);
    M.changed();
  },

  splash(M, x, y, z, fx, gy, fz) {
    const e = M.game.effects;
    for (let i = 0; i < 40; i++) { const a = rand() * Math.PI * 2, r = rand() * 6; e.puff(x + Math.cos(a) * r, y - rand() * 8, z + Math.sin(a) * r, 0.82, 0.88, 0.95, 1, 2.2 + rand() * 2, 2.5, 1.6); }
    for (let i = 0; i < 8; i++) e.puff(fx + rand.range(-20, 20), gy + 1, fz + rand.range(-20, 20), 0.75, 0.75, 0.75, 2, 5, 3, 3.5);
  },

  // ------------------------------------------------------------ Mehrspieler
  net(M, m) {
    const r = (v) => Math.round(v * 100) / 100;
    return {
      id: m.id,
      F: m.fire.fronts.map((f) => [Math.round(f.x * 10) / 10, Math.round(f.z * 10) / 10, f.hp, f.lost]),
      B: m.buckets.map((S, i) => { const L = this.load(M, m, i); return [r(L.pos.x), r(L.pos.y), r(L.pos.z), r(L.yaw), S.att ? 1 : 0, S.heli, r(S.hookT || 0), r(S.fillT || 0), S.full ? 1 : 0, S.wait > 0 ? 1 : 0]; }),
    };
  },
  applyNet(M, m, d) {
    d.F.forEach((a, i) => { const f = m.fire.fronts[i]; if (f) { f.x = a[0]; f.z = a[1]; f.hp = a[2]; f.lost = a[3]; } });
    d.B.forEach((a, i) => {
      const S = m.buckets[i];
      if (!S) return;
      const wasFull = S.full;
      S.att = !!a[4]; S.heli = a[5]; S.hookT = a[6]; S.fillT = a[7]; S.full = !!a[8]; S.wait = a[9] ? 1 : 0;
      const L = this.load(M, m, i);
      L.netPos = (L.netPos || new THREE.Vector3()).set(a[0], a[1], a[2]);
      L.netYaw = a[3];
      L.mesh.visible = !a[9];
      if (wasFull && !S.full && S.att) this.splash(M, a[0], a[1], a[2], a[0], Math.max(0, M.game.world.height(a[0], a[2])), a[2]);
    });
  },
  mirror(M, m, dt) {
    m.buckets.forEach((S, i) => { const L = this.load(M, m, i); this.setMass(S, L); M.mirrorLoad(S, L, dt); });
  },

  // ------------------------------------------------------------ Anzeige
  hud(M, h, m) {
    const F = m.fire, w = M.game.world;
    const line = 'WALDBRAND · ' + F.fronts.map((f) => {
      const v = vilOf(w, f).name;
      if (f.gone || (f.lost >= maxHouses(w, f))) return `${f.n} ✗ ${v}`;
      if (f.hp <= 0) return `${f.n} ✓ ${v}`;
      const d = toVillage(w, f);
      return `${f.n} → ${v} ${d < EDGE ? `🔥 ${f.lost}/${maxHouses(w, f)}` : Math.max(10, Math.round((d - EDGE) / 10) * 10) + ' m'} ${'▮'.repeat(f.hp)}`;
    }).join(' · ');
    if (M.phase === 'briefing') return { line, step: 'Neuer Auftrag – Briefing bestätigen', hot: true };
    if (M.phase !== 'active') return { line, step: '', hot: true };
    if (h.spec.capacity === 0) return { line, step: 'Kampfhubschrauber haben keinen Lasthaken', hot: true };
    const B = this.bucketOf(M, h, m), f = this.frontFor(M, h, m);
    if (!B || !f) return { line, step: 'Auf Ersatzbehälter warten …', hot: true };
    const { S, L } = B;
    let step;
    if (!S.att) {
      const i = M.slingHook(h, L);
      step = dist2(h.pos.x, h.pos.z, L.pos.x, L.pos.z) > 60 ? `Zum Löschbehälter an Pad ${S.pad} fliegen – darüber schweben`
        : i.ok ? `Anschlagen … ${Math.min(100, Math.round(S.hookT / 2.5 * 100))} % – Position halten!`
          : i.dxz >= 4.5 ? 'Genau über den Behälter – Haken sitzt unter dem Rumpf'
            : i.above <= 4 ? 'Höher – mindestens 5 m über dem Behälter' : i.above >= ROPE + 5 ? 'Tiefer – höchstens 20 m über dem Behälter' : 'Langsamer – fast stillstehen';
    } else if (!S.full) {
      const q = this.waterFor(m, h, f), d = dist2(L.pos.x, L.pos.z, q.x, q.z);
      step = S.fillT > 0 ? `Behälter füllt sich … ${Math.min(100, Math.round(S.fillT / FILL_T * 100))} % – Position halten!`
        : d > 120 ? `Zum Wasser fliegen (${fmtDist(d)}) – Behälter dort eintauchen` : 'Tief über dem Wasser schweben, bis der Behälter eintaucht (Seil 15 m)';
    } else {
      const d = dist2(L.pos.x, L.pos.z, f.x, f.z);
      step = d > 60 ? `Front wählen und abwerfen – dringend: Front ${f.n} (${fmtDist(d)})` : 'Über das Feuer – unter 50 m öffnet der Behälter';
    }
    return { line, step, hot: true };
  },

  // Karte: Fronten mit Laufrichtung, bedrohte Dörfer
  drawMap(M, m, c, toS, k) {
    const F = m.fire, w = M.game.world, [wx, wz] = F.wind;
    c.save();
    for (const f of F.fronts) {
      const v = vilOf(w, f), [x, y] = toS(f.x, f.z), [vx, vy] = toS(v.x, v.z);
      const on = f.hp > 0, fs = clamp(Math.round(70 * k), 10, 18);
      if (on) {
        c.strokeStyle = 'rgba(255,120,30,0.9)'; c.lineWidth = 2; c.setLineDash([5, 4]);
        c.beginPath(); c.moveTo(x, y); c.lineTo(vx, vy); c.stroke(); c.setLineDash([]);
        const a = Math.atan2(vy - y, vx - x), r = Math.max(6, 70 * k);
        c.fillStyle = 'rgba(255,120,30,0.95)';
        c.beginPath(); c.moveTo(vx - Math.cos(a) * r, vy - Math.sin(a) * r); c.lineTo(vx - Math.cos(a - 0.35) * (r + 9), vy - Math.sin(a - 0.35) * (r + 9)); c.lineTo(vx - Math.cos(a + 0.35) * (r + 9), vy - Math.sin(a + 0.35) * (r + 9)); c.fill();
        const L = Math.max(7, (20 + f.hp * 12) * k);
        c.strokeStyle = '#ff3b1a'; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x - wz * -L, y - wx * L); c.lineTo(x + wz * -L, y + wx * L); c.stroke();
      }
      c.font = `bold ${fs}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.fillStyle = on ? '#ffd257' : f.gone ? '#999' : '#7be07b';
      const t = on ? f.n : f.n + (f.gone ? '✗' : '✓');
      c.strokeText(t, x - wx * (fs + 2), y - wz * (fs + 2)); c.fillText(t, x - wx * (fs + 2), y - wz * (fs + 2));
    }
    for (const q of m.waters) { const [x, y] = toS(q.x, q.z); c.fillStyle = 'rgba(80,190,255,0.95)'; c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, Math.max(3, 14 * k), 0, 7); c.fill(); c.stroke(); }
    c.restore();
  },

  score(M, m) {
    const F = m.fire, saved = F.fronts.filter((f) => !f.gone).length, lost = F.fronts.reduce((a, f) => a + f.lost, 0);
    return { base: Math.max(100, 200 + F.drops * 70 + saved * 180 - lost * 60), what: `Brand gelöscht: ${F.drops} Abwürfe, ${saved} von ${F.fronts.length} Dörfern gerettet, ${lost} Häuser verloren`, hard: true };
  },
};
