// Notlandung, Bail-out und Personnel Recovery (PR)
//
// Ablauf:
//  1. Struktur 0 durch Beschuss (oder ein technischer Defekt) macht die Maschine kampfunfähig: Triebwerk aus,
//     der Pilot muss per Autorotation notlanden. Technische Störungen treten zufällig im Flug auf.
//  2. Steht die Maschine nach der Notlandung, wird sie zum Wrack. Alle Spieler an Bord steigen aus (Bail-out),
//     die KI-Besatzung sichert das Wrack und kämpft mit. In Feindgebiet rückt ein Trupp auf die Absturzstelle vor.
//  3. Zu Fuß fordern die Spieler per Funk Abholung an (G / Ⓧ / ABHOLUNG) – damit beginnt die PR-Mission:
//     ein freier Hubschrauber (KI) fliegt zur Landezone neben dem Wrack, oder die Piloten der anderen Maschinen
//     bekommen den Rettungsauftrag mit Wegpunkt.
//  4. Sind alle Überlebenden an Bord und landet die Maschine in der FOB, ist die PR-Mission erfolgreich.
//
// Host/Einzelspieler führen den Ablauf; Clients bekommen den Zustand per Netz ('pr').
import * as THREE from './lib/three.module.min.js';
import { HALF } from './config.js';
import { T } from './theme.js';
import { rand, dist2, bearing, dirName } from './util.js';

const SEATS = ['pilot', 'left', 'right', 'ramp'];
const TECH_MEAN = 40 * 60;    // im Mittel eine technische Störung je 40 Minuten Flugzeit
const FOB_SAFE = 320;         // Notlandung so nah an der FOB: Techniker reparieren, keine PR nötig

export class Recovery {
  constructor(game) {
    this.game = game;
    this.pr = null;      // Host: laufende PR-Mission
    this.net = null;     // Client: Zustand vom Host
    this.count = 0;
  }

  reset() {
    if (this.pr) this.game.units.clearMission(this.pr.id);
    this.pr = null;
    this.net = null;
  }

  // ------------------------------------------------------------ Abfragen (alle Rollen)
  state() { return this.game.role === 'client' ? this.net : this.pr; }
  isDowned(pid) { const s = this.state(); return !!(s && s.pids.includes(pid) && s.phase !== 'return'); }
  needsCall(pid) { const s = this.state(); return !!(s && s.pids.includes(pid) && !s.called); }

  // Wegpunkt für Piloten, die die Besatzung retten sollen
  waypoint() {
    const g = this.game, s = this.state();
    if (!s || !s.called || s.phase === 'return' || s.pids.includes(g.myId) || g.seat !== 'pilot') return null;
    return { x: s.lz.x, z: s.lz.z, y: g.world.height(s.lz.x, s.lz.z), label: 'PR – abgeschossene Besatzung', radius: 45 };
  }

  // ------------------------------------------------------------ Eigene Maschinen (Besitzer der Flugphysik)
  updateLocal(dt) {
    const g = this.game;
    if (g.state === 'menu' || g.state === 'loading') return;
    g.helis.forEach((h, i) => {
      if (!g.owns(i) || h.crashed) return;
      h.humanPilot = g.crews[i] && g.crews[i].pilot != null;
      // Zufällige technische Störung (nur mit menschlichem Piloten, nicht direkt nach dem Start, nicht über der FOB)
      if (h.humanPilot && g.settings.techFaults !== false && !h.downed && !h.tech && h.engineOn && !h.contact
        && h.flightT > 180 && h.agl > 15 && !(g.missions.current && g.missions.current.type === 'auto' && g.missions.phase === 'active')
        && dist2(h.pos.x, h.pos.z, g.world.fob.x, g.world.fob.z) > 600 && rand() < dt / TECH_MEAN) {
        const r = rand();
        h.techFault(r < 0.3 ? 'engine' : r < 0.7 ? 'chip' : 'fire');
      }
      // Kampfunfähig oder mit Defekt gelandet: Maschine steht → Notlandung abgeschlossen
      const stuck = (h.downed || h.tech) && (h.contact || h.agl < 0.6) && h.speed < 2.5 && Math.abs(h.vel.y) < 2;
      h.downT = stuck ? (h.downT || 0) + dt : 0;
      if (h.downT > 1.5) { h.downT = 0; this.landed(h); }
    });
  }

  landed(h) {
    const g = this.game, f = g.world.fob;
    const atFob = dist2(h.pos.x, h.pos.z, f.x, f.z) < FOB_SAFE;
    if (atFob) {
      // In der FOB: Techniker übernehmen, nach kurzer Zeit startet das Triebwerk wieder
      h.downed = null; h.tech = null;
      h.hp = Math.max(h.hp, 35);
      h.engineOn = false; h.failType = 'repair';
      if (h === g.heli) g.radio('Notlandung in der FOB geglückt – die Techniker sind schon da und machen die Maschine wieder flott.', 'Crew', false, true);
      return;
    }
    const cause = h.downed === 'shot' ? 'Notlandung nach Beschuss – Maschine nicht mehr flugfähig' : 'Notlandung – technischer Defekt';
    h.crash(cause, true);
    if (g.role === 'client') g.net.send({ t: 'downed', i: h.index });
    else this.start(h.index);
  }

  // ------------------------------------------------------------ Host: PR-Mission
  start(i) {
    const g = this.game, h = g.helis[i], c = g.crews[i];
    if (!h || !c || (this.pr && this.pr.i === i)) return;
    const pids = [];
    for (const s of SEATS) if (c[s] != null) pids.push(c[s]);
    for (const p of c.pax) pids.push(p);
    if (!pids.length) {
      // KI-Maschine ohne Spieler: nur melden
      g.radio(`TOC: ${h.spec.short} #${i + 1} ist notgelandet – die Besatzung wird von Bodentruppen aufgenommen.`, 'TOC');
      return;
    }
    if (this.pr) this.finish(false, true);   // nur eine PR-Mission gleichzeitig
    const w = g.world;
    const id = 'PR' + (++this.count);
    const lz = this.findLz(h.pos.x, h.pos.z);
    const seats = h.spec.seats || ['pilot', 'left', 'right'];
    const aiCrew = 1 + seats.filter((s) => s !== 'pilot' && c[s] == null && !h.spec.noGuns).length;
    this.pr = { id, i, x: h.pos.x, z: h.pos.z, lz, pids, called: false, phase: 'down', rescuer: null, t: g.time, crew: [] };
    this.pr.crew = g.units.spawnCrew(h.pos.x, h.pos.z, Math.max(1, aiCrew), id);
    // Feind rückt auf die Absturzstelle vor
    if (!T.peaceful) {
      const n = 6 + Math.floor(rand() * 5) + Math.min(4, Math.floor(g.missions.count / 3));
      const en = g.units.spawnEnemies(h.pos.x, h.pos.z, n, { missionId: id, rMin: 330, rMax: 560, heavy: rand() < 0.55 });
      let sx = 0, sz = 0;
      for (const e of en) {
        const a = Math.atan2(e.z - h.pos.z, e.x - h.pos.x) + rand.range(-0.35, 0.35), rr = 80 + rand() * 70;
        e.advance = { x: h.pos.x + Math.cos(a) * rr, z: h.pos.z + Math.sin(a) * rr };
        e.range = e.heavy ? 850 : 480;
        sx += e.x; sz += e.z;
      }
      this.pr.enemyDir = en.length ? dirName(bearing(h.pos.x, h.pos.z, sx / en.length, sz / en.length)) : null;
    }
    this.changed();
    // Bail-out: alle Spieler an Bord steigen aus
    for (const pid of pids) g.requestSeat(pid, i, 'foot');
    const grid = w.gridRef(h.pos.x, h.pos.z);
    g.radio(`${h.spec.callsign}: Wir sind unten bei Planquadrat ${grid}! Alle raus – Wrack sichern!`, h.spec.callsign, true);
    const call = g.pickupKey();
    const msg = T.peaceful
      ? `Crew: Alle raus aus der Maschine! Bleiben Sie beim Wrack und fordern Sie Abholung an (${call}).`
      : `Crew: Bail-out! Waffe nehmen, Rundumsicherung – ${this.pr.enemyDir ? `Feind kommt aus ${this.pr.enemyDir}! ` : ''}Abholung per Funk anfordern (${call}).`;
    for (const pid of pids) {
      if (pid === g.myId) g.radio(msg, 'Crew', true, true);
      else g.net.sendTo(pid, { t: 'radio', x: msg, f: 'Crew', u: true });
    }
  }

  // Freie, ebene Landezone ohne Bäume nahe der Absturzstelle
  findLz(x, z) {
    const w = this.game.world, n = this._n || (this._n = new THREE.Vector3());
    const ok = (px, pz) => {
      if (Math.abs(px) > HALF - 200 || Math.abs(pz) > HALF - 200) return false;
      if (w.height(px, pz) < 0.6) return false;
      if (w.treeContact(px, pz, 15, -1e9, 1e9)) return false;
      if (w.houseHit && w.houseHit(px, pz, 12, w.height(px, pz))) return false;
      const nn = w.normal(px, pz, n);
      return nn.y > 0.94;
    };
    for (let r = 25; r <= 260; r += 20) {
      const steps = Math.max(8, Math.round(r / 8));
      const a0 = rand() * Math.PI * 2;
      for (let k = 0; k < steps; k++) {
        const a = a0 + (k / steps) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
        if (ok(px, pz)) return { x: px, z: pz, name: 'Absturzstelle' };
      }
    }
    // keine freie Fläche: nächster Einsatzort
    let best = null, bd = 1e9;
    for (const s of w.sites) { const d = dist2(x, z, s.x, s.z); if (d < bd) { bd = d; best = s; } }
    return best && bd < 900 ? { x: best.x, z: best.z, name: best.name } : { x, z, name: 'Absturzstelle' };
  }

  // Landeplatz für die Abholung (handlePickup): bei laufender PR die LZ an der Absturzstelle
  pickupSpot(pid) {
    const p = this.pr;
    return p && p.pids.includes(pid) && p.phase !== 'return' ? p.lz : null;
  }

  // Abholung angefordert: PR-Mission beginnt
  onCalled(pid, heli) {
    const g = this.game, p = this.pr;
    if (!p || p.called) return;
    p.called = true;
    p.phase = 'inbound';
    p.rescuer = heli ? heli.index : null;
    const grid = g.world.gridRef(p.lz.x, p.lz.z);
    g.radio(`TOC: PERSONNEL RECOVERY! Besatzung von ${g.helis[p.i].spec.callsign} am Boden, Planquadrat ${grid}.${T.peaceful ? '' : ' Mit Feindkontakt rechnen!'}`, 'TOC', true);
    this.changed();
  }

  // KI-Pilot: Gerettete in die FOB bringen
  aiGoal(h) {
    const p = this.pr;
    if (!p || p.phase !== 'return' || p.rescuer !== h.index) return null;
    return this.game.world.fob.pads.troop;
  }

  alive(pid) {
    const g = this.game;
    if (pid === g.myId) return g.seat !== 'foot' || g.soldier.alive;
    if (g.net && !g.net.players.has(pid)) return false;
    const a = g.avatars.get(pid);
    return !(a && a.isFoot && a.alive === false);
  }

  // Host: Fortschritt prüfen
  update(dt) {
    const g = this.game, p = this.pr;
    if (!p || g.role === 'client') return;
    p.pids = p.pids.filter((pid) => this.alive(pid));
    if (!p.pids.length) { this.finish(false); return; }
    if (p.phase !== 'return') {
      // alle Überlebenden in einem Hubschrauber?
      const seats = p.pids.map((pid) => g.seatOf(pid));
      if (seats.every((s) => s && !g.helis[s.i].crashed)) {
        const hi = seats[0].i, h = g.helis[hi];
        p.phase = 'return';
        p.rescuer = hi;
        // KI-Besatzung steigt mit ein
        let n = 0;
        for (const u of p.crew) {
          g.units.removeUnit(u);
          if (g.heliLoad(h) < h.spec.capacity) { h.addPassenger({ type: 'pilot', missionId: p.id }); n++; }
        }
        g.units.friendlies = g.units.friendlies.filter((u) => !p.crew.includes(u));
        p.crew = [];
        g.radio(`${h.spec.callsign}: Alle Überlebenden an Bord${n ? ` (dazu ${n} Mann KI-Besatzung)` : ''} – wir fliegen zurück zur ${T.fobName}!`, h.spec.callsign);
        this.changed();
      }
      return;
    }
    const h = g.helis[p.rescuer];
    if (!h || h.crashed) { this.finish(false); return; }
    const f = g.world.fob;
    if (h.onGround && dist2(h.pos.x, h.pos.z, f.x, f.z) < FOB_SAFE) this.finish(true);
  }

  finish(ok, silent = false) {
    const g = this.game, p = this.pr;
    if (!p) return;
    for (const u of p.crew) g.units.removeUnit(u);
    g.units.friendlies = g.units.friendlies.filter((u) => !p.crew.includes(u));
    g.units.clearMission(p.id);
    for (const h of g.helis) {
      const before = h.passengers.length;
      h.passengers = h.passengers.filter((x) => x.missionId !== p.id);
      if (h.passengers.length !== before) h.updatePassengerDisplay();
      if (h.aiPickup && p.pids.includes(h.aiPickup.pid)) h.aiPickup = null;
    }
    this.pr = null;
    if (ok) {
      const h = g.helis[p.rescuer];
      g.radio(`TOC: Personnel Recovery erfolgreich – die Besatzung von ${g.helis[p.i].spec.callsign} ist zurück in der ${T.fobName}. Gute Arbeit!`, 'TOC');
      g.stats.score += 750;
      g.stats.rescued += p.pids.length;
      g.saveStats();
      // Die abgestürzte Maschine wird ersetzt: Ersatz steht auf ihrem Pad, Reserve-Hubschrauber stehen auf dem Abstellplatz
      if (g.helis[p.i] && g.helis[p.i].crashed && p.i !== p.rescuer) g.respawnHeli(p.i);
      // Wurden Sie von der KI gerettet, übernehmen Sie die Rettungsmaschine
      const c = g.crews[h.index];
      if (c && c.pilot == null) {
        const pid = p.pids.find((x) => { const s = g.seatOf(x); return s && s.i === h.index; });
        if (pid != null && g.requestSeat(pid, h.index, 'pilot')) {
          const msg = `TOC: Willkommen zurück! Sie übernehmen ${h.spec.short} #${h.index + 1}.`;
          if (pid === g.myId) g.radio(msg, 'TOC', false, true); else g.net.sendTo(pid, { t: 'radio', x: msg, f: 'TOC' });
        }
      }
    } else if (!silent) g.radio('TOC: Personnel Recovery abgebrochen.', 'TOC', true);
    this.changed();
  }

  // ------------------------------------------------------------ Netz
  netState() {
    const p = this.pr;
    if (!p) return null;
    return { pids: p.pids, called: p.called, phase: p.phase, lz: { x: Math.round(p.lz.x), z: Math.round(p.lz.z), name: p.lz.name } };
  }
  changed() { const g = this.game; if (g.net && g.role === 'host') g.net.send({ t: 'pr', d: this.netState() }); }
  applyNet(d) { this.net = d || null; }
}
