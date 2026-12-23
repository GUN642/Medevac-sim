// Vibration: Controller (Doppelmotor), Handy (navigator.vibrate) – nur für das zuletzt benutzte Eingabegerät.
// Einzelne Stöße über pulse(), Dauerrütteln (Böen, Gewitterzelle, Wirbelring, Vereisung, Anlassen) in update().
import { clamp } from './util.js';
import * as PF from './platform.js';

const STEP = 0.12;   // s zwischen zwei Aufrufen des Dauerrüttelns

export class Haptics {
  constructor(game) {
    this.g = game;
    this.busy = 0;      // solange läuft ein einzelner Stoß (Dauerrütteln pausiert)
    this.t = 0;
    this.phoneT = 0;
  }

  get on() { return this.g.settings.vibration !== false; }

  // k: Stärke 0–1, ms: Dauer; fast: hoher Anteil des kleinen Motors
  pulse(k, ms, fast = 0.5) {
    if (!this.on || this.g.state !== 'playing') return;
    k = clamp(k, 0, 1);
    if (this.busy > 0 && k < this.busyK) return;   // stärkeren Stoß nicht abschneiden
    this.busy = ms / 1000; this.busyK = k;
    this.out(k, k * fast + (1 - k) * 0.1, ms);
  }

  out(strong, weak, ms) {
    const dev = this.g.input.device;
    if (dev === 'gamepad') this.pad(strong, weak, ms);
    // Handy: keine Stärke einstellbar – schwächere Stöße werden kürzer
    else if (dev === 'touch') this.phone(Math.round(ms * clamp(0.35 + strong * 0.65, 0.2, 1)));
  }

  pad(strong, weak, ms) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let done = false;
    for (const gp of pads) {
      const a = gp && gp.connected && gp.vibrationActuator;
      if (!a || !a.playEffect) continue;
      done = true;
      try {
        const p = a.playEffect('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: clamp(strong, 0, 1), weakMagnitude: clamp(weak, 0, 1) });
        if (p && p.catch) p.catch(() => {});
      } catch (_) { /* nicht unterstützt */ }
    }
    // Android-App: ältere WebViews kennen vibrationActuator nicht
    if (!done && PF.isApp && window.AndroidApp.padRumble) { try { window.AndroidApp.padRumble(clamp(Math.max(strong, weak), 0, 1), ms); } catch (_) { /* egal */ } }
  }

  phone(ms) { try { if (navigator.vibrate && ms > 5) navigator.vibrate(ms); } catch (_) { /* egal */ } }

  // Dauerrütteln des eigenen Hubschraubers (0–1)
  level(h) {
    const g = this.g;
    if (!h || g.seat === 'foot') return 0;
    if (h.crashed) return 0;
    let k = 0;
    if (h.starterN > 0 && h.starterN < 1) k = Math.max(k, 0.25 + 0.2 * h.starterN);   // Anlassen: Turbine läuft hoch
    else if (h.coldStart && h.engineOn && h.rpm < 0.97) k = Math.max(k, 0.3 * Math.sin(Math.PI * clamp(h.rpm, 0, 1)) + 0.08);   // Rotor läuft an, Zelle schüttelt sich
    if (!h.contact) {
      const a = h.wxA ? h.wxA.length() : 0;
      if (a > 0.6) k = Math.max(k, clamp(a / 14, 0.1, 0.8));
      if ((h.vrs || 0) > 0.15) k = Math.max(k, 0.3 + 0.5 * h.vrs);
      if ((h.ice || 0) > 0.2) k = Math.max(k, 0.1 + 0.35 * h.ice);   // ungleichmäßiges Eis am Rotor
    }
    return k;
  }

  update(dt) {
    if (this.busy > 0) { this.busy -= dt; if (this.busy > 0) return; this.busyK = 0; }
    if (!this.on) return;
    const k = this.level(this.g.heli);
    if (k <= 0.05) { this.t = 0; this.phoneT = 0; return; }
    if (this.g.input.device === 'gamepad') {
      this.t -= dt;
      if (this.t > 0) return;
      this.t = STEP;
      this.pad(k * 0.7, k, (STEP + 0.05) * 1000);
    } else if (this.g.input.device === 'touch') {
      this.phoneT -= dt;
      if (this.phoneT > 0) return;
      this.phoneT = 0.5 - 0.3 * k;   // je stärker, desto dichter
      this.phone(Math.round(12 + 45 * k));
    }
  }

  stop() {
    this.busy = 0; this.busyK = 0;
    try { if (navigator.vibrate && this.g.input.device === 'touch') navigator.vibrate(0); } catch (_) { /* egal */ }
    for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) { const a = gp && gp.vibrationActuator; if (a && a.reset) { try { const p = a.reset(); if (p && p.catch) p.catch(() => {}); } catch (_) { /* egal */ } } }
  }

  // Ereignisse des eigenen Hubschraubers (siehe Game.heliEvent)
  event(ev) {
    const E = {
      hardlanding: [0.85, 380, 0.4], enginefail: [0.7, 500, 0.6], tech_engine: [0.6, 450, 0.6], tech_fire: [0.5, 300, 0.7], tech_chip: [0.45, 350, 0.9],
      structfail: [1, 700, 0.7], flameout: [0.4, 300, 0.4], techdown: [0.5, 400, 0.5], slope: [0.35, 160, 0.4],
    }[ev];
    if (E) this.pulse(...E);
  }
}
