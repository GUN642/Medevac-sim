// Google-3D-Karte: fotorealistische 3D-Kacheln (Google über Cesium ion) an einem frei gewählten Ort.
//
// Höhen für Flugphysik, Figuren und Landezonen entstehen, indem die geladenen Kacheln senkrecht von oben
// in ein kleines Bild gerendert werden (Höhe als Farbe kodiert, danach zurückgelesen):
//  - Nahfeld: 1 km um die Kamera, 2 m Raster, laufend aktualisiert (Gebäude, Bäume, Gelände)
//  - Erkundungsfelder: hochaufgelöste Ausschnitte um Landezonen, Krankenhäuser und den Flugplatz
//  - Fernfeld: ganze Karte grob (auch für die Lagekarte als Luftbild)
import * as THREE from './lib/three.module.min.js';
import { TilesRenderer, CesiumIonAuthPlugin, GoogleCloudAuthPlugin, GLTFExtensionsPlugin, UnloadTilesPlugin, DRACOLoader } from './lib/tiles3d.js';
import { World } from './world.js';
import { HALF, WORLD_SIZE } from './config.js';
import { T } from './theme.js';
import * as M from './models.js';
import * as A from './afgModels.js';
import { dist2, clamp } from './util.js';
import { fetchObstacles, Obstacles } from './realObstacles.js';
import { enuFrame, ionToken, googleKey, ION_ASSET_3D, fmtLatLon, mapTileSources } from './gmap.js';

let CFG = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NATO = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel', 'India', 'Juliet', 'Kilo', 'Lima', 'Mike', 'November', 'Oscar', 'Papa', 'Quebec', 'Romeo', 'Sierra', 'Tango'];

// Höhe (Meter) als 24-Bit-Zahl in RGB: (y + 1000) · 100
const HEIGHT_VS = 'varying float vY; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }';
const HEIGHT_FS = `precision highp float; varying float vY;
  void main(){
    float v = clamp(floor((vY + 1000.0) * 100.0 + 0.5), 0.0, 16777215.0);
    float r = floor(v / 65536.0); float g = floor((v - r * 65536.0) / 256.0); float b = v - r * 65536.0 - g * 256.0;
    gl_FragColor = vec4(r / 255.0, g / 255.0, b / 255.0, 1.0);
  }`;

export class GoogleWorld extends World {
  get rockColor() { return 0x77736a; }

  constructor(scene, quality, renderer, cfg) {
    CFG = cfg;
    super(scene, quality, 4242);
    this.renderer = renderer;
    this.setupTiles();
  }

  // ------------------------------------------------------------ Ersatz für die prozedurale Welt
  generateHeights() {
    this.cfg = CFG;
    this.real = true;
    this.geo = enuFrame(CFG.lat, CFG.lon);
    this.fob = { name: T.fobName, x: 0, z: 0, y: 0, r: 230 };
    this.hospitals = [];
    this.patches = [];
    this.near = null;
    this.far = null;
    this.mats = new Set();
    this.siteNo = 0;
    // Orte aus OpenStreetMap (Namen für Einsätze und Lagekarte)
    this.villages = (CFG.places || []).map((p) => { const q = this.geo.toGame(p.lat, p.lon); return { name: p.name, x: q.x, z: q.z, y: 0, big: p.big, real: true }; })
      .filter((v) => Math.abs(v.x) < HALF - 600 && Math.abs(v.z) < HALF - 600);
  }
  buildTerrain() { this.colors = new Float32Array(3); }
  buildWater() {
    // Wasser ist in den 3D-Kacheln enthalten – unsichtbare Fläche nur für die Materialhelfer
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshPhongMaterial({ color: 0x334444 }));
    this.water.visible = false;
  }
  buildFOB() {}
  buildVillages() {}
  buildTrees() { this.TC = 100; this.TN = 0; this.cellCache = new Map(); }
  updateTrees() {}
  treeContact() { return null; }
  trunkPush() {}
  treeTopAt() { return null; }
  inForest() { return 0; }
  isWater() { return false; }
  groundHeight(x, z) { return this.height(x, z); }
  groundColor(x, z, out) { return out.setRGB(0.12, 0.16, 0.08); }
  coverAt() { return 0.25; }
  ambushSpot() { return false; }
  dustAt() { return 0.5; }
  findWater() { return null; }
  peakNear() { return null; }
  renderMap(size) {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = '#3a4a2c'; x.fillRect(0, 0, size, size);
    return c;
  }
  attachObstacles(els) {
    if (!els) { this.obstMsg = 'Hindernisdaten (OpenStreetMap) nicht erreichbar – Leitungen und Windräder werden nicht angezeigt. Augen auf!'; return; }
    try {
      this.obst = new Obstacles(this, els);
      this.scene.add(this.obst.group);
      if (this.near) this.obst.reground(this.near);
      const n = (k) => this.obst.points.filter((p) => p.kind === k).length;
      const L = this.obst.lines.filter((l) => l.kind === 'power').length;
      this.obstMsg = `Luftfahrthindernisse im Einsatzgebiet: ${L} Hochspannungsleitungen, ${n('wind')} Windräder, ${n('mast') + n('tower') + n('chimney')} Masten/Türme.`;
    } catch (e) { console.warn('Hindernisse', e); this.obst = null; }
  }
  // Kollision/Warnung (Hubschrauber)
  wireDistance(p) { return this.obst ? this.obst.wireDistance(p) : 1e9; }
  obstacleDistance(p) { return this.obst ? this.obst.pointDistance(p) : null; }
  gridRef(x, z) { const p = this.geo.toLatLon(x, z); return fmtLatLon(p.lat, p.lon); }
  // Luftbildkacheln für die zoombare Lagekarte (null, solange noch nicht bekannt)
  mapTiles() {
    if (this.mt === undefined) { this.mt = null; if (!CFG.testUrl) mapTileSources().then((v) => { this.mt = v; }); }
    return this.mt;
  }
  makeParked(type, x, z, r) {
    const g = super.makeParked(type, x, z, r);
    g.position.y = this.padY(x, z, 6) + (g.position.y - this.fob.y);
    return g;
  }

  // ------------------------------------------------------------ 3D-Kacheln
  setupTiles() {
    const tiles = this.tiles = new TilesRenderer();
    const gk = googleKey();
    if (CFG.testUrl) tiles.rootURL = CFG.testUrl;   // lokaler Testdatensatz (automatische Tests)
    else if (gk) { tiles.rootURL = 'https://tile.googleapis.com/v1/3dtiles/root.json'; tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: gk, autoRefreshToken: true })); }
    else tiles.registerPlugin(new CesiumIonAuthPlugin({ apiToken: ionToken(), assetId: String(ION_ASSET_3D), autoRefreshToken: true }));
    const draco = new DRACOLoader().setDecoderPath('js/lib/draco/');
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    tiles.registerPlugin(new UnloadTilesPlugin());
    tiles.errorTarget = { minimal: 24, low: 18, medium: 12, high: 8 }[this.quality] || 12;
    tiles.lruCache.minSize = 900; tiles.lruCache.maxSize = 1600;
    const g = tiles.group;
    g.matrixAutoUpdate = false;
    g.matrix.set(...this.geo.matrix);
    g.updateMatrixWorld(true);
    this.scene.add(g);
    // Unbeleuchtete Materialien (Fotogrammetrie hat das Licht schon im Bild); Tönung folgt dem Tageslicht
    tiles.addEventListener('load-model', ({ scene }) => {
      scene.traverse((o) => {
        if (!o.isMesh) return;
        const old = o.material;
        const m = new THREE.MeshBasicMaterial({ map: old.map || null, color: old.map ? 0xffffff : (old.color || 0x808080), vertexColors: !!old.vertexColors });
        m.color.multiplyScalar(this.tint || 1);
        if (CFG.testUrl) m.side = THREE.DoubleSide;
        old.dispose && old.dispose();
        o.material = m;
        this.mats.add(m);
      });
      this.changed = true;
    });
    tiles.addEventListener('dispose-model', ({ scene }) => {
      scene.traverse((o) => { if (o.isMesh) this.mats.delete(o.material); });
      this.changed = true;
    });
    tiles.addEventListener('load-error', (e) => {
      const url = String(e.url || '');
      if (!this.tiles.root || /cesium|root|endpoint/.test(url)) this.error = e.error && e.error.message ? e.error.message : 'Kacheln nicht ladbar';
      console.warn('3D-Kacheln', e.error || e);
    });
    // Höhenpass
    this.hScene = new THREE.Scene();
    this.hMat = new THREE.ShaderMaterial({ vertexShader: HEIGHT_VS, fragmentShader: HEIGHT_FS, side: THREE.DoubleSide });
    this.rts = {};
  }

  // Wartet, bis die angeforderten Kacheln geladen sind (oder die Zeit abläuft)
  async waitTiles(timeout = 20000, minWait = 250, onRoot = null) {
    const t0 = performance.now();
    let calm = 0;
    while (performance.now() - t0 < timeout) {
      if (performance.now() - (this.lastUpd || 0) > 120) { this.tiles.update(); this.lastUpd = performance.now(); }
      await sleep(70);
      if (this.error && !this.tiles.root) return false;
      if (onRoot && this.tiles.root) { await onRoot(); onRoot = null; }
      const busy = !this.tiles.root || this.tiles.isLoading || this.tiles.stats.downloading + this.tiles.stats.parsing + this.tiles.stats.queued > 0;
      if (!busy && performance.now() - t0 > minWait) { if (++calm >= 3) return true; } else calm = 0;
    }
    return false;
  }

  orthoCam(cx, cz, S) {
    const cam = new THREE.OrthographicCamera(-S / 2, S / 2, S / 2, -S / 2, 10, 40000);
    cam.position.set(cx, 15000, cz);
    cam.up.set(0, 0, -1);
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld();
    return cam;
  }

  // Ausschnitt erkunden: Kacheln dafür laden und Höhen (optional Farben) auslesen
  async survey(cx, cz, S, N, opts = {}) {
    const cam = this.orthoCam(cx, cz, S);
    this.tiles.setCamera(cam);
    this.tiles.setResolution(cam, N, N);
    await this.waitTiles(opts.timeout || 20000, 250, opts.onRoot);
    const G = this.renderGrid(cam, cx, cz, S, N, opts.color);
    this.tiles.deleteCamera(cam);
    return G;
  }

  renderGrid(cam, cx, cz, S, N, color = false) {
    const r = this.renderer;
    const rt = this.rts[N] || (this.rts[N] = new THREE.WebGLRenderTarget(N, N, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
    const g = this.tiles.group, parent = g.parent;
    const oldRT = r.getRenderTarget(), oldC = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha();
    const xr = r.xr.enabled, sh = r.shadowMap.autoUpdate;
    r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    this.hScene.add(g);
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    this.hScene.overrideMaterial = this.hMat;
    r.render(this.hScene, cam);
    const buf = new Uint8Array(N * N * 4);
    r.readRenderTargetPixels(rt, 0, 0, N, N, buf);
    let col = null;
    if (color) {
      r.clear();
      this.hScene.overrideMaterial = null;
      r.render(this.hScene, cam);
      col = new Uint8Array(N * N * 4);
      r.readRenderTargetPixels(rt, 0, 0, N, N, col);
    }
    this.hScene.overrideMaterial = null;
    if (parent) parent.add(g); else this.scene.add(g);
    r.setRenderTarget(oldRT);
    r.setClearColor(oldC, oldA);
    r.xr.enabled = xr; r.shadowMap.autoUpdate = sh;
    // Zeile 0 des Bildes liegt im Süden (+z) – umdrehen, damit der Index mit z wächst
    const h = new Float32Array(N * N);
    let valid = 0;
    for (let j = 0; j < N; j++) {
      const row = (N - 1 - j) * N;
      for (let i = 0; i < N; i++) {
        const k = (j * N + i) * 4;
        if (buf[k + 3] === 0) { h[row + i] = NaN; continue; }
        h[row + i] = (buf[k] * 65536 + buf[k + 1] * 256 + buf[k + 2]) / 100 - 1000;
        valid++;
      }
    }
    let c2 = null;
    if (col) {
      c2 = new Uint8Array(N * N * 3);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = (j * N + i) * 4, o = ((N - 1 - j) * N + i) * 3;
        c2[o] = col[k]; c2[o + 1] = col[k + 1]; c2[o + 2] = col[k + 2];
      }
    }
    return { cx, cz, S, N, cell: S / N, x0: cx - S / 2, z0: cz - S / 2, h, col: c2, valid: valid / (N * N) };
  }

  // Bilinear aus einem Raster (NaN = keine Daten)
  sample(G, x, z) {
    const fx = (x - G.x0) / G.cell - 0.5, fz = (z - G.z0) / G.cell - 0.5;
    const N = G.N;
    if (!(fx >= 0 && fz >= 0 && fx <= N - 1 && fz <= N - 1)) return NaN;
    const i = Math.min(N - 2, Math.floor(fx)), j = Math.min(N - 2, Math.floor(fz));
    const u = fx - i, v = fz - j, h = G.h, k = j * N + i;
    const a = h[k], b = h[k + 1], c = h[k + N], d = h[k + N + 1];
    if (a === a && b === b && c === c && d === d) return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    const n = h[Math.round(fz) * N + Math.round(fx)];
    return n === n ? n : [a, b, c, d].find((q) => q === q) ?? NaN;
  }

  height(x, z) {
    let v;
    if (this.near) { v = this.sample(this.near, x, z); if (v === v) return v; }
    for (let i = this.patches.length - 1; i >= 0; i--) { v = this.sample(this.patches[i], x, z); if (v === v) return v; }
    if (this.far) { v = this.sample(this.far, x, z); if (v === v) return v; }
    return this.fob ? this.fob.y : 0;
  }

  // Ebene Stelle (Mittelwert) für Pads und Abstellplätze
  padY(x, z, r) {
    const hs = [];
    for (let k = 0; k < 9; k++) { const a = (k / 8) * Math.PI * 2, d = k ? r : 0; hs.push(this.height(x + Math.cos(a) * d, z + Math.sin(a) * d)); }
    hs.sort((a, b) => a - b);
    return hs[4];
  }

  // Ebenheit an einer Stelle: größte Abweichung im Radius r, Kante (Dach/Abbruch) und Hindernisse knapp außerhalb
  flatAt(G, x, z, r, opts = {}) {
    const h0 = this.sample(G, x, z);
    if (h0 !== h0) return null;
    let dev = 0;
    for (const rr of [r * 0.35, r * 0.7, r]) for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + rr;
      const h = this.sample(G, x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      if (h !== h) return null;
      dev = Math.max(dev, Math.abs(h - h0));
    }
    let up = 0, down = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2, rr = r + (opts.edge || 9);
      const h = this.sample(G, x + Math.cos(a) * rr, z + Math.sin(a) * rr);
      if (h !== h) continue;
      up = Math.max(up, h - h0); down = Math.max(down, h0 - h);
    }
    return { h0, dev, up, down };
  }
  // Farbe (linear, 0..1) gemittelt
  colorAt(G, x, z, r) {
    if (!G.col) return null;
    let R = 0, Gr = 0, B = 0, n = 0;
    for (let k = 0; k < 9; k++) {
      const a = (k / 8) * Math.PI * 2, d = k ? r : 0;
      const i = Math.round((x + Math.cos(a) * d - G.x0) / G.cell - 0.5), j = Math.round((z + Math.sin(a) * d - G.z0) / G.cell - 0.5);
      if (i < 0 || j < 0 || i >= G.N || j >= G.N) continue;
      const o = (j * G.N + i) * 3;
      R += G.col[o]; Gr += G.col[o + 1]; B += G.col[o + 2]; n++;
    }
    return n ? { r: R / n / 255, g: Gr / n / 255, b: B / n / 255 } : null;
  }

  // Landezone im Raster suchen (nahe x0/z0); roofOk: Dachlandeplatz erlaubt (Krankenhaus)
  findLz(G, x0, z0, opts = {}) {
    const r = opts.r || 20, step = opts.step || 6, maxDev = opts.maxDev || 1.1;
    const margin = r + 14, lim = G.S / 2 - margin;
    let best = null;
    for (let dz = -lim; dz <= lim; dz += step) for (let dx = -lim; dx <= lim; dx += step) {
      const x = G.cx + dx, z = G.cz + dz;
      const d0 = Math.hypot(x - x0, z - z0);
      if (opts.maxD && d0 > opts.maxD) continue;
      const f = this.flatAt(G, x, z, r);
      if (!f || f.dev > maxDev) continue;
      if (this.obst && !opts.roofOk && this.obst.clearance(x, z) < r + 40) continue;   // nicht unter Leitungen/neben Windrädern
      if (!opts.roofOk && f.down > 2.5) continue;       // Dachkante oder Abbruch
      if (f.up > (opts.upMax || 9)) continue;            // Gebäude/Wald zu dicht
      const c = this.colorAt(G, x, z, r * 0.6);
      if (c) {
        const lum = 0.3 * c.r + 0.55 * c.g + 0.15 * c.b;
        if (lum < 0.035 || (c.b > c.g * 1.08 && c.b > c.r * 1.1)) continue;   // Wasser / Schatten
      }
      const score = d0 + f.dev * 40 + f.up * 4;
      if (!best || score < best.score) best = { x, z, y: f.h0, score, dev: f.dev };
    }
    return best;
  }

  // ------------------------------------------------------------ Aufbau (beim Laden)
  async ready(step = async () => {}) {
    await step('Verbinde mit Google 3D (Cesium ion) …', 12);
    // Hochspannungsleitungen, Windräder, Masten (OpenStreetMap) parallel laden
    const obstP = CFG.testObst ? Promise.resolve(CFG.testObst)
      : fetchObstacles(CFG.lat, CFG.lon, Math.min(HALF, 22000)).catch((e) => { console.warn('Hindernisse', e); this.obstErr = String(e && e.message || e); return null; });
    // Flugplatz: Stützpunkt auf ebene Flächen legen
    const G0 = await this.survey(0, 0, 1200, 600, { color: true, timeout: 40000, onRoot: () => step('Lade Flugplatz (3D-Kacheln) …', 20) });
    if (!this.tiles.root) throw new Error(this.error || 'Google-3D-Kacheln nicht erreichbar');
    if (G0.valid < 0.05) throw new Error('keine 3D-Daten an diesem Ort');
    const ok = G0.valid > 0.5;
    this.near = G0;
    this.patches.push(G0);
    this.layoutFob(G0);
    this.buildBase();
    // Ganze Karte grob (Höhen und Lagekarte)
    await step('Lade Lagekarte …', 32);
    await this.surveyFar();
    await step('Lade Hochspannungsleitungen und Hindernisse …', 36);
    // höchstens 20 s warten – sonst später im Flug nachladen
    let late = true;
    const els = await Promise.race([obstP.then((v) => { late = false; return v; }), sleep(20000).then(() => null)]);
    if (!late) this.attachObstacles(els);
    else obstP.then((v) => { this.pendingObst = v || 'fail'; });
    // Krankenhäuser und erste Landezonen
    const hosp = (CFG.hospitals || []).map((h) => ({ ...h, ...this.hospGame(h) })).filter((h) => Math.abs(h.x) < HALF - 400 && Math.abs(h.z) < HALF - 400)
      .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
    this.hospQueue = hosp;
    this.siteQueue = this.siteCandidates();
    for (let i = 0; i < 2 && this.hospQueue.length; i++) { await step(`Krankenhaus: ${this.hospQueue[0].name} …`, 40 + i * 6); await this.nextHospital(); }
    for (let i = 0; i < 4 && this.siteQueue.length; i++) { await step(`Erkunde Landezonen (${i + 1}/4) …`, 52 + i * 6); await this.nextSite(); }
    // Rückfall: ohne erkundete Landezonen grobe Punkte im Umkreis (Höhe aus dem Fernfeld)
    for (let i = 0; this.sites.length < 3 && i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4, x = this.fob.x + Math.cos(a) * 3500, z = this.fob.z + Math.sin(a) * 3500;
      this.sites.push({ name: this.siteName({ x, z }), x, z, y: this.height(x, z), r: 40 });
    }
    for (const v of this.villages) v.y = this.height(v.x, v.z);
    this.mapCanvas = this.drawMap();
    this.background();
    return ok;
  }

  hospGame(h) {
    const p = this.geo.toGame(h.lat, h.lon), q = h.pad ? this.geo.toGame(h.pad.lat, h.pad.lon) : null;
    return { x: p.x, z: p.z, px: q ? q.x : null, pz: q ? q.z : null };
  }

  siteCandidates() {
    const out = [];
    const rng = this.rng;
    // Ringe um die Basis (2,5–11 km), dazu Orte aus OpenStreetMap (Landezone am Ortsrand)
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + rng() * 0.3, d = 2500 + rng() * 8500;
      out.push({ x: this.fob.x + Math.cos(a) * d, z: this.fob.z + Math.sin(a) * d });
    }
    for (const v of this.villages.slice(0, 8)) { const a = rng() * Math.PI * 2; out.push({ x: v.x + Math.cos(a) * 500, z: v.z + Math.sin(a) * 500, near: v.name }); }
    return out.filter((c) => Math.abs(c.x) < HALF - 600 && Math.abs(c.z) < HALF - 600).sort(() => rng() - 0.5);
  }

  siteName(c) {
    const v = c.near || this.villages.reduce((b, x) => (!b || dist2(x.x, x.z, c.x, c.z) < dist2(b.x, b.z, c.x, c.z) ? x : b), null)?.name;
    const n = NATO[this.siteNo++ % NATO.length];
    return v ? `LZ ${n} (bei ${v})` : `LZ ${n}`;
  }

  async nextSite() {
    const c = this.siteQueue.shift();
    if (!c) return;
    const G = await this.survey(c.x, c.z, 460, 300, { color: true });
    if (G.valid < 0.5) return;
    const lz = this.findLz(G, c.x, c.z, { r: 22 });
    G.col = null;
    if (!lz) return;
    this.patches.push(G);
    this.trimPatches();
    if (this.sites.some((s) => dist2(s.x, s.z, lz.x, lz.z) < 700)) return;
    this.sites.push({ name: this.siteName({ ...c, x: lz.x, z: lz.z }), x: lz.x, z: lz.z, y: lz.y, r: 40 });
  }

  async nextHospital() {
    const h = this.hospQueue.shift();
    if (!h) return;
    const cx = h.px ?? h.x, cz = h.pz ?? h.z;
    const G = await this.survey(cx, cz, 520, 400, { color: true });
    if (G.valid < 0.4) return;
    let lz = h.px != null ? this.findLz(G, cx, cz, { r: 11, step: 3, maxDev: 0.9, roofOk: true, upMax: 14, maxD: 60 }) : null;
    if (!lz) lz = this.findLz(G, h.x, h.z, { r: 15, step: 5, maxDev: 1.1, upMax: 12, maxD: 240 });
    if (!lz) lz = this.findLz(G, h.x, h.z, { r: 12, step: 4, maxDev: 1.4, roofOk: true, upMax: 16 });
    G.col = null;
    if (!lz) return;
    this.patches.push(G);
    this.trimPatches();
    this.hospitals.push({ name: h.name, x: lz.x, z: lz.z, y: lz.y, door: { x: h.x, z: h.z }, pad: h.px != null && Math.hypot(lz.x - cx, lz.z - cz) < 40 });
    this.mapCanvas = this.drawMap();
  }

  trimPatches() {
    // Erste Fläche (Flugplatz) bleibt, sonst höchstens 40 Erkundungsfelder
    while (this.patches.length > 40) this.patches.splice(1, 1);
  }

  async surveyFar() {
    const S = WORLD_SIZE, N = 1024;
    const G = await this.survey(0, 0, S, N, { color: true, timeout: 25000 });
    this.far = G;
    this.farCol = G.col;
    G.col = null;
  }

  // Im laufenden Spiel weitere Landezonen und Krankenhäuser erkunden
  async background() {
    await sleep(4000);
    while (this.hospQueue.length || (this.siteQueue.length && this.sites.length < 14)) {
      try {
        if (this.hospQueue.length && (this.hospitals.length < 3 || this.sites.length >= 8)) await this.nextHospital();
        else await this.nextSite();
      } catch (e) { console.warn('Erkundung', e); }
      await sleep(1500);
    }
  }

  // Stützpunkt-Layout: Pads, Lazarett, Tankwagen auf ebenen Flächen nahe dem Flugplatzmittelpunkt
  layoutFob(G) {
    const L = [
      ['troop', 0, 40, 13], ['med', -64, -22, 13], ['pol', 64, -22, 13], ['h2', -46, 100, 12], ['h3', 46, 100, 12],
      ['hosp', -64, -66, 9], ['truck', 88, -18, 6],
    ];
    let best = null;
    for (let ring = 0; ring <= 380 && !best; ring += 40) {
      const n = ring ? Math.round((2 * Math.PI * ring) / 40) : 1;
      for (let s = 0; s < n && !best; s++) {
        const a0 = (s / n) * Math.PI * 2, cx = Math.cos(a0) * ring, cz = Math.sin(a0) * ring;
        for (let rot = 0; rot < Math.PI * 2 - 0.01 && !best; rot += Math.PI / 6) {
          const c = Math.cos(rot), sn = Math.sin(rot);
          let ok = true, devSum = 0;
          for (const [, lx, lz, r] of L) {
            const x = cx + lx * c - lz * sn, z = cz + lx * sn + lz * c;
            const f = this.flatAt(G, x, z, r, { edge: 6 });
            if (!f || f.dev > 0.9 || f.up > 3.5 || f.down > 2.5) { ok = false; break; }
            devSum += f.dev;
          }
          if (ok) best = { cx, cz, rot, devSum };
        }
      }
    }
    if (!best) best = { cx: 0, cz: 0, rot: 0 };
    this.fobRot = best.rot;
    const f = this.fob;
    f.x = best.cx; f.z = best.cz;
    f.y = this.padY(f.x, f.z, 10);
    f.name = T.fobName;
  }

  // Lokaler Versatz im Stützpunkt -> Welt
  fobPt(lx, lz) {
    const c = Math.cos(this.fobRot || 0), s = Math.sin(this.fobRot || 0), f = this.fob;
    return { x: f.x + lx * c - lz * s, z: f.z + lx * s + lz * c };
  }

  buildBase() {
    const f = this.fob, rot = this.fobRot || 0;
    const parts = [];
    const add = (list, lx, lz, r = 0, rad = 8) => {
      const p = this.fobPt(lx, lz);
      M.placeParts(list, p.x, this.padY(p.x, p.z, rad) + 0.05, p.z, r + rot);
      parts.push(...list);
      return p;
    };
    const pad = (name, lx, lz) => { const p = this.fobPt(lx, lz); return { x: p.x, z: p.z, name }; };
    f.pads = { troop: pad('H1', 0, 40), med: pad('MED', -64, -22), pol: pad('POL', 64, -22), h2: pad('H2', -46, 100) };
    add(A.padAfg('troop', 26), 0, 40, 0, 12);
    add(A.padAfg('med', 26), -64, -22, 0, 12);
    add(A.padAfg('pol', 26), 64, -22, 0, 12);
    add(A.padAfg('troop', 24), -46, 100, 0, 11);
    add(A.padAfg('troop', 24), 46, 100, 0, 11);
    add(M.hospitalParts(), -64, -66, Math.PI, 8);
    f.hospitalDoor = this.fobPt(-64, -56);
    add(A.fuelTruckAfg(), 88, -18, 0.1, 5);
    f.truck = this.fobPt(88, -18);
    add(M.bladderParts(), 104, -44, 0.2, 5);
    for (let i = 0; i < 3; i++) add(A.containerParts(0x6a7058), -14 + i * 3, -16, 0, 3);
    add(A.tentAfg(6, 10, 3.2, 0x7d7a5c), -110, 20, 0, 6);
    add(A.tentAfg(6, 10, 3.2, 0x7d7a5c), -110, 40, 0, 6);
    f.launchers = [];
    this.fobMesh = new THREE.Mesh(M.worldUV(M.merge(parts)), M.vcGrainMat);
    this.fobMesh.castShadow = this.fobMesh.receiveShadow = true;
    this.scene.add(this.fobMesh);
    for (const p of Object.values(f.pads)) this.flats.push({ x: p.x, z: p.z, r: 14, blend: 0, kind: 'fob' });
    const fl = this.fobPt(12, -5);
    const fy = f.y;
    f.y = this.padY(fl.x, fl.z, 2);
    this.buildFlag(fl.x, fl.z, (x) => { x.fillStyle = '#000'; x.fillRect(0, 0, 190, 34); x.fillStyle = '#dd0000'; x.fillRect(0, 33, 190, 34); x.fillStyle = '#ffce00'; x.fillRect(0, 66, 190, 34); });
    f.y = fy;
    const p1 = this.fobPt(-46, 100), p2 = this.fobPt(46, 100);
    this.buildParked([[p1.x - f.x, p1.z - f.z, 0.3 + rot], [p2.x - f.x, p2.z - f.z, -0.2 + rot]]);
    this.fobFigures = [];
    for (const [lx, lz] of [[5, -8], [-25, -5], [48, -40], [-55, -46], [-5, 30], [20, 15]]) {
      const fig = new M.Figure(T.friend());
      const p = this.fobPt(lx, lz);
      fig.group.position.set(p.x, this.height(p.x, p.z), p.z);
      fig.group.rotation.y = this.rng() * Math.PI * 2;
      this.scene.add(fig.group);
      this.fobFigures.push(fig);
    }
  }

  // Freie Fläche (Absetzpunkte, Suche, Aufklärung): erkundete Landezonen, die gerade nicht genutzt werden
  findClearing(rng, minFob = 3000, maxFob = 5600, avoid = []) {
    const f = this.fob;
    const free = this.sites.filter((s) => !avoid.some((a) => dist2(a.x, a.z, s.x, s.z) < 700));
    const inR = free.filter((s) => { const d = dist2(s.x, s.z, f.x, f.z); return d > minFob * 0.5 && d < maxFob * 2.2; });
    const pool = inR.length ? inR : free.length ? free : this.sites;
    if (!pool.length) return null;
    const s = pool[Math.floor(rng() * pool.length)];
    const a = rng() * Math.PI * 2;
    return { x: s.x + Math.cos(a) * 4, z: s.z + Math.sin(a) * 4, y: s.y };
  }

  // Lagekarte: Luftbild aus dem Fernfeld, Krankenhäuser als rote Kreuze
  drawMap() {
    const G = this.far;
    const size = 1024;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    x.fillStyle = '#3a4a2c'; x.fillRect(0, 0, size, size);
    if (G && this.farCol) {
      const img = x.createImageData(G.N, G.N), col = this.farCol;
      const lut = new Uint8Array(256);
      for (let i = 0; i < 256; i++) lut[i] = Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.2) * 255 * 1.05));
      for (let i = 0, n = G.N * G.N; i < n; i++) {
        const ok = G.h[i] === G.h[i];
        img.data[i * 4] = ok ? lut[col[i * 3]] : 58; img.data[i * 4 + 1] = ok ? lut[col[i * 3 + 1]] : 74; img.data[i * 4 + 2] = ok ? lut[col[i * 3 + 2]] : 44; img.data[i * 4 + 3] = 255;
      }
      const tmp = document.createElement('canvas');
      tmp.width = tmp.height = G.N;
      tmp.getContext('2d').putImageData(img, 0, 0);
      x.drawImage(tmp, 0, 0, size, size);
    }
    const toPx = (v) => ((v + HALF) / WORLD_SIZE) * size;
    for (const h of this.hospitals) {
      const px = toPx(h.x), pz = toPx(h.z);
      x.fillStyle = '#fff'; x.fillRect(px - 6, pz - 6, 12, 12);
      x.fillStyle = '#d22'; x.fillRect(px - 5, pz - 1.6, 10, 3.2); x.fillRect(px - 1.6, pz - 5, 3.2, 10);
      x.font = 'bold 13px Arial'; x.fillStyle = '#fff'; x.strokeStyle = 'rgba(0,0,0,0.7)'; x.lineWidth = 3;
      x.strokeText(h.name, px + 9, pz + 4); x.fillText(h.name, px + 9, pz + 4);
    }
    return c;
  }

  // ------------------------------------------------------------ Laufzeit
  update(dt, t, camera) {
    super.update(dt, t, camera);
    const tiles = this.tiles;
    if (!this.mainCam || this.mainCam !== camera) {
      if (this.mainCam) tiles.deleteCamera(this.mainCam);
      this.mainCam = camera;
      tiles.setCamera(camera);
    }
    tiles.setResolutionFromRenderer(camera, this.renderer);
    camera.updateMatrixWorld();
    // Nahfeld folgt der Kamera (1 km, 2 m Raster)
    const p = camera.position, S = 1024, N = this.quality === 'low' || this.quality === 'minimal' ? 320 : 512;
    if (!this.nearCam || dist2(p.x, p.z, this.nearCam.userData.cx, this.nearCam.userData.cz) > 220) {
      const cx = Math.round(p.x / 32) * 32, cz = Math.round(p.z / 32) * 32;
      if (this.nearCam) tiles.deleteCamera(this.nearCam);
      this.nearCam = this.orthoCam(cx, cz, S);
      this.nearCam.userData = { cx, cz };
      tiles.setCamera(this.nearCam);
      tiles.setResolution(this.nearCam, N, N);
      this.nearDue = 0;
      this.changed = true;
    }
    tiles.update();
    this.lastUpd = performance.now();
    this.nearDue -= dt;
    if (this.changed && this.nearDue <= 0) {
      this.changed = false;
      this.nearDue = 0.6;
      const c = this.nearCam.userData;
      const G = this.renderGrid(this.nearCam, c.cx, c.cz, S, N);
      // Lücken (noch nicht geladen) aus dem bisherigen Wissen auffüllen
      const old = this.near;
      for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
        if (G.h[k] === G.h[k]) continue;
        const x = G.x0 + (i + 0.5) * G.cell, z = G.z0 + (j + 0.5) * G.cell;
        let v = old ? this.sample(old, x, z) : NaN;
        if (v !== v) for (let q = this.patches.length - 1; q >= 0 && v !== v; q--) v = this.sample(this.patches[q], x, z);
        G.h[k] = v;
      }
      this.near = G;
      if (this.obst) this.obst.reground(G);
    }
    // Tageslicht: unbeleuchtete Kacheln mit der Umgebungshelligkeit tönen
    const g = this.game;
    if (g && g.hemi) {
      const k = clamp(g.hemi.intensity / (T.sky.hemi || 1.3), 0.05, 1.15);
      if (Math.abs(k - (this.tint || 1)) > 0.01) {
        this.tint = k;
        for (const m of this.mats) m.color.setScalar(k);
      }
    }
    // Wolken: 16-km-Feld um die Kamera (sonst wären sie auf der großen Karte kaum zu sehen), Höhe über der Basis
    if (this.clouds) {
      const cg = this.clouds, B = 8000;
      cg.position.y = (this.fob.y || 0) - 250;
      for (const c of cg.children) {
        const wx = c.position.x + cg.position.x, wz = c.position.z + cg.position.z;
        if (wx - camera.position.x > B) c.position.x -= 2 * B; else if (camera.position.x - wx > B) c.position.x += 2 * B;
        if (wz - camera.position.z > B) c.position.z -= 2 * B; else if (camera.position.z - wz > B) c.position.z += 2 * B;
      }
    }
    if (this.pendingObst) { const v = this.pendingObst; this.pendingObst = null; this.attachObstacles(v === 'fail' ? null : v); }
    if (this.obstMsg && g && g.state === 'playing' && g.radio) { g.radio(this.obstMsg, 'TOC'); this.obstMsg = null; }
    if (this.obst) this.obst.update(dt, t, camera, clamp((0.6 - (this.tint || 1)) / 0.35, 0, 1));
    // Quellenangabe (Google und Datenlieferanten) ab und zu erneuern
    this.attrT = (this.attrT || 0) - dt;
    if (this.attrT <= 0) {
      this.attrT = 3;
      const el = document.getElementById('g3d-attrib');
      if (el) {
        const a = [];
        try { tiles.getAttributions(a); } catch (e) { /* egal */ }
        const txt = a.filter((x) => x.type === 'string').map((x) => x.value).join(' · ');
        const s = 'Google' + (txt ? ' · ' + txt : '');
        if (el.textContent !== s) el.textContent = s;
        el.classList.remove('hidden');
      }
    }
  }
}
