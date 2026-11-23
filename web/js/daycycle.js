// Tageszeit im Zeitraffer (Karriere-Modus): Sonne wandert, Himmel, Licht und Nebel gehen fließend
// über Sonnenaufgang/-untergang (Goldene Stunde, Abendrot, Dämmerung) in die Nacht über und zurück.
import * as THREE from './lib/three.module.min.js';
import { T } from './theme.js';
import { ENV } from './gfx.js';
import { smoothstep, clamp } from './util.js';

const SEC_DAY = 100;     // Echtzeit-Sekunden pro Spielstunde am Tag (06–18 Uhr = 20 min)
const SEC_NIGHT = 50;    // nachts schneller (18–06 Uhr = 10 min)
const MAX_EL = 1.05;     // höchster Sonnenstand (~60°)

// Farbstimmungen
const C = (h) => new THREE.Color(h);
const NIGHT = { top: C(0x02040b), horizon: C(0x0d1418), fog: C(0x0b111c), hemiSky: C(0x4a5a80), hemiGround: C(0x14161c), sun: C(0xb0c0ff) };
const DUSK = { top: C(0x243058), horizon: C(0xe8854a), fog: C(0xa98a7c), hemiSky: C(0xd8a070), hemiGround: C(0x6a4a3a), sun: C(0xff9a50) };
const BLUE = { top: C(0x101a3a), horizon: C(0x4a4a6e), fog: C(0x3a3e58), hemiSky: C(0x6a74a0), hemiGround: C(0x24242e), sun: C(0xc07a60) };

export class DayCycle {
  constructor(game) {
    this.g = game;
    this.active = false;
    this.tod = 6.3;           // Uhrzeit in Stunden
    this.dayness = 1;
    this.sunVec = new THREE.Vector3();
    this.moonDir = new THREE.Vector3(0.35, 0.8, -0.45).normalize();
    this.day = null;
    this.envT = 0; this.saveT = 0; this.netT = 0;
    this.phase = null;
  }

  // Tagesfarben der Karte (einmalig, damit Wetter/Nacht sie nicht verfälschen)
  dayPal() {
    if (!this.day) {
      const s = T.sky;
      this.day = { top: C(s.top), horizon: C(s.horizon), fog: C(s.fog), hemiSky: C(s.hemiSky), hemiGround: C(s.hemiGround), sun: C(s.sun), hemi: s.hemi, sunI: s.sunI };
    }
    return this.day;
  }

  start(tod) {
    this.active = true;
    if (tod != null && isFinite(tod)) this.tod = ((tod % 24) + 24) % 24;
    this.phase = null;
    this.envT = 0;
    this.update(0, true);
  }
  stop() { this.active = false; }

  clock() {
    const h = Math.floor(this.tod), m = Math.floor((this.tod - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  // Sonnenstand: Aufgang 06:00 im Osten, Höchststand 12:00 im Süden, Untergang 18:00 im Westen
  sunPos(tod) {
    const ph = ((tod - 6) / 12) * Math.PI;        // 0 Aufgang … π Untergang (Nacht: π … 2π)
    const el = Math.sin(ph) * MAX_EL;
    const az = ph;                                  // läuft gleichmäßig von Ost über Süd nach West
    const ce = Math.cos(el);
    // Ost = +x, Süd = +z (leicht schräg, damit die Schatten nicht genau entlang der Achsen fallen)
    this.sunVec.set(Math.cos(az) * ce, Math.sin(el), Math.sin(az) * ce * 0.8 + 0.25 * ce).normalize();
    return Math.sin(el);
  }

  update(dt, force = false) {
    if (!this.active) return;
    const g = this.g, ns = g.nightSys;
    const night0 = this.tod >= 18 || this.tod < 6;
    if (dt > 0) this.tod = (this.tod + dt / (night0 ? SEC_NIGHT : SEC_DAY)) % 24;
    const se = this.sunPos(this.tod);                       // Sinus der Sonnenhöhe (−1 … 1)
    const D = this.dayPal();
    // Tageslicht, Goldene Stunde/Abendrot und blaue Stunde
    const day = smoothstep(-0.1, 0.28, se);
    const gold = smoothstep(-0.14, 0.0, se) * (1 - smoothstep(0.04, 0.3, se));
    const blue = smoothstep(-0.3, -0.12, se) * (1 - smoothstep(-0.1, 0.0, se));
    this.dayness = day;

    // Nachtbetrieb (Sterne, NVG, Landescheinwerfer) mit Hysterese
    if (!ns.night && se < -0.09) { ns.set(true); this.announce('dusk'); }
    else if (ns.night && se > -0.07) { ns.set(false); this.announce('dawn'); }

    // Farben mischen: Nacht → blaue Stunde → Abendrot → Tag
    const mix = (key, out) => out.copy(NIGHT[key]).lerp(BLUE[key], blue).lerp(D[key], day).lerp(DUSK[key], gold * (key === 'top' ? 0.4 : key === 'horizon' ? 0.75 : 0.8));
    const sky = g.world.sky.material.uniforms;
    mix('top', sky.top.value); mix('horizon', sky.horizon.value); mix('fog', g.scene.fog.color);
    mix('hemiSky', g.hemi.color); mix('hemiGround', g.hemi.groundColor); mix('sun', g.sun.color);
    if (sky.sunCol) sky.sunCol.value.copy(D.sun).lerp(DUSK.sun, smoothstep(0.35, 0.02, se));
    if (sky.sunDir) sky.sunDir.value.copy(this.sunVec);
    if (sky.glow) sky.glow.value = gold * 1.2 + blue * 0.25;

    // Lichtstärken: Sonne geht am Horizont aus, dann übernimmt der Mond
    const sunK = smoothstep(-0.03, 0.22, se);
    const moonK = 1 - smoothstep(-0.2, -0.04, se);
    ns.baseHemi = D.hemi * (0.35 + 0.65 * day) * (1 + 0.25 * gold) * (1 - moonK) + 0.6 * moonK;
    ns.baseSun = D.sunI * sunK * (1 - 0.35 * gold) + 0.7 * moonK;
    // Lichtrichtung: Sonne, im Dunkeln der Mond (Wechsel, wenn beide fast aus sind)
    g.sunDir.copy(se > -0.04 ? this.sunVec : this.moonDir);
    if (g.sunDir.y < 0.12) { g.sunDir.y = 0.12; g.sunDir.normalize(); }

    // Sterne blenden weich ein und aus
    const starA = 1 - smoothstep(-0.2, -0.02, se);
    if (starA > 0.01) { const st = ns.stars(); st.visible = true; st.material.opacity = 0.85 * starA; }
    else if (ns.starPts) ns.starPts.visible = false;

    // Wolken: tags weiß, abends rosa-orange angestrahlt, nachts dunkel
    const W = g.lastW || null;
    const grey = W && W.grey ? W.grey : 0;
    const cc = this._cc || (this._cc = new THREE.Color());
    cc.set(0xf4f4f0).lerp(this._cg || (this._cg = C(0x6c7076)), grey * 0.8).lerp(this._cd || (this._cd = C(0xffa878)), gold * 0.75).multiplyScalar(0.12 + 0.88 * Math.max(day, gold * 0.8));
    const op = 0.08 + 0.92 * Math.max(day, gold);
    if (g.world.clouds && (force || Math.abs((this._op ?? -1) - op) > 0.004 || Math.abs((this._ccl ?? -1) - cc.r - cc.g * 3) > 0.004)) {
      this._op = op; this._ccl = cc.r + cc.g * 3;
      for (const c of g.world.clouds.children) { c.material.color.copy(cc); c.material.opacity = op * (0.55 + (c.id % 7) * 0.04); }
    }
    for (const p of [g.effects.smoke, g.effects.glow]) if (p && p.mat) p.mat.uniforms.fogColor.value.copy(g.scene.fog.color);

    // Spiegelungen gelegentlich nachziehen, Uhrzeit sichern und an Mitspieler schicken
    this.envT -= dt;
    if ((this.envT <= 0 || force) && ENV.update) { ENV.update(); this.envT = 12; }
    this.saveT -= dt;
    if (this.saveT <= 0 && g.role !== 'client' && g.career && g.career.on) { g.career.st.tod = this.tod; g.career.save(); this.saveT = 15; }
    this.netT -= dt;
    if (this.netT <= 0 && g.role === 'host' && g.net) { g.net.send({ t: 'tod', v: this.tod }); this.netT = 8; }
    const ck = document.getElementById('clock');
    if (ck) { const s = this.clock(); if (ck.textContent !== s) ck.textContent = s; }
  }

  announce(p) {
    if (this.phase === p) return;
    const first = this.phase === null;
    this.phase = p;
    if (first || this.g.state !== 'playing') return;
    if (p === 'dusk') this.g.radio('TOC: Die Sonne ist untergegangen – Nachtflugbetrieb. Nachtsichtgerät mit N.', 'TOC');
    else this.g.radio('TOC: Morgendämmerung – es wird hell, Tagflugbetrieb.', 'TOC');
  }
}

export const clampTod = (v) => clamp(+v || 0, 0, 24);
