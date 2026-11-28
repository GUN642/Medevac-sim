// Spezialkräfte-Einsätze für den Start als Infanterie: Der Spieler führt ein kleines Team (4 Mann + er selbst).
// Infiltration „To the X“ (Hubschrauber landet direkt am Objekt), „Walk-in“ (Absetzen abseits, Fußmarsch)
// oder per Fahrzeug (Fahrt bis zum Absitzpunkt). Aufträge: Raid, Zugriff auf eine Zielperson,
// Waffenlager sprengen, Geiselbefreiung. Danach Exfiltration und Rückkehr zur FOB.
import * as THREE from './lib/three.module.min.js';
import { T } from './theme.js';
import { HALF } from './config.js';
import { rand, dist2, bearing, dirName, fmtDist, fmtBearing } from './util.js';
import { P, merge, vcMat } from './models.js';
import { canopyMesh } from './soldier.js';

const NATO = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Kilo', 'Lima', 'Mike'];
const P_KNEEL = 1;
const TEAM = 4;
// Formation hinter dem Spieler: [rechts, vorn] in Metern
const SLOTS = [[-3, -3], [3, -3.5], [-5, -7.5], [5, -8], [0, -5.5], [0, -10.5]];

export const INFIL = {
  x: { short: 'TO THE X', name: 'Hubschrauber – Landung direkt am Objekt (To the X)' },
  walk: { short: 'WALK-IN', name: 'Hubschrauber – Absetzen abseits, Fußmarsch zum Objekt (Walk-in)' },
  veh: { short: 'KFZ', name: 'Fahrzeug – Fahrt bis zum Absitzpunkt, letzte Meter zu Fuß' },
  para: { short: 'FALLSCHIRM', name: 'Fallschirmsprung aus dem Hubschrauber über der Absprungzone, dann Fußmarsch' },
};

const OBJ = {
  raid: { title: 'RAID', task: 'Feindstellung ausheben – alle Kämpfer im Objekt ausschalten', what: 'Feindstellung ausgehoben' },
  hvt: { title: 'ZUGRIFF – ZIELPERSON', task: 'Zielperson (HVT) lebend festnehmen und ausfliegen', what: 'Zielperson festgenommen' },
  cache: { title: 'WAFFENLAGER SPRENGEN', task: 'Waffen- und Sprengstofflager finden und sprengen', what: 'Waffenlager gesprengt' },
  hostage: { title: 'GEISELBEFREIUNG', task: 'Geisel befreien und sicher zur FOB bringen', what: 'Geisel befreit' },
};

// Objekte (Kisten), die nur auf dem Host existieren
const props = new Map();
const mirrorState = new Map();   // Mitspieler: Darstellungszustand je Auftrag

function cacheMesh() {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const p = [];
  for (let i = 0; i < 6; i++) p.push(P(box(1.1, 0.55, 0.6), i % 2 ? 0x4f5a34 : 0x5c4a2e, [(i % 3) * 1.2 - 1.2, 0.28 + Math.floor(i / 3) * 0.56, 0], [0, (i % 2) * 0.1, 0]));
  p.push(P(box(2.6, 0.08, 1.6), 0x3a3528, [0, 0.02, 0]));
  p.push(P(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), 0x3d4a2a, [1.9, 0.45, 0.4]));
  p.push(P(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 10), 0x3d4a2a, [1.9, 0.45, -0.3]));
  const m = new THREE.Mesh(merge(p), vcMat);
  m.castShadow = true;
  return m;
}

// Gerade Fahrstrecke über Land (kein Wasser, keine Steilhänge)?
function landPath(w, ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 25);
  let prev = w.height(ax, az);
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, h = w.height(x, z);
    if (h < 0.8 || Math.abs(h - prev) > 11) return false;
    prev = h;
  }
  return true;
}

// Zu Fuß erreichbar? Gerade Linie ohne tiefes Wasser (Flüsse kann man nicht durchqueren, nur durchwaten)
function footPath(w, ax, az, bx, bz) {
  const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 6);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (w.height(ax + (bx - ax) * t, az + (bz - az) * t) < -0.5) return false;
  }
  return true;
}

// Ebene, baumfreie Landefläche im Ring rMin..rMax um (cx, cz), von der aus man das Objekt zu Fuß erreicht
function findLz(w, cx, cz, rMin, rMax, avoidDir = null) {
  for (let k = 0; k < 260; k++) {
    let a = rand() * Math.PI * 2;
    if (avoidDir !== null && Math.abs(Math.atan2(Math.sin(a - avoidDir), Math.cos(a - avoidDir))) < 1.1) continue;
    const r = rMin + rand() * (rMax - rMin);
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (Math.abs(x) > HALF - 200 || Math.abs(z) > HALF - 200) continue;
    const h = w.height(x, z);
    if (h < 1.5) continue;
    let ok = true;
    for (const [dx, dz] of [[0, 0], [16, 0], [-16, 0], [0, 16], [0, -16], [11, 11], [-11, -11]]) {
      if (w.inForest(x + dx, z + dz) > 0.15 || Math.abs(w.height(x + dx, z + dz) - h) > 2.2) { ok = false; break; }
    }
    if (!ok) continue;
    if (w.treeContact && w.treeContact(x, z, 12, h, h + 25)) continue;
    if (w.houses && w.houses.some((hs) => dist2(hs.x, hs.z, x, z) < (hs.r || 6) + 12)) continue;
    if (dist2(x, z, w.fob.x, w.fob.z) < 500) continue;
    if (!footPath(w, x, z, cx, cz)) continue;
    return { x, z, y: h };
  }
  return null;
}

export const sof = {
  // ------------------------------------------------------------ Angebote (3 zur Auswahl)
  offers(M) {
    const g = M.game, w = g.world;
    const heli = g.helis.findIndex((h) => h.spec.capacity >= TEAM + 1);
    const veh = (g.vehicles && g.vehicles.list || []).filter((V) => V.drivable && !V.dead);
    const kinds = ['x', 'walk', 'veh', 'para'].filter((k) => (k === 'veh' ? veh.length > 0 : heli >= 0));
    if (!kinds.length) return [];
    while (kinds.length < 4) kinds.push(heli >= 0 ? rand.pick(['x', 'walk', 'para']) : 'veh');
    const objs = Object.keys(OBJ).sort(() => rand() - 0.5);
    const out = [];
    const used = [];
    for (let i = 0; i < kinds.length; i++) {
      // keine passende Strecke/LZ gefunden (z. B. Fluss zwischen FOB und Objekt): andere Infiltrationsart
      const tries = [kinds[i], ...(heli >= 0 ? ['walk', 'x'] : [])];
      for (const k of tries) {
        const plan = this.plan(M, k, objs[i % objs.length], heli, used);
        if (plan) { out.push(plan); used.push(plan.tgt); break; }
      }
    }
    return out;
  },

  // Objekt, Landezonen bzw. Absitzpunkt für eine Infiltrationsart suchen
  plan(M, infil, obj, heli, used) {
    const g = M.game, w = g.world, f = w.fob;
    const near = infil === 'veh';
    const dMin = near ? 900 : 1600, dMax = near ? 2600 : 4800;
    const avoid = M.recentPts.concat(used);
    const ok = (p) => {
      const d = dist2(p.x, p.z, f.x, f.z);
      return d > dMin && d < dMax && !avoid.some((a) => dist2(a.x, a.z, p.x, p.z) < 600) && Math.abs(p.x) < HALF - 300 && Math.abs(p.z) < HALF - 300;
    };
    const cands = [];
    if (obj !== 'cache' || rand() < 0.5) for (const v of w.villages) if (ok(v)) cands.push({ x: v.x, z: v.z, name: v.name, village: true });
    for (let k = 0; k < 6; k++) {
      const c = w.findClearing(rand, dMin, dMax, avoid);
      if (c && ok(c)) cands.push({ x: c.x, z: c.z, name: `Objekt ${rand.pick(NATO)}` });
    }
    for (let k = 0; k < 40 && cands.length < 4; k++) {
      const a = rand() * Math.PI * 2, r = dMin + rand() * (dMax - dMin);
      const x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r;
      if (w.height(x, z) > 2 && ok({ x, z })) cands.push({ x, z, name: `Objekt ${rand.pick(NATO)}` });
    }
    for (const c of cands.sort(() => rand() - 0.5)) {
      const tgt = { x: c.x, z: c.z, y: w.height(c.x, c.z), name: c.name };
      const p = { infil, obj, heli, tgt, unit: rand.pick(T.sofUnits || ['Kommandotrupp']) };
      if (infil === 'x') {
        p.lz = findLz(w, tgt.x, tgt.z, 45, 110) || findLz(w, tgt.x, tgt.z, 110, 200);
        if (!p.lz) continue;
        p.exLz = p.lz;
      } else if (infil === 'walk') {
        p.lz = findLz(w, tgt.x, tgt.z, 550, 900);
        if (!p.lz) continue;
        const dir = Math.atan2(p.lz.z - tgt.z, p.lz.x - tgt.x);
        p.exLz = findLz(w, tgt.x, tgt.z, 450, 800, dir) || p.lz;
      } else if (infil === 'para') {
        // Absprungzone: freie Fläche 0,5–0,85 km vom Objekt (Landung außer Hörweite, kurzer Fußmarsch)
        p.dz = findLz(w, tgt.x, tgt.z, 500, 850) || findLz(w, tgt.x, tgt.z, 400, 1000);
        if (!p.dz) continue;
        const dir = Math.atan2(p.dz.z - tgt.z, p.dz.x - tgt.x);
        p.exLz = findLz(w, tgt.x, tgt.z, 450, 800, dir) || findLz(w, tgt.x, tgt.z, 450, 800);
        if (!p.exLz) continue;
      } else {
        // Absitzpunkt 350–450 m vor dem Objekt, auf der Linie von der FOB
        const L = Math.hypot(tgt.x - f.x, tgt.z - f.z), back = 350 + rand() * 100;
        const dx = tgt.x - (tgt.x - f.x) / L * back, dz = tgt.z - (tgt.z - f.z) / L * back;
        if (w.height(dx, dz) < 1 || !landPath(w, f.x, f.z, dx, dz) || !footPath(w, dx, dz, tgt.x, tgt.z)) continue;
        p.dis = { x: dx, z: dz, y: w.height(dx, dz) };
      }
      for (const q of [p.lz, p.exLz, p.dis, p.dz]) if (q) q.name = q === p.dis ? 'Absitzpunkt' : q === p.dz ? `DZ ${rand.pick(NATO)}` : q === p.exLz && q !== p.lz ? `Exfil ${rand.pick(NATO)}` : `LZ ${rand.pick(NATO)}`;
      return p;
    }
    return null;
  },

  gen(M, m, p) {
    const w = M.game.world;
    m.title = `${OBJ[p.obj].title} · ${INFIL[p.infil].short}`;
    m.unit = p.unit;
    m.count = TEAM;
    m.noSmoke = true;
    m.hot = false; m.hotAt = null;
    m.from = M.fobPoint(w.fob.pads.troop);
    m.to = { name: p.tgt.name, short: p.tgt.name, x: p.tgt.x, z: p.tgt.z, y: p.tgt.y, kind: 'sof', radius: 60 };
    m.sof = {
      infil: p.infil, obj: p.obj, heli: p.heli, tgt: p.tgt, lz: p.lz || null, exLz: p.exLz || null, dis: p.dis || null, dz: p.dz || null,
      stage: 'brief', guards: 8 + Math.floor(rand() * 5) + Math.min(5, Math.floor(M.count / 3)), killed: 0, total: 0, done: false,
    };
  },

  describe(M, m, rows) {
    const g = M.game, w = g.world, S = m.sof, f = w.fob;
    const b = bearing(f.x, f.z, S.tgt.x, S.tgt.z), d = dist2(f.x, f.z, S.tgt.x, S.tgt.z);
    rows.push(['Auftrag', OBJ[S.obj].task]);
    rows.push(['Objekt', `${S.tgt.name} · Planquadrat ${w.gridRef(S.tgt.x, S.tgt.z)}`]);
    rows.push(['Richtung / Entfernung', `${fmtBearing(b)} (${dirName(b)}) · ${fmtDist(d)} ab FOB`]);
    if (S.infil === 'x') rows.push(['Infiltration', `${INFIL.x.name} · ${S.lz.name}, ca. ${Math.round(dist2(S.lz.x, S.lz.z, S.tgt.x, S.tgt.z))} m vom Objekt`]);
    else if (S.infil === 'walk') rows.push(['Infiltration', `${INFIL.walk.name} · ${S.lz.name}, ca. ${fmtDist(dist2(S.lz.x, S.lz.z, S.tgt.x, S.tgt.z))} Fußmarsch`]);
    else if (S.infil === 'para') rows.push(['Infiltration', `${INFIL.para.name} · ${S.dz.name}, ca. ${fmtDist(dist2(S.dz.x, S.dz.z, S.tgt.x, S.tgt.z))} Fußmarsch · Absprung aus ca. 330 m, Schirm öffnet automatisch`]);
    else rows.push(['Infiltration', `${INFIL.veh.name} · ca. ${fmtDist(dist2(S.dis.x, S.dis.z, S.tgt.x, S.tgt.z))} zu Fuß ab Absitzpunkt`]);
    rows.push(['Team', `Sie + ${TEAM} Mann (${m.unit})`]);
    rows.push(['Feindlage', `ca. ${S.guards} Kämpfer im Objekt, Posten im Umkreis${S.obj === 'hvt' ? ' – Zielperson nicht verletzen!' : S.obj === 'hostage' ? ' – Geisel wird im Objekt festgehalten' : ''}`, 'hot']);
    rows.push(['Exfiltration', S.infil === 'veh' ? 'mit dem Fahrzeug zurück zur FOB' : S.exLz === S.lz ? `Hubschrauber holt das Team bei ${S.lz.name} ab` : `Hubschrauber holt das Team bei ${S.exLz.name} ab (andere Seite des Objekts)`]);
    const off = M.offerInfo();
    if (off && off.t.length > 1) rows.push(['Auswahl', 'Einsatz oben wählen – Tasten 1–4 bzw. ◀ ▶']);
    const how = S.infil === 'x' ? 'Wir gehen direkt aufs Objekt' : S.infil === 'walk' ? `Absetzen bei ${S.lz.name}, dann zu Fuß` : S.infil === 'para' ? `Sprung über ${S.dz.name}, dann zu Fuß` : 'Wir fahren mit dem Fahrzeug raus';
    return `„${g.callsign}, hier TOC. ${m.unit} – ${OBJ[S.obj].task} bei ${S.tgt.name}. ${how}. Viel Glück.“`;
  },

  // ------------------------------------------------------------ Annahme
  accept(M, m) {
    const g = M.game, w = g.world, U = g.units, S = m.sof;
    // Objekt besetzen: Kämpfer im Objekt, Posten im Umkreis
    const garrison = U.spawnEnemies(S.tgt.x, S.tgt.z, S.guards, { missionId: m.id, rMin: 6, rMax: 55, heavy: rand() < 0.5, nearFob: true });
    for (const e of garrison) e.garrison = true;
    U.spawnEnemies(S.tgt.x, S.tgt.z, 3 + Math.floor(rand() * 4), { missionId: m.id, rMin: 140, rMax: 320, nearFob: true });
    S.total = garrison.length;
    // Zielperson / Geisel / Waffenlager
    if (S.obj === 'hvt' || S.obj === 'hostage') {
      const a = rand() * Math.PI * 2, x = S.tgt.x + Math.cos(a) * 8, z = S.tgt.z + Math.sin(a) * 8;
      const u = U.makeVisual('F:' + (S.obj === 'hvt' ? T.vip : T.pilot));
      Object.assign(u, { id: 'sofv' + m.id, kind: 'team', vip: true, noTarget: true, missionId: m.id, x: 0, z: 0, y: 0, speed: 3.8, fireT: 0, burst: 0, shotT: 0, held: true });
      U.place(u, x, z);
      U.setPose(u, P_KNEEL);
      U.friendlies.push(u);
    }
    if (S.obj === 'cache') {
      const mesh = cacheMesh();
      const a = rand() * Math.PI * 2;
      S.cache = { x: S.tgt.x + Math.cos(a) * 10, z: S.tgt.z + Math.sin(a) * 10, t: 0, rot: Math.round(rand() * 600) / 100 };
      mesh.position.set(S.cache.x, w.height(S.cache.x, S.cache.z), S.cache.z);
      mesh.rotation.y = S.cache.rot;
      g.scene.add(mesh);
      props.set(m.id, mesh);
    }
    // Team aufstellen (sitzt zunächst auf)
    for (let i = 0; i < TEAM; i++) {
      const u = U.makeVisual('F:' + T.sof);
      Object.assign(u, { id: 'soft' + i + m.id, kind: 'team', slot: i, missionId: m.id, x: 0, z: 0, y: 0, speed: 3.8, fireT: rand() * 2, burst: 0, shotT: 0, hidden: true });
      U.place(u, w.fob.x, w.fob.z);
      u.obj.visible = false;
      U.friendlies.push(u);
    }
    S.ride = true;
    // Spieler sitzt auf
    if (S.infil === 'veh') this.mountVehicle(M);
    else this.boardHeli(M, m);
    S.stage = 'infil';
  },

  boardHeli(M, m) {
    const g = M.game, S = m.sof, h = g.helis[S.heli];
    if (!h) return;
    if (g.owns(S.heli) && (h.crashed || dist2(h.pos.x, h.pos.z, g.world.fob.x, g.world.fob.z) > 400)) g.resetHeli(S.heli);
    h.aiPickup = null;
    g.requestSeat(g.myId, S.heli, 'pax', true);
    g.radio(S.infil === 'para' ? `${m.unit.split(' ')[0]}: Team sitzt auf – Fallschirme geprüft, Absprung über ${S.dz.name}. Abflug!` : `${m.unit.split(' ')[0]}: Team sitzt auf – ${S.lz.name}, ${S.infil === 'x' ? 'direkt aufs Objekt' : 'Walk-in'}. Abflug!`, 'Team');
  },

  mountVehicle(M) {
    const g = M.game, w = g.world, f = w.fob;
    const list = g.vehicles.list.filter((V) => V.drivable && !V.dead);
    const V = list.find((x) => x.mount) || list[0];
    if (!V) return;
    for (const x of g.vehicles.list) if (!x.home) x.home = { x: x.pos.x, z: x.pos.z, yaw: x.yaw };
    if (dist2(V.pos.x, V.pos.z, f.x, f.z) > 300 && V.home) { V.pos.set(V.home.x, 0, V.home.z); V.yaw = V.home.yaw; V.speed = 0; g.vehicles.place(V); }
    const cur = g.seatOf(g.myId);
    if (g.seat !== 'foot' && cur) g.requestSeat(g.myId, cur.i, 'foot', true);
    if (!g.soldier.alive) return;
    const Sd = g.soldier;
    if (Sd.mount) g.mounts.dismount(true);
    if (Sd.drive) g.vehicles.exit();
    Sd.spawn(V.pos.x + 2, V.pos.z, V.yaw);
    g.vehicles.enter(V, true);
    g.radio(`Team sitzt auf im ${V.name} – fahren Sie zum Absitzpunkt. WAFFE/Tab: ans MG.`, 'Team');
  },

  // ------------------------------------------------------------ Ziele
  target() { return 'to'; },

  waypoint(M, h, m, ai) {
    const g = M.game, S = m.sof, f = g.world.fob;
    const pad = f.pads.troop;
    if (M.phase !== 'active') return null;
    const wp = (p, label, r) => ({ x: p.x, z: p.z, y: p.y ?? g.world.height(p.x, p.z), label, radius: r });
    if (ai) {
      // KI-Pilot: nur fliegen, wenn der Spieler an Bord ist
      if (!this.anyAboard(g, h)) return null;
      if (S.stage === 'infil' && S.infil === 'para') {
        // in Sprunghöhe über die Absprungzone
        const far = dist2(h.pos.x, h.pos.z, S.dz.x, S.dz.z) > 500;
        return { ...wp(S.dz, S.dz.name, 60), hover: 330, fast: far };
      }
      if (S.stage === 'infil') return wp(S.lz, S.lz.name, 30);
      return wp(pad, 'FOB', 12);
    }
    if (S.stage === 'infil') return S.infil === 'veh' ? wp(S.dis, 'Absitzpunkt', 40) : S.infil === 'para' ? wp(S.dz, S.dz.name, 60) : wp(S.lz, S.lz.name, 30);
    if (S.stage === 'approach' || S.stage === 'action') {
      if (S.stage === 'action' && S.cache && !S.cache.armed) return wp(S.cache, 'Waffenlager', 6);
      return wp(S.tgt, S.tgt.name, 60);
    }
    if (S.stage === 'exfil' && S.infil !== 'veh') return wp(S.exLz, S.exLz.name, 30);
    return wp(S.infil === 'veh' ? f : pad, T.fobName, S.infil === 'veh' ? 120 : 12);
  },

  aboard(g, h) { const c = g.crews[h.index]; return !!(c && c.pax.includes(g.myId)); },
  anyAboard(g, h) { const c = g.crews[h.index]; return !!(c && c.pax.length); },

  // ------------------------------------------------------------ Laufzeit (Host)
  update(M, dt) {
    const g = M.game, m = M.current, S = m.sof, w = g.world, U = g.units;
    const Sd = g.soldier;
    const onFoot = g.seat === 'foot' && Sd.active;
    const pp = onFoot ? Sd.pos : g.heli.pos;
    if (g.seat === 'foot' && !Sd.alive) { this.fail(M, 'Sie sind gefallen – das Team bricht den Einsatz ab.'); return true; }
    const ride = !onFoot || !!Sd.drive || !!(Sd.mount && Sd.mount.veh && Sd.mount.veh.drivable);
    const team = U.friendlies.filter((u) => u.missionId === m.id && u.kind === 'team');
    this.updateTeam(M, m, team, ride, pp, dt);
    const dT = dist2(pp.x, pp.z, S.tgt.x, S.tgt.z);
    const h = g.helis[S.heli];

    if (S.stage === 'infil') {
      if (S.infil === 'veh') {
        if (onFoot && (dist2(pp.x, pp.z, S.dis.x, S.dis.z) < 80 || dT < 500)) { S.stage = 'approach'; g.radio(`${m.unit.split(' ')[0]}: Absitzen – ab hier zu Fuß. ${fmtDist(dT)} bis zum Objekt, leise vorgehen.`, 'Team'); M.changed(); }
        else if (Sd.drive && dist2(pp.x, pp.z, S.dis.x, S.dis.z) < 60 && !S.disWarn) { S.disWarn = true; g.radio('Team: Absitzpunkt erreicht – aussteigen (E/Ⓐ).', 'Team'); }
      } else if (S.infil === 'para') {
        if (h && this.anyAboard(g, h) && !h.crashed && !h.contact && dist2(h.pos.x, h.pos.z, S.dz.x, S.dz.z) < 140 && h.agl > 170) {
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(h.quat);
          g.crews[S.heli].pax.slice().forEach((pid, k) => {
            g.requestSeat(pid, S.heli, 'foot', true);
            const x = h.pos.x + right.x * (2.5 + k * 3) - h.vel.x * k * 0.6, z = h.pos.z + right.z * (2.5 + k * 3) - h.vel.z * k * 0.6, y = h.pos.y - 2;
            if (pid === g.myId) Sd.startPara(x, y, z);
            else if (g.net) g.net.sendTo(pid, { t: 'para', x, y, z });
          });
          S.stage = 'approach';
          g.radio(`Crew: Grünes Licht – Absprung! ${fmtDist(dist2(S.dz.x, S.dz.z, S.tgt.x, S.tgt.z))} bis zum Objekt.`, 'Crew', true);
          M.changed();
        } else if (onFoot && !Sd.drive && !Sd.para && h && !this.aboard(g, h) && dT < 1600) S.stage = 'approach';   // anders hingekommen
      } else if (h && this.anyAboard(g, h) && h.contact && !h.crashed && dist2(h.pos.x, h.pos.z, S.lz.x, S.lz.z) < 70 && (h.aiGroundT || 0) > 0.8) {
        for (const pid of g.crews[S.heli].pax.slice()) g.requestSeat(pid, S.heli, 'foot', true);
        S.stage = S.infil === 'x' ? 'action' : 'approach';
        g.radio(S.infil === 'x' ? 'Crew: Raus, raus, raus! Objekt direkt voraus!' : `Crew: Raus, raus! Viel Glück – ${fmtDist(dist2(S.lz.x, S.lz.z, S.tgt.x, S.tgt.z))} bis zum Objekt.`, 'Crew');
        M.changed();
      } else if (onFoot && !Sd.drive && h && !this.aboard(g, h) && dT < 900) S.stage = 'approach';   // anders hingekommen
    }
    if (S.stage === 'approach' && dT < 230) {
      S.stage = 'action';
      g.radio(`${m.unit.split(' ')[0]}: Objekt in Sicht – ${S.obj === 'raid' ? 'Feuer frei auf erkannte Kämpfer!' : S.obj === 'cache' ? 'Wachen ausschalten, dann Ladung ans Lager!' : 'Wachen ausschalten, dann Zugriff!'}`, 'Team');
      M.changed();
    }
    if (S.stage === 'action') this.updateObjective(M, m, team, pp, onFoot, dt);
    if (S.charge) this.updateCharge(M, m, pp, dt);

    if (S.stage === 'exfil') {
      if (S.infil === 'veh') { S.stage = 'rtb'; M.changed(); }
      else if (h) {
        if (h.crashed && g.owns(S.heli)) { g.resetHeli(S.heli); g.radio(`TOC: Ersatzmaschine startet zur Exfil bei ${S.exLz.name}.`, 'TOC', true); }
        if (!this.aboard(g, h)) h.aiPickup = { x: S.exLz.x, z: S.exLz.z, pid: g.myId, t: g.time, name: S.exLz.name };
        const atLz = h.contact && !h.crashed && dist2(h.pos.x, h.pos.z, S.exLz.x, S.exLz.z) < 80;
        if (atLz) for (const ft of g.footTargets()) if (ft.pid !== g.myId && dist2(ft.s.pos.x, ft.s.pos.z, h.pos.x, h.pos.z) < 22 && g.heliLoad(h) < h.spec.capacity) g.requestSeat(ft.pid, S.heli, 'pax', true);
        if (onFoot && !Sd.drive && atLz && dist2(pp.x, pp.z, h.pos.x, h.pos.z) < 22) {
          h.aiPickup = null;
          g.requestSeat(g.myId, S.heli, 'pax', true);
          S.stage = 'rtb';
          g.radio(`Crew: ${S.obj === 'hvt' ? 'Team und Zielperson' : S.obj === 'hostage' ? 'Team und Geisel' : 'Team'} an Bord – Abflug zur FOB!`, 'Crew');
          M.changed();
        } else if (h.contact && dist2(h.pos.x, h.pos.z, S.exLz.x, S.exLz.z) < 80 && !S.heliWarn) { S.heliWarn = true; g.radio(`${g.callsign}: Sind bei ${S.exLz.name} gelandet – kommt rein!`, g.callsign); }
      }
    }
    if (S.stage === 'rtb') {
      const f = w.fob, pad = f.pads.troop;
      if (h && this.aboard(g, h) && h.contact && dist2(h.pos.x, h.pos.z, pad.x, pad.z) < 45) { for (const pid of g.crews[S.heli].pax.slice()) g.requestSeat(pid, S.heli, 'foot', true); this.finish(M, m); return true; }
      if (onFoot && dist2(pp.x, pp.z, f.x, f.z) < 160) { this.finish(M, m); return true; }
    }
    // Abschüsse für die Anzeige
    const alive = U.enemies.filter((e) => e.alive && e.missionId === m.id && e.garrison).length;
    const k = S.total - alive;
    if (k !== S.killed) { S.killed = k; M.changed(); }
    return true;
  },

  // Team folgt dem Spieler in Formation und bekämpft Feinde in Sichtweite
  updateTeam(M, m, team, ride, pp, dt) {
    const g = M.game, w = g.world, U = g.units, S = m.sof, Sd = g.soldier;
    const yaw = g.seat === 'foot' ? Sd.yaw : g.heli.yaw;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let slot = 0;
    for (const u of team) {
      const following = !(u.vip && u.held);
      if (following && ride) { u.hidden = true; u.obj.visible = false; continue; }
      // Fallschirmsprung: das Team schwebt versetzt neben dem Spieler mit herunter
      if (following && Sd.para) {
        const k = slot++;
        const [ox, oz] = SLOTS[k % SLOTS.length];
        u.hidden = false;
        u.x = pp.x + rx * ox * 4 + fx * oz * 3; u.z = pp.z + rz * ox * 4 + fz * oz * 3;
        u.y = Math.max(w.height(u.x, u.z), pp.y + (k % 2 ? 7 : -6) - k * 2);
        u.obj.position.set(u.x, u.y, u.z);
        u.obj.rotation.y = yaw;
        if (!u.canopy) { u.canopy = canopyMesh(); u.obj.add(u.canopy); }
        u.canopy.visible = Sd.para.open;
        u.obj.visible = true;
        continue;
      }
      if (u.canopy && u.canopy.visible) { u.canopy.visible = false; U.place(u, u.x, u.z); }
      if (following && u.hidden) {
        // absitzen: neben dem Spieler auftauchen
        u.hidden = false;
        const [ox, oz] = SLOTS[slot % SLOTS.length];
        U.place(u, pp.x + rx * ox * 0.6 + fx * oz * 0.4, pp.z + rz * ox * 0.6 + fz * oz * 0.4);
      }
      u.obj.visible = g.isNearView(u.x, u.z);
      if (!following) continue;
      const [ox, oz] = SLOTS[slot++ % SLOTS.length];
      const tx = pp.x + rx * ox + fx * oz, tz = pp.z + rz * ox + fz * oz;
      const d = dist2(u.x, u.z, tx, tz);
      if (d > 160) { U.place(u, tx - fx * 4, tz - fz * 4); continue; }   // abgehängt: aufschließen
      u.moving = false;
      if (d > 2.5 && u.burst <= 0) {
        u.speed = d > 14 ? 6 : 3.8;
        if (u.kneel) { u.kneel = false; U.setPose(u, 0); }
        U.moveTo(u, tx, tz, dt, 1.5);
      } else if (!u.kneel && (Sd.crouch || u.burst > 0)) { u.kneel = true; U.setPose(u, P_KNEEL); }
      if (u.vip) continue;
      // Feuerkampf
      u.fireT -= dt;
      if (u.fireT <= 0 && u.burst <= 0) {
        u.fireT = 0.9 + rand() * 1.6;
        let best = null, bd = 320;
        for (const e of U.enemies) {
          if (!e.alive) continue;
          const de = dist2(e.x, e.z, u.x, u.z) * (e.reveal > 0 ? 0.8 : 1);
          if (de < bd && w.los(u.x, u.y + 1.5, u.z, e.x, e.y + 1.2, e.z)) { bd = de; best = e; }
        }
        if (best) { u.tgt = best; u.burst = 3 + Math.floor(rand() * 4); u.obj.rotation.y = Math.atan2(-(best.x - u.x), -(best.z - u.z)); }
      }
      if (u.burst > 0) {
        u.shotT -= dt;
        if (u.shotT <= 0) {
          u.shotT = 0.1;
          u.burst--;
          const t = u.tgt;
          if (!t || !t.alive) { u.burst = 0; continue; }
          const a = new THREE.Vector3(u.x, u.y + 1.3, u.z);
          const b = new THREE.Vector3(t.x + rand.range(-2, 2), t.y + rand.range(0.3, 1.8), t.z + rand.range(-2, 2));
          if (g.isNearAny(u.x, u.z)) g.groundShot(a, b, 0, u.burst % 2 === 0, null);
          t.suppress = Math.max(t.suppress || 0, 1.5);
          t.reveal = Math.max(t.reveal || 0, 4);
          if (u.burst === 0) {
            const dd = dist2(t.x, t.z, u.x, u.z);
            const p = (t.vehicle ? 0.03 : 0.2) * (t.cover > 0.3 ? 0.6 : 1) * (dd < 120 ? 1.3 : 1);
            if (rand() < p) { if (t.vehicle) U.damageEnemy(t, 10); else U.killEnemy(t); }
          }
        }
      }
    }
  },

  updateObjective(M, m, team, pp, onFoot, dt) {
    const g = M.game, U = g.units, S = m.sof;
    const left = U.enemies.filter((e) => e.alive && e.missionId === m.id && e.garrison).length;
    const clear = left <= Math.max(1, Math.floor(S.total * 0.12));
    if (S.obj === 'raid') {
      if (clear) {
        for (const e of U.enemies) if (e.alive && e.garrison && e.missionId === m.id) U.killEnemy(e);
        this.objectiveDone(M, m, 'Objekt gesichert – keine Gegenwehr mehr. Wir ziehen ab!');
      }
      return;
    }
    if (S.obj === 'hvt' || S.obj === 'hostage') {
      const v = team.find((u) => u.vip);
      if (!v) return;
      const dv = dist2(pp.x, pp.z, v.x, v.z);
      if (v.held && onFoot && dv < 5) {
        if (!clear) { if (!S.guardWarn) { S.guardWarn = true; g.radio(`Team: Noch ${left} Wachen aktiv – erst sichern!`, 'Team'); } return; }
        v.held = false;
        U.setPose(v, 0);
        this.objectiveDone(M, m, S.obj === 'hvt' ? 'Zielperson festgenommen – Jackpot! Kabelbinder sitzen, wir nehmen ihn mit.' : 'Geisel befreit – sie ist unverletzt und kommt mit uns!');
      }
      return;
    }
    if (S.obj === 'cache' && S.cache && !S.cache.armed) {
      const dc = dist2(pp.x, pp.z, S.cache.x, S.cache.z);
      if (onFoot && dc < 4) {
        if (!clear && left > 3) { if (!S.guardWarn) { S.guardWarn = true; g.radio(`Team: Noch ${left} Wachen – wir decken Sie, beeilen Sie sich!`, 'Team'); } }
        S.cache.t += dt;
        if (S.cache.t > 2.5) {
          S.cache.armed = true;
          S.charge = { t: 25 };
          g.radio('Ladung gesetzt – 25 Sekunden! Abstand halten, mindestens 30 Meter!', 'Team', true);
          M.changed();
        }
      } else S.cache.t = Math.max(0, S.cache.t - dt);
    }
  },

  updateCharge(M, m, pp, dt) {
    const g = M.game, S = m.sof, w = g.world;
    S.charge.t -= dt;
    if (S.charge.t > 0) return;
    const c = S.cache;
    S.charge = null;
    c.boom = true;
    this.blast(g, m);
    M.changed();
    for (const e of g.units.enemies) if (e.alive && dist2(e.x, e.z, c.x, c.z) < 20) g.units.killEnemy(e);
    const d = dist2(pp.x, pp.z, c.x, c.z);
    if (g.seat === 'foot' && d < 25) g.damageSoldier(g.myId, Math.round(90 * (1 - d / 25)));
    if (g.seat !== 'foot' || g.soldier.alive) this.objectiveDone(M, m, 'Lager in die Luft geflogen – sekundäre Explosionen! Wir ziehen ab!');
  },

  // Explosion des Waffenlagers (Host und Mitspieler)
  blast(g, m) {
    const c = m.sof.cache, y = g.world.height(c.x, c.z);
    for (let i = 0; i < 4; i++) g.effects.explosion(c.x + rand.range(-3, 3), y + i * 0.6, c.z + rand.range(-3, 3), 1.6);
    g.audio.boom(g.camera.position.distanceTo(new THREE.Vector3(c.x, y, c.z)));
    const mesh = props.get(m.id);
    if (mesh) { g.scene.remove(mesh); props.delete(m.id); }
  },

  // Mitspieler: Waffenlager darstellen, Sprengung zeigen, Zündzeit herunterzählen
  mirror(M, m) {
    const g = M.game, S = m.sof, c = S && S.cache;
    if (!S) return;
    const st = mirrorState.get(m.id) || { t: performance.now() / 1000 };
    mirrorState.set(m.id, st);
    const now = performance.now() / 1000, dt = Math.min(0.5, now - st.t);
    st.t = now;
    // Zündzeit zwischen zwei Abgleichen des Hosts lokal herunterzählen
    if (S.charge) S.charge.t = Math.max(0, S.charge.t - dt);
    if (!c) return;
    if (!c.boom && !st.built && M.phase === 'active') {
      st.built = true;
      const mesh = cacheMesh();
      mesh.position.set(c.x, g.world.height(c.x, c.z), c.z);
      mesh.rotation.y = c.rot || 0;
      g.scene.add(mesh);
      props.set(m.id, mesh);
    }
    if (c.boom && !st.blasted) { st.blasted = true; if (props.has(m.id)) this.blast(g, m); }
  },

  objectiveDone(M, m, txt) {
    const g = M.game, S = m.sof, U = g.units;
    if (S.done) return;
    S.done = true;
    S.stage = 'exfil';
    g.radio(`${m.unit.split(' ')[0]}: ${txt}`, 'Team');
    // Feindliche Eingreiftruppe rückt an
    if (rand() < 0.65) {
      const p = S.tgt;
      for (const e of U.spawnEnemies(p.x, p.z, 6 + Math.floor(rand() * 5), { missionId: m.id, rMin: 450, rMax: 650, nearFob: true })) {
        const a = Math.atan2(e.z - p.z, e.x - p.x) + rand.range(-0.3, 0.3), rr = 60 + rand() * 60;
        e.advance = { x: p.x + Math.cos(a) * rr, z: p.z + Math.sin(a) * rr };
      }
      if (U.spawnVehicles && rand() < 0.6) U.spawnVehicles(p.x, p.z, 1, { missionId: m.id, rMin: 600, rMax: 900, nearFob: true });
      setTimeout(() => g.radio('TOC: Feindliche Eingreiftruppe rückt auf das Objekt vor – beeilen Sie sich!', 'TOC', true), 4000);
    }
    if (S.infil !== 'veh') g.radio(`${g.callsign}: Verstanden – wir holen euch bei ${S.exLz.name} ab.`, g.callsign);
    else g.radio('TOC: Zurück zum Fahrzeug und ab zur FOB.', 'TOC');
    M.changed();
  },

  finish(M, m) {
    const g = M.game;
    g.radio(`TOC: ${m.unit} ist zurück. Gute Arbeit – ${OBJ[m.sof.obj].what}.`, 'TOC');
    M.complete();
  },

  fail(M, why) {
    const g = M.game, m = M.current;
    M.phase = 'failed';
    g.radio(`TOC: ${why} Neuer Auftrag folgt.`, 'TOC', true);
    for (const h of g.helis) if (h.aiPickup && h.aiPickup.pid === g.myId) h.aiPickup = null;
    M.retire(m);
    M.nextTimer = 10;
    M.changed();
  },

  cleanup(M, m) {
    mirrorState.delete(m.id);
    const mesh = props.get(m.id);
    if (mesh) { M.game.scene.remove(mesh); props.delete(m.id); }
  },

  // ------------------------------------------------------------ Anzeige
  hud(M, h, m) {
    const g = M.game, S = m.sof, Sd = g.soldier;
    const pp = g.seat === 'foot' && Sd.active ? Sd.pos : g.heli.pos;
    const line = `${m.title} · ${S.tgt.name}`;
    if (M.phase === 'briefing') return { line, step: 'Neuer Auftrag – Einsatz wählen und bestätigen', hot: false };
    if (M.phase !== 'active') return { line, step: '', hot: false };
    const dT = dist2(pp.x, pp.z, S.tgt.x, S.tgt.z);
    const left = Math.max(0, S.total - S.killed);
    let step = '';
    if (S.stage === 'infil') {
      if (S.infil === 'veh') step = Sd.drive ? `Zum Absitzpunkt fahren – noch ${fmtDist(dist2(pp.x, pp.z, S.dis.x, S.dis.z))}` : 'Ins Fahrzeug einsteigen (E/Ⓐ) und zum Absitzpunkt fahren';
      else if (S.infil === 'para') step = `Anflug auf Absprungzone ${S.dz.name} – Absprung erfolgt automatisch`;
      else step = `Anflug auf ${S.lz.name} – das Team steigt nach der Landung aus`;
    } else if (Sd.para) step = Sd.para.open ? `Am Schirm – mit Laufen/Stick steuern (vor: schneller, links/rechts: kurven) · Ziel ${S.dz.name}` : 'Freifall – Schirm öffnet automatisch (Leertaste: sofort öffnen)';
    else if (S.stage === 'approach') step = `Zu Fuß zum Objekt ${S.tgt.name} – noch ${fmtDist(dT)} (${dirName(bearing(pp.x, pp.z, S.tgt.x, S.tgt.z))})`;
    else if (S.stage === 'action') {
      const v = g.units.friendlies.find((u) => u.missionId === m.id && u.vip);
      if (S.obj === 'raid') step = `Objekt ausheben – noch ca. ${left} Kämpfer`;
      else if (S.obj === 'cache') step = S.cache && S.cache.armed ? 'Ladung scharf – Abstand halten!' : S.cache && S.cache.t > 0 ? 'Ladung wird angebracht …' : `Zum Waffenlager (Markierung) – Ladung anbringen · noch ${left} Wachen`;
      else step = v && v.held ? `Wachen ausschalten (noch ${left}), dann zur ${S.obj === 'hvt' ? 'Zielperson' : 'Geisel'} – hingehen für Zugriff` : 'Zugriff erfolgt';
    } else if (S.stage === 'exfil') {
      const hh = g.helis[S.heli];
      step = hh && hh.contact && dist2(hh.pos.x, hh.pos.z, S.exLz.x, S.exLz.z) < 80 ? `Hubschrauber bei ${S.exLz.name} gelandet – hinlaufen, einsteigen` : `Exfil: zu ${S.exLz.name} (${fmtDist(dist2(pp.x, pp.z, S.exLz.x, S.exLz.z))}) – Hubschrauber ist unterwegs`;
    } else if (S.stage === 'rtb') step = S.infil === 'veh' ? `Zurück zur ${T.fobName} – noch ${fmtDist(dist2(pp.x, pp.z, g.world.fob.x, g.world.fob.z))}` : `Rückflug zur ${T.fobName}`;
    if (S.charge) step = `Ladung scharf – ${Math.ceil(S.charge.t)} s – Abstand halten!`;
    return { line: `${line} · ${S.killed}/${S.total} Feinde`, step, hot: S.stage === 'action' };
  },

  score(M, m) {
    const S = m.sof;
    const base = 650 + S.killed * 25 + (S.obj === 'hvt' || S.obj === 'hostage' ? 250 : S.obj === 'cache' ? 150 : 0) + (S.infil === 'para' ? 160 : S.infil === 'walk' ? 120 : S.infil === 'x' ? 80 : 60);
    return { base, what: `${OBJ[S.obj].what} (${INFIL[S.infil].short}, ${S.killed} Feinde)`, hard: true };
  },
};
