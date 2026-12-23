// Laufenden Einsatz sichern und nach einem Neustart fortsetzen (z. B. wenn Android die App im Hintergrund beendet).
// Nur Einzelspieler: alle 5 s und beim Wechsel in den Hintergrund wird der Stand lokal abgelegt.
// Zu Fuß geführte Aufträge beginnen beim Fortsetzen wieder beim Briefing.
import { T, THEMES } from './theme.js';
import { loadCfg, saveCfg } from './gmap.js';
import * as PF from './platform.js';

const KEY = 'dustoff.resume.v1', FLAG = 'dustoff.resumeNow', MAX_AGE = 14 * 864e5;
const GUN_SEATS = ['left', 'right', 'ramp'];
const r2 = (v) => Math.round(v * 100) / 100;

export class Resume {
  constructor(game) { this.g = game; this.t = 0; this.brief = null; }

  read() {
    try {
      const d = JSON.parse(localStorage.getItem(KEY) || 'null');
      return d && d.v === 1 && d.m && THEMES[d.map] && Date.now() - d.at < MAX_AGE ? d : null;
    } catch (e) { return null; }
  }
  clear() { try { localStorage.removeItem(KEY); } catch (e) { /* privat */ } }
  // Auftrag im Zustand vor der Annahme merken
  keep(m) { this.brief = { id: m.id, m: this.g.missions.toNet().m }; }

  tick(dt) { this.t -= dt; if (this.t <= 0) { this.t = 5; this.save(); } }

  save() {
    const g = this.g, M = g.missions, h = g.heli, m = M && M.current;
    if (g.role !== 'solo' || !g.started || !h || !m || !['briefing', 'active'].includes(M.phase)) return;
    if (h.crashed || h.downed) { this.clear(); return; }        // abgestürzt: nichts zum Zurückspulen
    if (!h.engineOn && !h.contact) return;                      // Triebwerksausfall in der Luft: letzter Stand bleibt
    const foot = g.infantry || m.type === 'sof', active = M.phase === 'active' && !foot;
    const d = {
      v: 1, at: Date.now(), map: T.id, g3d: T.real ? loadCfg() : undefined, night: !!g.settings.night, tod: g.cycle.active ? g.cycle.tod : undefined, time: r2(g.time), foot,
      phase: active ? 'active' : 'briefing', count: M.count, camp: M.campNext, school: M.school, rt: M.recentTypes, rp: M.recentPts,
      h: { type: h.type, x: r2(h.pos.x), y: r2(h.pos.y), z: r2(h.pos.z), yaw: r2(h.yaw), fuel: r2(h.fuel), hp: r2(h.hp), dmg: r2(h.damageTaken), leak: !!h.leak, tech: h.tech, c: !!h.contact, rockets: h.rockets, pg: h.pgAmmo, guns: GUN_SEATS.map((s) => [h.gunners[s].ammo, h.gunners[s].mags]) },
      m: foot && M.phase === 'active' && this.brief && this.brief.id === m.id ? this.brief.m : M.toNet().m,
      s: active ? M.saveState() : undefined,
    };
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* voll oder privat */ }
  }

  // Beschriftung für das Hauptmenü
  label() {
    const d = this.read();
    return d ? `EINSATZ FORTSETZEN: ${THEMES[d.map].name.toUpperCase()}` : null;
  }

  // Nach einem Kartenwechsel für das Fortsetzen: direkt weiter, aber pausiert
  auto() {
    try { if (!sessionStorage.getItem(FLAG)) return; sessionStorage.removeItem(FLAG); } catch (e) { return; }
    const d = this.read();
    if (d && d.map === T.id && this.go(true)) this.g.pause(true);
  }

  go(noSwitch) {
    const g = this.g, d = this.read();
    if (!d || g.started) return false;
    const otherPlace = d.g3d && JSON.stringify(d.g3d) !== JSON.stringify(loadCfg());
    if (d.map !== T.id || otherPlace) {
      if (noSwitch) return false;
      if (d.g3d) saveCfg(d.g3d);
      try { sessionStorage.setItem(FLAG, '1'); } catch (e) { /* privat */ }
      g.settings.heli = d.h.type;
      g.switchMap(d.map);
      return true;
    }
    if (!g.cycle.active && g.settings.night !== d.night) { g.settings.night = d.night; PF.saveSettings(g.settings); g.nightSys.set(d.night); }
    if (g.cycle.active && d.tod != null) g.cycle.start(d.tod);
    g.setHeliType(0, d.h.type);
    g.resetHeli(0);
    const h = g.helis[0], M = g.missions, s = d.h;
    if (d.time > g.time) g.time = d.time;   // Wetter und Einsatzdauer laufen ab hier weiter
    h.fuel = s.fuel; h.hp = s.hp; h.damageTaken = s.dmg; h.leak = s.leak; h.tech = s.tech || null;
    h.rockets = s.rockets; h.pgAmmo = s.pg;
    GUN_SEATS.forEach((k, i) => { if (s.guns && s.guns[i]) { h.gunners[k].ammo = s.guns[i][0]; h.gunners[k].mags = s.guns[i][1]; } });
    if (!d.foot) {
      h.pos.set(s.x, s.y, s.z); h.yaw = s.yaw; h.rpm = 1;
      if (!s.c) { h.contact = false; h.onGround = false; h.groundTime = 0; h.agl = Math.max(0, s.y - g.world.groundHeight(s.x, s.z)); h.thrustFrac = 0.5; }
      h.apHoldY = h.pos.y;
      h.syncModel();
    }
    M.count = d.count; M.campNext = d.camp ?? null; M.school = d.school || null; M.recentTypes = d.rt || []; M.recentPts = d.rp || [];
    M.nextTimer = -1; M.offers = null;
    try { M.restore(d.m, d.phase, d.s); } catch (e) {
      console.warn('Einsatz nicht wiederherstellbar', e);
      this.clear();
      M.current = null; M.phase = 'none'; M.campNext = d.camp ?? null; M.nextTimer = 2;
    }
    this.t = 5;
    g.started = true; g.coldDone = true; g.infantry = d.foot; g.camInit = false;
    g.startGame();
    if (d.foot && g.seat !== 'foot') g.wantSeat(g.myHeli, 'foot');
    if (M.phase === 'active') g.radio(`TOC: Willkommen zurück, ${g.callsign}. Der Auftrag läuft weiter.`, 'TOC');
    return true;
  }
}
