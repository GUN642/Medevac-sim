// Zusätzliche Auftragsarten und Lagen für mehr Abwechslung:
//  - Löschwassereinsatz: siehe wildfire.js
//  - Fast-Rope / Abseilen (Team seilt sich im Schwebeflug ab, wo keine Landung möglich ist)
//  - Vermisstensuche (Suchgebiet tief absuchen, Person entdecken, landen und aufnehmen)
//  - Zusatzlagen: Zeitdruck (Urgent Surgical), Mörserbeschuss an der LZ, Flugabwehr auf der Route
// Die Funktionen werden aus missions.js aufgerufen (Missions-Instanz M, Auftrag m).
import * as THREE from './lib/three.module.min.js';
import { T } from './theme.js';
import { rand, clamp, bearing, dirName, fmtDist, fmtBearing, dist2 } from './util.js';
import { HALF } from './config.js';
import { fire } from './wildfire.js';

const NATO = ['Alpha', 'Bravo', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'India', 'Juliett', 'Mike', 'November', 'Sierra', 'Uniform'];
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

// ===================================================================== Fast-Rope / Abseilen
const ROPE_TXT = {
  norway: { title: 'ABSEILEN – BERGRETTUNG', unit: 'Bergwacht Troms', who: 'Bergretter', why: 'Am Steilhang ist ein Lawinenkegel abgegangen – die Bergretter müssen sich zur Suchstelle abseilen.' },
  flood: { title: 'ABSEILEN – DEICHSICHERUNG', unit: 'THW Ortsverband Lindental', who: 'THW-Helfer', why: 'Ein Deichabschnitt ist nur noch aus der Luft erreichbar – Helfer sollen sich mit Sandsack-Material abseilen.' },
};

export const fastrope = {
  can(M) {
    const g = M.game, w = g.world;
    if (!g.helis.some((h) => h.spec.capacity >= 4)) return null;
    let best = null;
    for (let i = 0; i < 3000; i++) {
      const a = rand() * Math.PI * 2, r = 2200 + rand() * 3000;
      const x = w.fob.x + Math.cos(a) * r, z = w.fob.z + Math.sin(a) * r;
      if (Math.abs(x) > HALF - 300 || Math.abs(z) > HALF - 300) continue;
      const hh = w.height(x, z);
      if (hh < 2 || M.isRecent(x, z)) continue;
      const forest = w.inForest(x, z) > 0.5, steep = w.normal(x, z).y < 0.86;
      if (forest || steep) return { x, z, y: hh, forest, steep };
      if (!best) best = { x, z, y: hh };
    }
    return best;
  },

  gen(M, m, plan) {
    const g = M.game, w = g.world;
    const cap = Math.max(...g.helis.map((x) => x.spec.capacity));
    const pt = ROPE_TXT[T.id];
    const nm = `Abseilpunkt ${rand.pick(NATO)}`;
    m.title = pt ? pt.title : 'FAST-ROPE – ABSETZEN';
    m.unit = pt ? pt.unit : rand.pick(T.sofUnits);
    m.terrain = plan.forest ? (T.id === 'vietnam' ? 'dichter Dschungel' : 'dichter Wald') : plan.steep ? 'Steilhang' : 'unebenes Gelände';
    m.count = rand.int(4, Math.max(4, Math.min(cap, 8)));
    m.noSmoke = true;
    m.from = M.fobPoint(w.fob.pads.troop);
    m.to = { name: nm, short: nm, x: plan.x, z: plan.z, y: plan.y, kind: 'rope', radius: 30 };
    m.hot = !T.peaceful && rand() < 0.25;
    m.hotAt = m.hot ? 'to' : null;
  },

  describe(M, m, rows) {
    const g = M.game, w = g.world, pt = ROPE_TXT[T.id];
    const bp = bearing(w.fob.x, w.fob.z, m.to.x, m.to.z), dp = dist2(w.fob.x, w.fob.z, m.to.x, m.to.z);
    rows.push(['Auftrag', pt ? `${pt.who} im Schwebeflug abseilen` : 'Team im Schwebeflug per Fast-Rope absetzen']);
    rows.push(['Team', `${m.unit} · ${m.count} ${pt ? pt.who : 'Mann'}`]);
    rows.push(['Absetzpunkt', `${m.to.name} · Planquadrat ${w.gridRef(m.to.x, m.to.z)} · ${m.terrain}`]);
    rows.push(['Ziel', `${fmtBearing(bp)} (${dirName(bp)}) · ${fmtDist(dp)}`]);
    rows.push(['Vorgabe', 'Keine Landung möglich: in 8–30 m Höhe über Grund ruhig schweben (über den Baumkronen), bis alle am Seil unten sind']);
    if (!T.peaceful) rows.push(['Lage', m.hot ? 'Feind in der Nähe des Absetzpunkts!' : 'Feindlage unklar – zügig absetzen', m.hot ? 'hot' : 'cold']);
    return pt ? `„${g.callsign}, hier ${m.unit}. ${pt.why} ${m.count} Helfer warten an Pad ${m.from.pad.name}.“`
      : `„${g.callsign}, hier TOC. ${m.unit} muss bei ${m.to.name} abgesetzt werden – ${m.terrain}, Landung unmöglich. Fast-Rope! Aufnahme an Pad ${m.from.pad.name}.“`;
  },

  near(h, m) {
    const dd = dist2(h.pos.x, h.pos.z, m.to.x, m.to.z);
    return !h.contact && h.agl > 6 && h.agl < 34 && h.speed < 2.8 && dd < 32;
  },

  hint(h, m) {
    const dd = dist2(h.pos.x, h.pos.z, m.to.x, m.to.z);
    if (h.unloading) return `Abseilen: ${m.delivered}/${m.count} – Position halten!`;
    if (dd > 60) return `Nach ${m.to.name} fliegen – dort in 8–30 m Höhe schweben`;
    if (h.contact || h.agl <= 6) return 'Höher – das Seil braucht mindestens 8 m';
    if (h.agl >= 34) return 'Tiefer – höchstens 30 m über Grund';
    if (dd >= 32) return 'Genauer über den Absetzpunkt';
    return 'Langsamer – fast stillstehen';
  },

  score(M, m) { return { base: m.count * 125, what: `${m.count} ${ROPE_TXT[T.id] ? ROPE_TXT[T.id].who : 'Soldaten'} abgeseilt`, hard: true }; },
};

// ===================================================================== Vermisstensuche
const SEARCH_TXT = {
  vietnam: { unit: 'LRRP-Team „Ranger 2“', who: (n) => (n > 1 ? 'zwei versprengte Fernspäher' : 'ein versprengter Fernspäher'), why: 'Funkkontakt seit der Nacht abgerissen' },
  afghanistan: { unit: 'Fernspähtrupp „Falke“', who: (n) => (n > 1 ? 'zwei Soldaten einer Patrouille' : 'ein Soldat einer Patrouille'), why: 'nach einem Hinterhalt im Gelände versprengt' },
  ukraine: { unit: 'Sanitätszug Lada', who: (n) => (n > 1 ? 'zwei verwundete Soldaten eines Spähtrupps' : 'ein verwundeter Späher'), why: 'nach einem Drohnenangriff im Waldstreifen versteckt' },
  mali: { unit: 'Patrouille Gao Süd', who: (n) => (n > 1 ? 'zwei Blauhelme' : 'ein Blauhelm'), why: 'Fahrzeug liegengeblieben, zu Fuß unterwegs' },
  norway: { unit: 'Hovedredningssentralen', who: (n) => (n > 1 ? 'zwei Skitourengeher' : 'ein Skitourengeher'), why: 'seit gestern Abend überfällig' },
  flood: { unit: 'Feuerwehr-Einsatzleitung', who: (n) => (n > 1 ? 'zwei Feuerwehrleute' : 'ein Anwohner'), why: 'von der Flutwelle abgeschnitten' },
};

export const search = {
  can(M) {
    const w = M.game.world;
    const c = w.findClearing(rand, 2000, 5300, M.recentPts);
    if (c) return c;
    const s = M.pickSite([], 0);   // keine freie Fläche gefunden (z. B. Norwegen): eine Landezone nehmen
    return s ? { x: s.x, z: s.z, y: s.y } : null;
  },

  gen(M, m, c) {
    const g = M.game, w = g.world, tx = SEARCH_TXT[T.id] || SEARCH_TXT.vietnam;
    const a = rand() * Math.PI * 2, d = 150 + rand() * 280;
    m.title = 'VERMISSTENSUCHE';
    m.unit = tx.unit;
    m.count = rand() < 0.35 ? 2 : 1;
    m.litters = rand() < 0.5 ? 1 : 0;
    m.walking = m.count - m.litters;
    m.from = { name: 'Fundort', short: 'Vermisste', x: c.x, z: c.z, y: c.y, kind: 'site', site: { r: 20, name: 'Fundort' }, radius: 45, remote: true };
    m.to = M.medDest(m.from);
    m.approx = { x: c.x + Math.cos(a) * d, z: c.z + Math.sin(a) * d };
    m.searchR = 550;
    m.revealed = false;
    m.noSmoke = false;
    m.hot = !T.peaceful && rand() < 0.3;
    m.hotAt = m.hot ? 'from' : null;
  },

  describe(M, m, rows, { b, d }) {
    const g = M.game, w = g.world, tx = SEARCH_TXT[T.id] || SEARCH_TXT.vietnam;
    rows.push(['Auftrag', 'Vermisste Personen suchen, aufnehmen und versorgen']);
    rows.push(['Vermisst', `${tx.who(m.count)} – ${tx.why}`]);
    rows.push(['Suchgebiet', `Planquadrat ${w.gridRef(m.approx.x, m.approx.z)} · Radius ${m.searchR} m`]);
    rows.push(['Richtung / Entfernung', `${fmtBearing(b)} (${dirName(b)}) · ca. ${fmtDist(d)}`]);
    rows.push(['Vorgabe', 'Das Gebiet in Bahnen absuchen – tief (unter 150 m) und langsam. Wer Sie sieht, wirft Rauch bzw. nachts ein Blitzlicht.']);
    if (m.litters) rows.push(['Zustand', 'Eine Person vermutlich verletzt (Trage)']);
    if (!T.peaceful) rows.push(['Lage', m.hot ? 'Feind sucht ebenfalls nach ihnen!' : 'unklar – Vorsicht', m.hot ? 'hot' : 'cold']);
    rows.push(['Ablieferung', `${T.fobName} – Pad MED`]);
    return `„${g.callsign}, hier ${m.unit}. ${m.count > 1 ? 'Vermisst werden' : 'Vermisst wird'} ${tx.who(m.count)} – ${tx.why}. Letzte bekannte Position Planquadrat ${w.gridRef(m.approx.x, m.approx.z)}. Bitte absuchen!“`;
  },

  // Entdeckt, wenn tief und nah genug (nachts sieht man das Blitzlicht weiter)
  spot(M, h, m) {
    const night = M.game.nightSys.night;
    const r = night ? 380 : 170;
    return dist2(h.pos.x, h.pos.z, m.from.x, m.from.z) < r && h.agl < (night ? 300 : 160);
  },

  score(M, m) { return { base: m.count * 170, what: `${m.count === 1 ? 'Vermisste Person' : 'Beide Vermissten'} gefunden und gerettet`, hard: true }; },
};


// ===================================================================== Flugschule: Schwebeflug und Hanglandung
// (Außenlast und Autorotation der Flugschule nutzen die normalen Auftragsarten mit m.school)
export const SCHOOL = [
  { id: 'hover', name: 'Schwebeflug', desc: '20 s ruhig in 5–12 m Höhe über der Markierung schweben' },
  { id: 'slope', name: 'Hanglandung', desc: 'Weich auf einer geneigten Fläche aufsetzen und 5 s stehen bleiben' },
  { id: 'sling', name: 'Außenlast', desc: 'Last am Haken aufnehmen und präzise absetzen' },
  { id: 'auto', name: 'Autorotation', desc: 'Nach Triebwerksausfall auf der Übungsfläche notlanden' },
];
const HOVER_T = 20, HOVER_R = 8, SLOPE_T = 5;

export const train = {
  can(M) {
    const w = M.game.world;
    if (M.school === 'hover') return w.findClearing(rand, 350, 1100, M.recentPts) || { x: w.fob.x + 400, z: w.fob.z, y: w.height(w.fob.x + 400, w.fob.z) };
    // Hang: 6–13° Neigung, rundherum gleichmäßig (Kufen passen), kein Wald, an Land
    let best = null, bs = 1e9;
    for (let i = 0; i < 4000; i++) {
      const a = rand() * Math.PI * 2, r = 450 + rand() * 2200;
      const x = w.fob.x + Math.cos(a) * r, z = w.fob.z + Math.sin(a) * r;
      if (Math.abs(x) > HALF - 300 || Math.abs(z) > HALF - 300) continue;
      const y = w.height(x, z);
      if (y < 4 || w.inForest(x, z) > 0.25) continue;
      const n = w.normal(x, z), deg = Math.acos(clamp(n.y, -1, 1)) * 57.3;
      if (deg < 6 || deg > 13) continue;
      let dev = 0;
      for (let k = 0; k < 6; k++) { const b = k / 6 * Math.PI * 2; dev += Math.abs(Math.acos(clamp(w.normal(x + Math.cos(b) * 7, z + Math.sin(b) * 7).y, -1, 1)) * 57.3 - deg); }
      const sc = dev + Math.abs(deg - 9) * 0.5 + r / 1500;
      if (sc < bs) { bs = sc; best = { x, z, y, deg: Math.round(deg) }; }
      if (bs < 3 && i > 600) break;
    }
    return best;
  },

  gen(M, m, plan) {
    const nm = m.school === 'hover' ? 'Schwebemarke' : 'Hangfläche';
    m.title = m.school === 'hover' ? 'FLUGSCHULE – SCHWEBEFLUG' : 'FLUGSCHULE – HANGLANDUNG';
    m.unit = 'Fluglehrer';
    m.from = { name: nm, short: nm, x: plan.x, z: plan.z, y: plan.y, kind: 'drill', radius: HOVER_R };
    m.to = m.from;
    m.count = 1;
    m.noSmoke = true;
    m.hot = false; m.hotAt = null;
    m.tr = { t: 0, err: 0, n: 0, deg: plan.deg || 0, heli: -1, vy: null, off: 0 };
  },

  describe(M, m, rows, { b, d }) {
    const g = M.game, w = g.world;
    rows.push(['Übung', m.school === 'hover' ? 'Präzisions-Schwebeflug' : `Hanglandung (${m.tr.deg}° Neigung)`]);
    rows.push(['Ort', `${m.from.name} · Planquadrat ${w.gridRef(m.from.x, m.from.z)} · ${fmtBearing(b)} · ${fmtDist(d)} (orange Kegel)`]);
    rows.push(['Vorgabe', m.school === 'hover' ? `Innerhalb der Kegel (${HOVER_R} m) in 5–12 m Höhe über Grund ruhig schweben, bis ${HOVER_T} s erreicht sind. Bewertet wird, wie ruhig und genau.`
      : `Zwischen den Kegeln langsam aufsetzen (unter 1,5 m/s), ${SLOPE_T} s mit laufendem Triebwerk stehen bleiben. Nicht seitlich rutschen – mit dem Stick gegen den Hang halten.`]);
    rows.push(['Bewertung', 'Punkte für Genauigkeit und Ruhe – die Übung zählt für das Abzeichen „Fluglehrer-Lob“']);
    return `„${g.callsign}, hier Fluglehrer. ${m.school === 'hover' ? 'Heute üben wir Präzisionsschweben.' : 'Heute üben wir die Hanglandung.'} Fliegen Sie zur ${m.from.name}, Planquadrat ${w.gridRef(m.from.x, m.from.z)}.“`;
  },

  accept(M, m) { train.sync(M, m); },

  // orange Markierungskegel (Host und Mitspieler)
  sync(M, m) {
    if (m.marks || !m.from) return;
    const g = M.game, w = g.world, grp = new THREE.Group();
    const mat = new THREE.MeshLambertMaterial({ color: 0xff7a18, emissive: 0x401800 });
    const geo = new THREE.ConeGeometry(0.45, 1.1, 10);
    const R = m.school === 'hover' ? HOVER_R : 7.5;
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, x = m.from.x + Math.cos(a) * R, z = m.from.z + Math.sin(a) * R;
      const c = new THREE.Mesh(geo, mat); c.position.set(x, w.height(x, z) + 0.55, z); grp.add(c);
    }
    if (m.school === 'hover') {   // Stange mit Höhenmarken 5 m und 12 m
      const y0 = w.height(m.from.x, m.from.z);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 13, 6), new THREE.MeshLambertMaterial({ color: 0xeeeeee }));
      pole.position.set(m.from.x + R + 3, y0 + 6.5, m.from.z); grp.add(pole);
      for (const hy of [5, 12]) { const f = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.06), mat); f.position.set(m.from.x + R + 3.7, y0 + hy, m.from.z); grp.add(f); }
    }
    g.scene.add(grp);
    m.marks = grp;
  },

  cleanup(M, m) {
    if (!m.marks) return;
    M.game.scene.remove(m.marks);
    m.marks.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    m.marks = null;
  },

  target() { return 'from'; },
  waypoint(M, h, m) { return { x: m.from.x, z: m.from.z, y: m.from.y, label: m.from.short, radius: HOVER_R, hoverY: m.school === 'hover' ? m.from.y + 8 : undefined }; },

  update(M, dt) {
    const g = M.game, m = M.current, R = m.tr;
    for (const h of g.helis) {
      if (h.crashed || !g.crews[h.index] || g.crews[h.index].pilot == null) continue;
      if (R.heli >= 0 && R.heli !== h.index) continue;
      const dd = dist2(h.pos.x, h.pos.z, m.from.x, m.from.z);
      if (m.school === 'hover') {
        const ok = dd < HOVER_R && !h.contact && h.agl > 5 && h.agl < 12 && h.speed < 2.5;
        if (!ok) { if (R.t > 0 && dd < 40) R.off += dt; continue; }
        if (R.heli < 0) { R.heli = h.index; g.radio('Fluglehrer: Gut – jetzt ruhig halten.', 'Fluglehrer'); M.changed(); }
        R.t += dt; R.n += dt;
        R.err += (dd / HOVER_R + Math.abs(h.agl - 8) / 4 + h.speed / 2.5) * dt;
        if (R.t >= HOVER_T) {
          R.q = clamp(1 - R.err / R.n / 1.6 - R.off / 30, 0, 1);
          g.radio(`Fluglehrer: ${R.q > 0.75 ? 'Ausgezeichnet – wie festgenagelt!' : R.q > 0.45 ? 'Ordentlich geschwebt.' : 'Bestanden, aber noch recht unruhig.'}`, 'Fluglehrer');
          M.complete();
          return true;
        }
      } else {
        if (h.contact && dd < 11 && h.engineOn) {
          if (R.heli < 0) { R.heli = h.index; R.vy = Math.round(-(h.touchVy || 0) * 10) / 10; R.dist = Math.round(dd * 10) / 10; M.changed(); }
          R.t += dt;
          if (R.t >= SLOPE_T) {
            R.q = clamp(1 - Math.max(0, R.vy - 0.6) / 2.4, 0, 1) * 0.7 + clamp(1 - R.dist / 11, 0, 1) * 0.3;
            g.radio(`Fluglehrer: ${R.vy < 1 ? 'Sehr gefühlvoll aufgesetzt' : R.vy < 2 ? 'Sauber aufgesetzt' : 'Etwas hart'} am ${R.deg}°-Hang. ${R.q > 0.7 ? 'Prima!' : 'Bestanden.'}`, 'Fluglehrer');
            M.complete();
            return true;
          }
        } else if (R.heli === h.index) { R.heli = -1; R.t = 0; }
      }
    }
    return true;
  },

  hud(M, h, m) {
    const R = m.tr, line = m.title;
    if (M.phase === 'briefing') return { line, step: 'Neuer Auftrag – Briefing bestätigen' };
    if (M.phase !== 'active') return { line, step: '' };
    const dd = dist2(h.pos.x, h.pos.z, m.from.x, m.from.z);
    let step;
    if (m.school === 'hover') {
      if (dd > 60) step = `Zur ${m.from.short} fliegen (${fmtDist(dd)}) – orange Kegel`;
      else if (h.contact || h.agl <= 5) step = `Höher – 5 bis 12 m (jetzt ${Math.round(h.agl)} m)`;
      else if (h.agl >= 12) step = `Tiefer – 5 bis 12 m (jetzt ${Math.round(h.agl)} m)`;
      else if (dd >= HOVER_R) step = 'Genauer über die Mitte der Kegel';
      else if (h.speed >= 2.5) step = 'Ruhiger – fast stillstehen';
      else step = `Schweben halten: ${Math.floor(R.t)} / ${HOVER_T} s`;
      if (R.t > 0 && !step.startsWith('Schweben')) step += ` · ${Math.floor(R.t)} / ${HOVER_T} s`;
    } else {
      if (dd > 60) step = `Zur ${m.from.short} fliegen (${fmtDist(dd)}) – ${R.deg}° Hang`;
      else if (!h.contact) step = dd > 11 ? 'Zwischen die Kegel – langsam, gegen den Hang halten' : `Langsam aufsetzen – Sinkrate ${Math.abs(h.vel.y).toFixed(1)} m/s`;
      else step = `Stehen bleiben: ${Math.floor(R.t)} / ${SLOPE_T} s`;
    }
    return { line, step };
  },

  score(M, m) {
    const R = m.tr, q = R.q ?? 0.5;
    return { base: Math.round(300 + q * 500), what: m.school === 'hover' ? `Schwebeflug: Genauigkeit ${Math.round(q * 100)} %` : `Hanglandung ${R.deg}°: ${R.vy} m/s, ${R.dist} m neben der Mitte`, hard: m.school === 'slope' };
  },
};

export const EXTRA = { fire, fastrope, search, train };

// ===================================================================== Zusatzlagen
export function genMods(M, m) {
  const g = M.game, w = g.world;
  m.mods = {};
  if (m.school) return;
  // Zeitdruck: dringend operationsbedürftig
  if (['medevac', 'csar', 'search', 'winch'].includes(m.type) && rand() < 0.35) {
    const d = dist2(g.heli.pos.x, g.heli.pos.z, (m.approx || m.from).x, (m.approx || m.from).z) + dist2(m.from.x, m.from.z, m.to.x, m.to.z);
    m.mods.urgent = Math.round((d / 34 + (m.type === 'search' ? 330 : 170)) / 30) * 30;
  }
  if (T.peaceful) return;
  // Mörserbeschuss an der heißen LZ
  if (m.hot && m.hotAt && m[m.hotAt].kind === 'site' && !['cas', 'convoy', 'recon'].includes(m.type) && rand() < 0.4) m.mods.mortar = true;
  // Flugabwehrstellung auf dem Weg
  if (!['cas', 'convoy', 'auto'].includes(m.type) && rand() < 0.25) {
    const far = m.to.kind === 'fob' ? (m.approx || m.from) : m.to;
    for (let k = 0; k < 30; k++) {
      const t = 0.35 + rand() * 0.35, side = rand() < 0.5 ? -1 : 1, off = 180 + rand() * 260;
      const dx = far.x - w.fob.x, dz = far.z - w.fob.z, L = Math.hypot(dx, dz) || 1;
      const x = w.fob.x + dx * t - (dz / L) * off * side, z = w.fob.z + dz * t + (dx / L) * off * side;
      if (Math.abs(x) > HALF - 200 || Math.abs(z) > HALF - 200 || w.height(x, z) < 2 || dist2(x, z, w.fob.x, w.fob.z) < 1200) continue;
      m.mods.aaa = { x: Math.round(x), z: Math.round(z) };
      break;
    }
  }
}

export function describeMods(M, m, rows) {
  const w = M.game.world, md = m.mods || {};
  let extra = '';
  if (md.urgent) { rows.push(['Dringlichkeit', `URGENT SURGICAL – innerhalb von ${fmtClock(md.urgent)} min ins Lazarett`, 'hot']); extra += ' Es eilt – jede Minute zählt!'; }
  if (md.mortar) { rows.push(['Mörser', 'Der Feind schießt sich mit Mörsern auf die LZ ein – kurz am Boden bleiben!', 'hot']); }
  if (md.aaa) { rows.push(['Flugabwehr', `Schweres MG/Flak gemeldet bei Planquadrat ${w.gridRef(md.aaa.x, md.aaa.z)} – weiträumig umfliegen oder bekämpfen`, 'hot']); extra += ` Achtung, Flugabwehr bei Planquadrat ${w.gridRef(md.aaa.x, md.aaa.z)}!`; }
  return extra;
}

export function acceptMods(M, m) {
  const md = m.mods || {}, U = M.game.units;
  if (md.aaa) {
    const list = U.spawnEnemies(md.aaa.x, md.aaa.z, 3 + Math.floor(rand() * 2), { missionId: m.id, rMin: 4, rMax: 30, heavy: true, nearFob: true });
    for (const e of list) { e.range = e.heavy ? 1150 : 700; e.reveal = 1e6; }
  }
  m.mortarT = 6;
  m.mortarN = 0;
}

export function updateMods(M, dt) {
  const g = M.game, m = M.current;
  if (!m || M.phase !== 'active' || !m.mods) return;
  const md = m.mods;
  if (md.urgent && !m.lateWarned && g.time - m.acceptTime > md.urgent && m.delivered < m.count) {
    m.lateWarned = true;
    g.radio('Lazarett: Das Zeitfenster ist überschritten – der Zustand verschlechtert sich, trotzdem schnell herbringen!', 'Lazarett', true);
  }
  if (md.mortar && m.hotAt && m.delivered < m.count) {
    const p = m[m.hotAt];
    const close = g.helis.filter((h) => !h.crashed && dist2(h.pos.x, h.pos.z, p.x, p.z) < 280 && h.agl < 45);
    if (!close.length) return;
    m.mortarT -= dt;
    if (m.mortarT > 0) return;
    m.mortarT = 4.5 + rand() * 3.5;
    if (m.mortarN === 0) g.radio(`${m.unit.split(',')[0]}: MÖRSER! Die schießen sich auf die LZ ein – schnell rein, schnell raus!`, 'Funk', true);
    const R = Math.max(9, 75 - m.mortarN * 8);
    m.mortarN++;
    const h0 = close[0], a = rand() * Math.PI * 2, r = rand() * R;
    const x = (m.mortarN > 2 ? h0.pos.x : p.x) + Math.cos(a) * r, z = (m.mortarN > 2 ? h0.pos.z : p.z) + Math.sin(a) * r;
    const y = Math.max(0, g.world.height(x, z));
    g.effects.explosion(x, y, z, 0.9);
    g.audio.boom(g.camera.position.distanceTo(new THREE.Vector3(x, y, z)));
    for (const h of g.helis) {
      if (h.crashed) continue;
      const d = Math.hypot(h.pos.x - x, h.pos.y - y, h.pos.z - z);
      if (d < 16) g.damageHeli(h, (16 - d) * 1.1, null);
    }
  }
}

// Punkte-Multiplikatoren und Ergebniszeilen der Zusatzlagen
export function scoreMods(M, m, elapsed) {
  const md = m.mods || {}, out = { mult: 1, lines: [] };
  if (md.urgent) {
    if (elapsed <= md.urgent) { out.mult *= 1.25; out.lines.push(['Rechtzeitig im Lazarett', '×1,25']); }
    else { out.mult *= 0.75; out.lines.push(['Zeitfenster überschritten', '×0,75']); }
  }
  if (md.mortar) { out.mult *= 1.2; out.lines.push(['Unter Mörserfeuer', '×1,2']); }
  if (md.aaa) { out.mult *= 1.1; out.lines.push(['Flugabwehr auf der Route', '×1,1']); }
  return out;
}

export function hudMods(M, m) {
  const md = m && m.mods;
  if (!md || !md.urgent || M.phase !== 'active') return '';
  const left = md.urgent - (M.game.time - m.acceptTime);
  return left > 0 ? ` · ⏱ ${fmtClock(left)}` : ' · ⏱ ÜBERFÄLLIG';
}
