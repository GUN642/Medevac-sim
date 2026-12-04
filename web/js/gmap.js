// Google-3D-Karte: Ortswahl auf der Hybridkarte, Militärflugplätze, Krankenhäuser (OpenStreetMap), Geo-Umrechnung
//
import { getLang } from './i18n.js';

// Die Google-Daten (2D-Luftbild mit Beschriftung, fotorealistische 3D-Kacheln) kommen wie in IP2TGT über
// Cesium ion – dafür ist kein eigener Google-API-Schlüssel nötig. Krankenhäuser, Hubschrauberlandeplätze,
// Orte und Flugplätze liefert die freie Overpass-API von OpenStreetMap.

// Cesium-ion-Token (derselbe wie in IP2TGT; öffentlich sichtbar – im ion-Konto auf die eigenen
// GitHub-Pages-Adressen beschränken). Ein eigener Token in den Einstellungen hat Vorrang.
const DEFAULT_ION_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJub25jZSI6IktxNERkWWJCSElNMTQ1eVMiLCJqdGkiOiJiOGY1NWVkMi1lZjI4LTRhNzgtYjgzMy1hYTVmY2Q2MDQzMWIiLCJpZCI6NTMwMDM4LCJpc3MiOiJodHRwczovL2FwaS5jZXNpdW0uY29tIiwiYXVkIjoidW5kZWZpbmVkX2RlZmF1bHQiLCJpYXQiOjE3OTI0MDE1NjN9.Vw5M193t72Yn1dDU4-MhxNWOgt-T33aMk8hyzvnYCAA';
export const ION_ASSET_3D = 2275207;   // Google Photorealistic 3D Tiles
export const ION_ASSET_2D = 3830184;   // Google Maps 2D
const CFG_KEY = 'dustoff.g3d';
const TOKEN_KEY = 'dustoff.ionToken';
const GKEY_KEY = 'dustoff.googleKey';

const lsGet = (k, d = '') => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* privat */ } };
export const ionToken = () => lsGet(TOKEN_KEY) || DEFAULT_ION_TOKEN;
export const userIonToken = () => lsGet(TOKEN_KEY);
export const setUserIonToken = (v) => lsSet(TOKEN_KEY, (v || '').trim());
export const googleKey = () => lsGet(GKEY_KEY);
export const setGoogleKey = (v) => lsSet(GKEY_KEY, (v || '').trim());
export function loadCfg() { try { const c = JSON.parse(lsGet(CFG_KEY, 'null')); return c && isFinite(c.lat) && isFinite(c.lon) ? c : null; } catch (e) { return null; } }
export function saveCfg(c) { lsSet(CFG_KEY, JSON.stringify(c)); }

// ------------------------------------------------------------------ Geo
const A = 6378137, E2 = 6.69437999014e-3, D2R = Math.PI / 180;
export function ecef(lat, lon, h = 0) {
  const p = lat * D2R, l = lon * D2R, sp = Math.sin(p), cp = Math.cos(p);
  const N = A / Math.sqrt(1 - E2 * sp * sp);
  return [(N + h) * cp * Math.cos(l), (N + h) * cp * Math.sin(l), (N * (1 - E2) + h) * sp];
}
// Lokales Spielkoordinatensystem am Ursprung: x = Osten, y = oben (Höhe über Ellipsoid), z = Süden
export function enuFrame(lat0, lon0) {
  const p = lat0 * D2R, l = lon0 * D2R;
  const e = [-Math.sin(l), Math.cos(l), 0];
  const n = [-Math.sin(p) * Math.cos(l), -Math.sin(p) * Math.sin(l), Math.cos(p)];
  const u = [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
  const o = ecef(lat0, lon0, 0);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rows = [e, u, n.map((v) => -v)];
  const t = rows.map((r) => -dot(r, o));
  return {
    rows, t, lat0, lon0,
    // Zeilenweise 4×4-Matrix ECEF -> Spiel
    matrix: [...rows[0], t[0], ...rows[1], t[1], ...rows[2], t[2], 0, 0, 0, 1],
    toGame(lat, lon, h = 0) {
      const q = ecef(lat, lon, h);
      return { x: dot(rows[0], q) + t[0], y: dot(rows[1], q) + t[1], z: dot(rows[2], q) + t[2] };
    },
    toLatLon(x, z) {
      const lat = lat0 + (-z / 111320);
      return { lat, lon: lon0 + x / (111320 * Math.cos(lat0 * D2R)) };
    },
  };
}
export function distM(a, b) {
  const dp = (b.lat - a.lat) * D2R, dl = (b.lon - a.lon) * D2R;
  const s = Math.sin(dp / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dl / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function fmtLatLon(lat, lon) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'} ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? (getLang() === 'en' ? 'E' : 'O') : 'W'}`;
}

// ------------------------------------------------------------------ Militärflugplätze (Auswahl, Deutschland)
// Lage ungefähr – beim Laden rastet der Start auf den Flugplatz aus OpenStreetMap ein.
export const AIRFIELDS = [
  { name: 'Heeresflugplatz Laupheim', icao: 'ETHL', lat: 48.2203, lon: 9.9100, heli: true },
  { name: 'Heeresflugplatz Niederstetten', icao: 'ETHN', lat: 49.3917, lon: 9.9583, heli: true },
  { name: 'Heeresflugplatz Faßberg', icao: 'ETHS', lat: 52.9194, lon: 10.1858, heli: true },
  { name: 'Heeresflugplatz Bückeburg', icao: 'ETHB', lat: 52.2783, lon: 9.0819, heli: true },
  { name: 'Heeresflugplatz Celle', icao: 'ETHC', lat: 52.5914, lon: 10.0219, heli: true },
  { name: 'Heeresflugplatz Fritzlar', icao: 'ETHF', lat: 51.1153, lon: 9.2861, heli: true },
  { name: 'Heeresflugplatz Roth', icao: 'ETHR', lat: 49.2175, lon: 11.1003, heli: true },
  { name: 'Fliegerhorst Holzdorf', icao: 'ETSH', lat: 51.7678, lon: 13.1678, heli: true },
  { name: 'Fliegerhorst Diepholz', icao: 'ETND', lat: 52.5853, lon: 8.3419 },
  { name: 'Fliegerhorst Nörvenich', icao: 'ETNN', lat: 50.8311, lon: 6.6578 },
  { name: 'Fliegerhorst Büchel', icao: 'ETSB', lat: 50.1739, lon: 7.0636 },
  { name: 'Fliegerhorst Neuburg', icao: 'ETSN', lat: 48.7108, lon: 11.2114 },
  { name: 'Fliegerhorst Lechfeld', icao: 'ETSL', lat: 48.1853, lon: 10.8611 },
  { name: 'Flugplatz Manching', icao: 'ETSI', lat: 48.7158, lon: 11.5339 },
  { name: 'Fliegerhorst Wunstorf', icao: 'ETNW', lat: 52.4569, lon: 9.4272 },
  { name: 'Fliegerhorst Hohn', icao: 'ETNH', lat: 54.3122, lon: 9.5386 },
  { name: 'Fliegerhorst Schleswig', icao: 'ETNS', lat: 54.4592, lon: 9.5167 },
  { name: 'Fliegerhorst Laage', icao: 'ETNL', lat: 53.9181, lon: 12.2789 },
  { name: 'Fliegerhorst Wittmund', icao: 'ETNT', lat: 53.5481, lon: 7.6672 },
  { name: 'Marinefliegerstützpunkt Nordholz', icao: 'ETMN', lat: 53.7678, lon: 8.6581, heli: true },
  { name: 'Flugbereitschaft Köln/Wahn', icao: 'EDDK', lat: 50.8659, lon: 7.1427 },
  { name: 'NATO-Flugplatz Geilenkirchen', icao: 'ETNG', lat: 50.9606, lon: 6.0422 },
  { name: 'Ramstein Air Base', icao: 'ETAR', lat: 49.4369, lon: 7.6003 },
  { name: 'Spangdahlem Air Base', icao: 'ETAD', lat: 49.9728, lon: 6.6925 },
  { name: 'Wiesbaden Army Airfield', icao: 'ETOU', lat: 50.0498, lon: 8.3254, heli: true },
  { name: 'Illesheim Army Airfield', icao: 'ETIK', lat: 49.4736, lon: 10.3881, heli: true },
  { name: 'Grafenwöhr Army Airfield', icao: 'ETIC', lat: 49.6986, lon: 11.9403, heli: true },
];

// Bundeswehrkrankenhäuser (Rückfall, falls OpenStreetMap nicht erreichbar ist)
const BWK = [
  { name: 'Bundeswehrkrankenhaus Ulm', lat: 48.4227, lon: 9.9617 },
  { name: 'Bundeswehrzentralkrankenhaus Koblenz', lat: 50.3667, lon: 7.5797 },
  { name: 'Bundeswehrkrankenhaus Berlin', lat: 52.5320, lon: 13.3700 },
  { name: 'Bundeswehrkrankenhaus Hamburg', lat: 53.5530, lon: 10.0960 },
  { name: 'Bundeswehrkrankenhaus Westerstede', lat: 53.2580, lon: 7.9200 },
];

// ------------------------------------------------------------------ OpenStreetMap (Overpass)
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
export async function overpass(q, timeoutMs = 30000) {
  let err = null;
  for (const url of OVERPASS) {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeoutMs);
    try {
      const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return (await r.json()).elements || [];
    } catch (e) { err = e; } finally { clearTimeout(t); }
  }
  throw err || new Error('Overpass nicht erreichbar');
}
const posOf = (e) => (e.center ? { lat: e.center.lat, lon: e.center.lon } : { lat: e.lat, lon: e.lon });

// Militärflugplätze im sichtbaren Kartenausschnitt (für Orte außerhalb der festen Liste)
export async function airfieldsInBox(s, w, n, e) {
  const bb = `${s},${w},${n},${e}`;
  const els = await overpass(`[out:json][timeout:20];(nwr["military"="airfield"](${bb});nwr["aeroway"="aerodrome"]["military"](${bb});nwr["aeroway"="aerodrome"]["aerodrome:type"="military"](${bb}););out center tags 80;`, 22000);
  return els.map((x) => ({ name: (x.tags && (x.tags['name:de'] || x.tags.name)) || 'Militärflugplatz', icao: (x.tags && x.tags.icao) || '', ...posOf(x), heli: /heer|army|heli/i.test((x.tags && x.tags.name) || '') }));
}

const BAD_HOSP = /tier|vet|reha|psych|hospiz|tagesklinik|praxis|\bmvz\b|ambulan|pflege|geriatr|kurklinik|zahn|dialyse|hörgeräte|sucht/i;
const BIG_HOSP = /universit|klinikum|bundeswehr|unfall|bg[ -]|zentral|kreiskrankenhaus|kreisklinik|städtisches|maximal/i;

// Umgebung des Startpunkts: Krankenhäuser (mit Hubschrauberlandeplatz), Orte, Flugplätze
export async function fetchArea(lat, lon, radius = 40000) {
  const q = `[out:json][timeout:40];(
    nwr["amenity"="hospital"](around:${radius},${lat},${lon});
    nwr["aeroway"="helipad"](around:${radius},${lat},${lon});
    node["place"~"^(city|town|village)$"](around:${Math.min(radius, 22000)},${lat},${lon});
    nwr["aeroway"="aerodrome"](around:15000,${lat},${lon});
    nwr["military"="airfield"](around:15000,${lat},${lon});
  );out center tags;`;
  const els = await overpass(q, 45000);
  const pads = [], hosp = [], places = [], fields = [];
  for (const e of els) {
    const t = e.tags || {}, p = posOf(e);
    if (!isFinite(p.lat)) continue;
    if (t.aeroway === 'helipad') pads.push(p);
    else if (t.amenity === 'hospital') {
      const name = t['name:de'] || t.name;
      if (!name || BAD_HOSP.test(name) || t.healthcare === 'rehabilitation') continue;
      hosp.push({ name, ...p, emergency: t.emergency === 'yes', big: BIG_HOSP.test(name) });
    } else if (t.place) {
      if (t.name) places.push({ name: t.name, ...p, big: t.place !== 'village', pop: +t.population || 0 });
    } else if (t.aeroway === 'aerodrome' || t.military === 'airfield') {
      const name = t['name:de'] || t.name;
      if (name) fields.push({ name, ...p, military: !!t.military || t['aerodrome:type'] === 'military' });
    }
  }
  // Hubschrauberlandeplatz am Krankenhaus (bis 350 m entfernt)
  for (const h of hosp) {
    let best = null, bd = 350;
    for (const p of pads) { const d = distM(h, p); if (d < bd) { bd = d; best = p; } }
    if (best) h.pad = { lat: best.lat, lon: best.lon };
  }
  // Doppelte (Gebäudeteile desselben Krankenhauses) zusammenfassen
  const uniq = [];
  for (const h of hosp.sort((a, b) => (b.pad ? 1 : 0) - (a.pad ? 1 : 0))) if (!uniq.some((u) => u.name === h.name || distM(u, h) < 250)) uniq.push(h);
  return { hospitals: uniq, places, fields };
}

// Einsatzgebiet zusammenstellen: Start, Krankenhäuser, Orte, Kartengröße
export async function buildArea(sel, onStatus = () => {}) {
  let start = { lat: sel.lat, lon: sel.lon, name: sel.name || 'Einsatzbasis' };
  let area = { hospitals: [], places: [], fields: [] };
  try {
    onStatus('Suche Krankenhäuser und Flugplätze (OpenStreetMap) …');
    area = await fetchArea(sel.lat, sel.lon);
  } catch (e) {
    console.warn('Overpass', e);
    onStatus('OpenStreetMap nicht erreichbar – nutze Bundeswehrkrankenhäuser.');
  }
  // Start auf einen Flugplatz in der Nähe legen (gewählter Militärflugplatz: auf die OSM-Lage einrasten)
  const fields = area.fields.map((f) => ({ ...f, d: distM(start, f) })).sort((a, b) => a.d - b.d);
  if (sel.airfield) {
    const f = fields.find((x) => x.d < 4000);
    if (f) start = { ...start, lat: f.lat, lon: f.lon };
  } else if (sel.useAirfield !== false && fields.length && fields[0].d < 12000) {
    const f = fields.find((x) => x.military && x.d < 12000) || fields[0];
    start = { lat: f.lat, lon: f.lon, name: f.name };
  }
  // Krankenhäuser: groß / Notaufnahme / Landeplatz bevorzugt, dazu die nächsten
  let hosp = area.hospitals.map((h) => ({ ...h, d: distM(start, h) })).filter((h) => h.d > 600);
  if (!hosp.length) hosp = BWK.map((h) => ({ ...h, big: true, d: distM(start, h) })).filter((h) => h.d < 80000);
  const score = (h) => h.d / 1000 - (h.pad ? 8 : 0) - (h.big ? 6 : 0) - (h.emergency ? 3 : 0) - (/bundeswehr/i.test(h.name) ? 10 : 0);
  hosp.sort((a, b) => score(a) - score(b));
  hosp = hosp.slice(0, 7);
  const places = area.places.map((p) => ({ ...p, d: distM(start, p) })).filter((p) => p.d > 1500 && p.d < 22000)
    .sort((a, b) => (b.big - a.big) || a.d - b.d).slice(0, 14);
  const far = Math.max(12000, ...hosp.map((h) => h.d), ...places.map((p) => p.d));
  const size = Math.min(110000, Math.ceil((2 * far + 9000) / 1000) * 1000);
  return {
    v: 1, lat: start.lat, lon: start.lon, startName: start.name, label: sel.label || start.name,
    mode: sel.mode === 'peace' ? 'peace' : 'combat', size,
    hospitals: hosp.map((h) => ({ name: h.name, lat: h.lat, lon: h.lon, pad: h.pad || null })),
    places: places.map((p) => ({ name: p.name, lat: p.lat, lon: p.lon, big: !!p.big })),
  };
}

// ------------------------------------------------------------------ Google 2D über Cesium ion
async function ionGoogle2D(opts) {
  const tok = ionToken();
  const u = `https://api.cesium.com/v1/assets/${ION_ASSET_2D}/endpoint?access_token=${encodeURIComponent(tok)}&options=${encodeURIComponent(JSON.stringify(opts))}`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('Cesium ion: HTTP ' + r.status);
  const j = await r.json();
  const o = j.options || {};
  if (!o.session || !o.key) throw new Error('Cesium ion: keine Google-Sitzung');
  const base = String(o.url || 'https://tile.googleapis.com').replace(/\/$/, '');
  return { url: `${base}/v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(o.session)}&key=${encodeURIComponent(o.key)}`, size: o.tileWidth || 256 };
}
// Mit eigenem Google-Schlüssel direkt (optional)
async function directGoogle2D(opts) {
  const key = googleKey();
  const body = { mapType: opts.mapType, language: 'de-DE', region: 'DE' };
  if (opts.overlay) { body.overlay = true; body.layerTypes = opts.layerTypes; }
  const r = await fetch(`https://tile.googleapis.com/v1/createSession?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('Google: HTTP ' + r.status);
  const j = await r.json();
  return { url: `https://tile.googleapis.com/v1/2dtiles/{z}/{x}/{y}?session=${encodeURIComponent(j.session)}&key=${encodeURIComponent(key)}`, size: j.tileWidth || 256 };
}
const google2D = (opts) => (googleKey() ? directGoogle2D(opts) : ionGoogle2D(opts));
const SAT = { mapType: 'satellite', overlay: false }, LABELS = { mapType: 'satellite', overlay: true, layerTypes: ['layerRoadmap'] };
const ESRI = [
  { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', size: 256 },
  { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', size: 256 },
];
// Kachelquellen für die Lagekarte im Spiel: Google-Luftbild + Beschriftung (Rückfall: Esri)
let tileSrc = null;
export function mapTileSources() {
  return tileSrc || (tileSrc = Promise.all([google2D(SAT), google2D(LABELS)]).catch(() => ESRI));
}

// ------------------------------------------------------------------ Kartenauswahl (Overlay)
let L = null;
async function leaflet() {
  if (L) return L;
  if (!document.getElementById('leaflet-css')) {
    const l = document.createElement('link');
    l.id = 'leaflet-css'; l.rel = 'stylesheet'; l.href = 'js/lib/leaflet/leaflet.css';
    document.head.appendChild(l);
  }
  L = await import('./lib/leaflet/leaflet.js');
  return L;
}

export class MapPicker {
  constructor(game) {
    this.game = game;
    this.el = document.getElementById('g3d-picker');
    this.map = null;
    this.sel = null;
    this.marks = new Map();
  }

  async open() {
    const el = this.el;
    el.classList.remove('hidden');
    const $ = (id) => document.getElementById(id);
    const prev = loadCfg();
    $('g3d-mode').value = prev && prev.mode === 'peace' ? 'peace' : 'combat';
    this.status(prev ? `Zuletzt: ${prev.label}` : 'Militärflugplatz (✈) wählen oder einen beliebigen Ort antippen.');
    if (!this.map) await this.build(prev);
    else setTimeout(() => this.map.invalidateSize(), 50);
    this.update();
    // Mit Controller/Fernbedienung geöffnet: gleich das Fadenkreuz zeigen (sonst wirkt der Fokus auf den Menüknöpfen dahinter)
    const dev = this.game.input && this.game.input.device;
    if (dev === 'gamepad' || dev === 'keyboard') setTimeout(() => this.showCursor(), 120);
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }
  close() {
    this.el.classList.add('hidden');
    if (this.game.input && this.game.input.device === 'gamepad' && this.game.focusFirst) this.game.focusFirst(document.getElementById('menu'));
  }
  isOpen() { return !this.el.classList.contains('hidden'); }

  // ---------------------------------------------- Controller/Fernbedienung: Fadenkreuz auf der Karte
  viewH() {   // sichtbarer Kartenbereich oberhalb des Bedienfelds
    const panel = this.el.querySelector('.g3d-panel');
    return Math.max(140, this.el.clientHeight - (panel ? panel.offsetHeight + 10 : 0));
  }
  showCursor() {
    if (!this.map) return;
    if (!this.cur) {
      const c = this.cur = document.createElement('div');
      c.id = 'g3d-cursor';
      this.el.appendChild(c);
    }
    if (!this.padMode) {
      this.padMode = true;
      this.el.classList.add('padmode');
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      if (this.cx == null) {
        // Start auf dem gewählten Ort, sonst in der Mitte
        const p = this.sel ? this.map.latLngToContainerPoint([this.sel.lat, this.sel.lon]) : null;
        const W = this.el.clientWidth, H = this.viewH();
        this.cx = p && p.x > 0 && p.x < W && p.y > 0 && p.y < H ? p.x : W / 2;
        this.cy = p && p.x > 0 && p.x < W && p.y > 0 && p.y < H ? p.y : H / 2;
      }
    }
    this.placeCursor();
  }
  placeCursor() {
    const W = this.el.clientWidth, H = this.viewH(), m = 30, top = 64;
    // Fadenkreuz am Rand: Karte darunter verschieben
    let px = 0, py = 0;
    if (this.cx < m) { px = this.cx - m; this.cx = m; } else if (this.cx > W - m) { px = this.cx - (W - m); this.cx = W - m; }
    if (this.cy < top) { py = this.cy - top; this.cy = top; } else if (this.cy > H - m) { py = this.cy - (H - m); this.cy = H - m; }
    if (px || py) this.map.panBy([px, py], { animate: false });
    this.cur.style.transform = `translate(${Math.round(this.cx)}px, ${Math.round(this.cy)}px)`;
    // Flugplatz unter dem Fadenkreuz hervorheben (wird mit Ⓐ als Startbasis gewählt)
    let best = null, bd = 28;
    for (const v of this.marks.values()) {
      const p = this.map.latLngToContainerPoint([v.a.lat, v.a.lon]);
      const d = Math.hypot(p.x - this.cx, p.y - this.cy);
      if (d < bd) { bd = d; best = v; }
    }
    if (best !== this.hot) {
      if (this.hot && this.hot.m.getElement()) this.hot.m.getElement().classList.remove('hot');
      this.hot = best;
      if (best && best.m.getElement()) best.m.getElement().classList.add('hot');
    }
    this.cur.classList.toggle('on', !!best);
  }
  zoomStep(d) {
    if (!this.map) return;
    this.showCursor();
    const z = Math.max(3, Math.min(19, Math.round(this.map.getZoom()) + d));
    this.map.setZoomAround(L.point(this.cx, this.cy), z, { animate: false });
  }
  pickAtCursor() {
    const now = performance.now();
    if (now - (this.lastPick || 0) < 300) return;   // Taste kommt auf Android teils doppelt an
    this.lastPick = now;
    if (this.hot) { const a = this.hot.a; this.choose({ lat: a.lat, lon: a.lon, name: a.name, airfield: true }); return; }
    const ll = this.map.containerPointToLatLng(L.point(this.cx, this.cy));
    this.choose({ lat: ll.lat, lon: ((ll.lng + 540) % 360) - 180, name: null });
  }
  padTick(dt, ps, device) {
    if (!this.map || !ps) return;
    const mag = Math.hypot(ps.lx, ps.ly);
    this.stickMag = mag;
    const zin = ps.rt > 0.5 || ps.ry < -0.6, zout = ps.lt > 0.5 || ps.ry > 0.6;
    if (mag > 0.08 || zin || zout) this.showCursor();
    if (!this.padMode) return;
    if (mag > 0.08) {
      const k = Math.min(1, mag), sp = 90 + 900 * k * k;   // feinfühlig am Anfang, schnell bei Vollausschlag
      this.cx += (ps.lx / mag) * k * sp * dt;
      this.cy += (ps.ly / mag) * k * sp * dt;
      this.placeCursor();
    }
    const zd = zin ? 1 : zout ? -1 : 0;
    this.zt = (this.zt || 0) - dt;
    if (zd && (zd !== this.zdir || this.zt <= 0)) { this.zoomStep(zd); this.zt = 0.45; }
    this.zdir = zd;
  }
  // Aktionen von Controller/Tastatur, solange die Kartenauswahl offen ist
  action(a) {
    const $ = (id) => document.getElementById(id);
    const pad = this.game.input && this.game.input.device === 'gamepad';
    const step = 70;
    switch (a) {
      case 'confirm':
        if (!this.padMode) this.showCursor(); else this.pickAtCursor();
        break;
      case 'pause':   // Gamepad ＋: Einsatzgebiet laden · Esc: zurück
        if (pad && this.sel) this.go(); else if (!pad) this.close();
        break;
      case 'crew': this.close(); break;   // Gamepad −
      case 'camera': {   // Ⓨ: Lage umschalten
        const m = $('g3d-mode'); m.value = m.value === 'combat' ? 'peace' : 'combat'; this.update();
        break;
      }
      case 'map': {   // Ⓧ: vom nächsten Flugplatz starten an/aus
        const c = $('g3d-nearfield'); if (!$('g3d-nearwrap').classList.contains('hidden')) c.checked = !c.checked;
        break;
      }
      case 'seat-prev': this.zoomStep(-1); break;
      case 'seat-next': case 'pad-r': this.zoomStep(1); break;
      case 'nav-up': case 'nav-down': case 'nav-left': case 'nav-right':
        if ((this.stickMag || 0) > 0.4) break;   // Stickbewegung erzeugt zusätzlich Menü-Navigation
        if (!this.padMode) { this.showCursor(); break; }
        if (a === 'nav-up') this.cy -= step; else if (a === 'nav-down') this.cy += step;
        else if (a === 'nav-left') this.cx -= step; else this.cx += step;
        this.placeCursor();
        break;
      default: break;
    }
  }
  status(t) { document.getElementById('g3d-status').textContent = t; }

  async build(prev) {
    const Lf = await leaflet();
    const $ = (id) => document.getElementById(id);
    const map = this.map = Lf.map('g3d-map', { zoomControl: true, attributionControl: true, worldCopyJump: true, keyboard: false })
      .setView(prev ? [prev.lat, prev.lon] : [48.9, 9.9], prev ? 11 : 6);
    map.attributionControl.setPrefix(false);
    // Hybridkarte: Google-Luftbild + Google-Beschriftung (Rückfall: Esri)
    try {
      const [sat, lab] = await Promise.all([google2D(SAT), google2D(LABELS)]);
      const o = { maxZoom: 21, maxNativeZoom: 20, tileSize: sat.size, zoomOffset: sat.size === 512 ? -1 : 0 };
      Lf.tileLayer(sat.url, { ...o, attribution: 'Kartendaten © Google' }).addTo(map);
      Lf.tileLayer(lab.url, { ...o, tileSize: lab.size, zoomOffset: lab.size === 512 ? -1 : 0 }).addTo(map);
    } catch (e) {
      console.warn('Google 2D', e);
      Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Luftbild © Esri' }).addTo(map);
      Lf.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(map);
      this.status('Google-Luftbild nicht erreichbar – Ersatzkarte (Esri). Die 3D-Ansicht braucht trotzdem Cesium ion.');
    }
    for (const a of AIRFIELDS) this.addField(a);
    map.on('click', (e) => this.choose({ lat: e.latlng.lat, lon: e.latlng.lng, name: null }));
    map.on('moveend', () => this.scanFields());
    map.on('zoomend moveend', () => { if (this.padMode && this.cur) this.placeCursor(); });
    // Maus/Touch auf der Karte: Fadenkreuz ausblenden
    map.on('mousedown touchstart', () => { if (this.padMode) { this.padMode = false; this.el.classList.remove('padmode'); } });
    if (prev) this.choose({ lat: prev.lat, lon: prev.lon, name: prev.startName, airfield: true, label: prev.label }, true);
    $('g3d-go').onclick = () => this.go();
    $('g3d-cancel').onclick = () => this.close();
    $('g3d-mode').onchange = () => this.update();
    $('g3d-nearfield').onchange = () => this.update();
    const search = $('g3d-search');
    search.onkeydown = (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); this.find(search.value); } };
    $('g3d-find').onclick = () => this.find(search.value);
    setTimeout(() => map.invalidateSize(), 50);
  }

  addField(a) {
    const key = a.lat.toFixed(3) + ',' + a.lon.toFixed(3);
    if (this.marks.has(key) || [...this.marks.values()].some((m) => distM(m.a, a) < 1500)) return;
    const icon = L.divIcon({ className: 'g3d-af' + (a.heli ? ' heli' : ''), html: `<span>✈</span><b></b>`, iconSize: [26, 26], iconAnchor: [13, 13] });
    const m = L.marker([a.lat, a.lon], { icon, title: a.name, keyboard: false }).addTo(this.map);
    m.getElement().querySelector('b').textContent = a.icao || a.name;
    m.on('click', (e) => { L.DomEvent.stopPropagation(e); this.choose({ lat: a.lat, lon: a.lon, name: a.name, airfield: true }); });
    this.marks.set(key, { m, a });
  }

  // Militärflugplätze aus OpenStreetMap für den sichtbaren Ausschnitt nachladen
  scanFields() {
    clearTimeout(this.scanT);
    if (!this.map || this.map.getZoom() < 7) return;
    this.scanT = setTimeout(async () => {
      const b = this.map.getBounds();
      const k = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map((v) => v.toFixed(1)).join();
      if (k === this.lastScan) return;
      this.lastScan = k;
      try { for (const a of await airfieldsInBox(b.getSouth(), b.getWest(), b.getNorth(), b.getEast())) this.addField(a); } catch (e) { /* offline */ }
    }, 900);
  }

  async find(text) {
    text = (text || '').trim();
    if (!text) return;
    const m = /^\s*(-?\d+(?:\.\d+)?)[ ,;]+(-?\d+(?:\.\d+)?)\s*$/.exec(text);
    if (m) { this.map.setView([+m[1], +m[2]], 12); this.choose({ lat: +m[1], lon: +m[2], name: null }); return; }
    this.status('Suche …');
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=de&q=${encodeURIComponent(text)}`);
      const j = await r.json();
      if (!j.length) { this.status('Nichts gefunden.'); return; }
      this.map.setView([+j[0].lat, +j[0].lon], 12);
      this.choose({ lat: +j[0].lat, lon: +j[0].lon, name: j[0].display_name.split(',')[0] });
    } catch (e) { this.status('Suche nicht erreichbar.'); }
  }

  choose(sel, quiet = false) {
    this.sel = sel;
    if (!this.pin) this.pin = L.circleMarker([sel.lat, sel.lon], { radius: 9, color: '#ffd257', weight: 3, fillOpacity: 0.25 }).addTo(this.map);
    else this.pin.setLatLng([sel.lat, sel.lon]);
    if (!quiet) this.status('');
    this.update();
  }

  update() {
    const $ = (id) => document.getElementById(id);
    const s = this.sel;
    $('g3d-sel').textContent = s ? (s.name || 'Gewählter Ort') + ' · ' + fmtLatLon(s.lat, s.lon) : 'Noch kein Ort gewählt';
    $('g3d-nearwrap').classList.toggle('hidden', !s || !!s.airfield);
    $('g3d-go').disabled = !s;
  }

  async go() {
    const s = this.sel;
    if (!s || this.busy) return;
    this.busy = true;
    const $ = (id) => document.getElementById(id);
    $('g3d-go').disabled = true;
    try {
      const cfg = await buildArea({ ...s, label: s.name || fmtLatLon(s.lat, s.lon), mode: $('g3d-mode').value, useAirfield: $('g3d-nearfield').checked }, (t) => this.status(t));
      saveCfg(cfg);
      this.status(`Start: ${cfg.startName} · ${cfg.hospitals.length} Krankenhäuser · Kartengröße ${Math.round(cfg.size / 1000)} km`);
      this.game.switchMap('google3d', null, true);
    } catch (e) {
      this.status('Fehler: ' + (e.message || e));
      $('g3d-go').disabled = false;
    }
    this.busy = false;
  }
}
