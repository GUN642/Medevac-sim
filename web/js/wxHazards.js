// Wetter mit Folgen:
//  - Böen in Bodennähe: plötzliche Windstöße beim Landen und Schweben (je stärker der Wind, desto heftiger)
//  - Vereisung (Norwegen): in Schnee und Wolken setzt der Rotor Eis an – Leistung sinkt, bis man tiefer/aus dem Niederschlag fliegt
//  - Gewitterzellen: bei Gewitterlagen ziehen 2–3 Zellen übers Gebiet – darin Sturmböen, Fallwinde und Blitzeinschläge. Ausweichen!
// Zellen sind aus der Spielzeit abgeleitet und damit bei allen Mitspielern gleich.
import * as THREE from './lib/three.module.min.js';
import { T } from './theme.js';
import { clamp, rand, dist2, bearing, fmtBearing, fmtDist } from './util.js';
import { HALF } from './config.js';

// kleiner deterministischer Zufall
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

export class WxHazards {
  constructor(game) {
    this.g = game;
    this.cells = [];
    this.win = null;
    this.burst = null; this.burstT = 8;
    this.vec = new THREE.Vector3();
    this.iceWarn = 0; this.cellWarn = 0;
  }

  // ------------------------------------------------------------ Gewitterzellen
  syncCells(time, thunder) {
    const ws = this.g.weatherSys;
    const period = ws ? ws.period : 1000;
    const win = thunder ? Math.floor(time / period) : null;
    if (win !== this.win) {
      this.clearCells();
      this.win = win;
      if (win != null) this.makeCells(win);
    }
    if (!this.cells.length) return;
    const t = time - win * period;
    for (const c of this.cells) {
      let x = c.x0 + c.vx * t, z = c.z0 + c.vz * t;
      const L = HALF - 400;
      x = ((x + L) % (2 * L) + 2 * L) % (2 * L) - L; z = ((z + L) % (2 * L) + 2 * L) % (2 * L) - L;
      c.x = x; c.z = z;
      c.obj.position.set(x, 0, z);
    }
  }

  makeCells(win) {
    const g = this.g, w = g.world, R = rng(win * 7919 + T.id.length * 131 + 17);
    const n = 2 + Math.floor(R() * 2);
    const dir = R() * Math.PI * 2, sp = 2 + R() * 3;
    const fob = w.fob;
    for (let i = 0; i < n; i++) {
      let x = 0, z = 0;
      for (let k = 0; k < 40; k++) {
        x = (R() * 2 - 1) * (HALF - 700); z = (R() * 2 - 1) * (HALF - 700);
        if (dist2(x, z, fob.x, fob.z) > 1500 && this.cells.every((c) => dist2(x, z, c.x0, c.z0) > 1400)) break;
      }
      const r = 380 + R() * 240;
      const c = { x0: x, z0: z, x, z, r, vx: Math.cos(dir) * sp, vz: Math.sin(dir) * sp, obj: this.cellMesh(r), boltT: 2 + R() * 5 };
      g.scene.add(c.obj);
      this.cells.push(c);
    }
  }

  cellMesh(r) {
    const grp = new THREE.Group();
    const dark = new THREE.MeshLambertMaterial({ color: 0x4a505a, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    const mid = new THREE.MeshLambertMaterial({ color: 0x5e6570, transparent: true, opacity: 0.72, depthWrite: false, fog: false });
    const shaft = new THREE.MeshBasicMaterial({ color: 0x4d5560, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide });
    // Regenvorhang unter der Wolke
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.82, 560, 20, 1, true), shaft);
    s.position.y = 240; grp.add(s);
    // Wolkenturm und Amboss
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.95, 700, 16), dark);
    body.position.y = 850; grp.add(body);
    for (let k = 0; k < 6; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(r * (0.45 + 0.15 * (k % 3)), 12, 8), k % 2 ? mid : dark);
      const a = k / 6 * Math.PI * 2;
      b.position.set(Math.cos(a) * r * 0.6, 560 + (k % 3) * 220, Math.sin(a) * r * 0.6); b.scale.y = 0.7; grp.add(b);
    }
    const anvil = new THREE.Mesh(new THREE.SphereGeometry(r * 1.5, 18, 8), mid);
    anvil.scale.y = 0.18; anvil.position.y = 1230; grp.add(anvil);
    grp.userData.mats = [dark, mid, shaft];
    return grp;
  }

  clearCells() {
    for (const c of this.cells) {
      this.g.scene.remove(c.obj);
      c.obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      c.obj.userData.mats.forEach((m) => m.dispose());
    }
    this.cells = [];
  }

  nearestCell(x, z) {
    let best = null, bd = 1e9;
    for (const c of this.cells) { const d = dist2(x, z, c.x, c.z) - c.r; if (d < bd) { bd = d; best = c; } }
    return best ? { c: best, edge: bd } : null;
  }

  // ------------------------------------------------------------ pro Frame
  update(dt) {
    const g = this.g, W = g.lastW || {};
    this.syncCells(g.time, !!W.thunder && g.settings.weather !== false);
    // Blitze aus den Zellen (Optik, bei allen)
    for (const c of this.cells) {
      c.boltT -= dt;
      const m = c.obj.userData.mats[0];
      m.emissive = m.emissive || new THREE.Color(0);
      m.emissive.setScalar(Math.max(0, (c.flash || 0)));
      c.flash = Math.max(0, (c.flash || 0) - dt * 3);
      if (c.boltT <= 0) { c.boltT = 1.5 + rand() * 4; c.flash = 0.6; }
    }
    for (const h of g.helis) {
      if (!g.owns(h.index) || h.crashed) { h.wxA = null; continue; }
      this.applyTo(h, dt, W);
    }
  }

  applyTo(h, dt, W) {
    const g = this.g, a = h.wxA || (h.wxA = new THREE.Vector3());
    a.set(0, 0, 0);
    h.cellK = 0;
    if (h.contact) { this.updateIce(h, dt, W); return; }
    const t = g.time;
    // Böen in Bodennähe: kurze, kräftige Stöße unter 60 m
    const gust = T.gusts || 0;
    if (gust > 0.35 && h.agl < 60 && h.agl > 1) {
      if (!this.burst) {
        this.burstT -= dt;
        if (this.burstT <= 0) {
          const d = rand() * Math.PI * 2;
          this.burst = { x: Math.cos(d), z: Math.sin(d), t: 0, dur: 1.2 + rand() * 1.2, k: (1.6 + rand() * 1.6) * Math.min(1.8, gust) };
          if (h === g.heli && h.agl < 25 && rand() < 0.5) g.radioOnce('boe', 20, rand.pick(['Crew: Böe!', 'Crew: Vorsicht, Böe – gegenhalten!', 'Crew: Windstoß von der Seite!']), 'Crew', false, true);
        }
      }
    }
    if (this.burst) {
      const B = this.burst;
      B.t += dt;
      const env = Math.sin(Math.PI * clamp(B.t / B.dur, 0, 1));
      const low = clamp(1 - h.agl / 60, 0.2, 1);
      a.x += B.x * B.k * env * low * 2.2; a.z += B.z * B.k * env * low * 2.2; a.y -= env * low * B.k * 0.6;
      if (B.t >= B.dur) { this.burst = null; this.burstT = (8 + rand() * 14) / Math.max(0.5, gust); }
    }
    // Gewitterzelle
    const nc = this.nearestCell(h.pos.x, h.pos.z);
    if (nc && nc.edge < nc.c.r * 0.4) {
      const k = clamp(1 - (nc.edge + nc.c.r) / (nc.c.r * 1.4), 0, 1);   // 1 in der Mitte, 0 außerhalb des Randbereichs
      h.cellK = k;
      a.x += (Math.sin(t * 1.7 + 1) + 0.7 * Math.sin(t * 4.1)) * 6 * k;
      a.z += (Math.cos(t * 1.3) + 0.7 * Math.sin(t * 3.3 + 2)) * 6 * k;
      a.y += (-4.5 + Math.sin(t * 2.2) * 5) * k;   // Fallwinde
      // Blitzeinschlag
      if (k > 0.25 && rand() < dt * 0.05 * k) {
        const dmg = 8 + rand() * 10;
        h.takeDamage(dmg, 'impact');
        nc.c.flash = 1;
        if (g.weatherSys) g.weatherSys.flash = 1;
        g.audio.boom(0);
        if (h === g.heli) { if (g.haptics) g.haptics.pulse(1, 450, 1); g.hud.damageFlash(0.6); g.radio('Crew: BLITZEINSCHLAG! Elektrik flackert – raus aus der Zelle!', 'Crew', true, true); }
        if (h.realism && rand() < 0.12) h.failEngine('hit');
      }
    }
    this.updateIce(h, dt, W);
  }

  // ------------------------------------------------------------ Vereisung (nur Karten mit T.icing)
  updateIce(h, dt, W) {
    if (!T.icing) { h.ice = 0; return; }
    const g = this.g;
    const cond = Math.max(W.snow > 0.15 ? W.snow : 0, W.fog > 2.6 && W.grey > 0.4 ? 0.45 : 0);
    const alt = clamp((h.agl - 50) / 220, 0, 1);
    const ic = cond * alt;
    const was = h.ice || 0;
    if (ic > 0.05 && !h.contact) h.ice = Math.min(1, was + ic * dt / 100);
    else h.ice = Math.max(0, was - dt / (h.agl < 60 || h.contact ? 22 : 45));
    if (h !== g.heli) return;
    if (was < 0.2 && h.ice >= 0.2) g.radio('Crew: Wir setzen Eis an – Rotor und Frontscheibe vereisen! Tiefer gehen, raus aus dem Schnee.', 'Crew', true, true);
    if (was < 0.55 && h.ice >= 0.55) g.radio('Crew: Starke Vereisung – wir verlieren Leistung! Sofort runter!', 'Crew', true, true);
    if (was >= 0.2 && h.ice < 0.05) g.radio('Crew: Eis ist weg – volle Leistung wieder da.', 'Crew', false, true);
  }

  // ------------------------------------------------------------ Anzeige
  warnings(h, out) {
    if (!h || h.crashed) return;
    if ((h.ice || 0) > 0.12) out.push({ text: `VEREISUNG ${Math.round(h.ice * 100)} % – LEISTUNG ${Math.round((1 - 0.35 * h.ice) * 100)} % · TIEFER FLIEGEN`, level: h.ice > 0.5 ? 'crit' : 'warn' });
    const nc = this.nearestCell(h.pos.x, h.pos.z);
    if (!nc) return;
    if (nc.edge < 0) out.push({ text: 'IN DER GEWITTERZELLE – STURMBÖEN, BLITZSCHLAG · SOFORT RAUS', level: 'crit' });
    else if (nc.edge < 900) {
      const b = bearing(h.pos.x, h.pos.z, nc.c.x, nc.c.z);
      out.push({ text: `GEWITTERZELLE ${fmtBearing(b)} · ${fmtDist(nc.edge)} – AUSWEICHEN`, level: 'warn' });
    }
  }

  // Karte: Zellen als rote Kreise
  drawMap(c, toS, k) {
    if (!this.cells.length) return;
    c.save();
    for (const cell of this.cells) {
      const [x, y] = toS(cell.x, cell.z), r = cell.r * k;
      c.fillStyle = 'rgba(200,40,40,0.22)'; c.strokeStyle = 'rgba(255,90,70,0.85)'; c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,220,90,0.95)'; c.font = `bold ${Math.max(10, Math.round(r * 0.5))}px Arial`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('⚡', x, y);
    }
    c.restore();
  }

  frostLevel() { const h = this.g.heli; return h && !h.crashed ? h.ice || 0 : 0; }
}
