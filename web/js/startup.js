// Optionales Anlassverfahren (Kaltstart): Checkliste Schritt für Schritt mit Ⓐ / Enter / Antippen, jederzeit überspringbar.
import { T } from './theme.js';

const $ = (id) => document.getElementById(id);

// t: Sekunden, die ein Schritt nach dem Bestätigen läuft (0 = sofort erledigt)
const STEPS = [
  { txt: 'Batterie und Generator EIN', t: 0 },
  { txt: 'Kraftstoffpumpe EIN – Kraftstoffdruck prüfen', t: 0 },
  { txt: 'Triebwerk anlassen – Starter halten, N1 steigt', t: 6, run: 'starter' },
  { txt: 'Gashebel auf Flugleerlauf – Rotor hochlaufen lassen', t: 0, run: 'rotor' },
  { txt: 'Warnleuchten aus, Instrumente im grünen Bereich', t: 0 },
  { txt: 'Startfreigabe beim Tower anfordern', t: 0, run: 'tower' },
];

export class Startup {
  constructor(game) {
    this.g = game;
    this.active = false;
    $('su-next').addEventListener('click', (e) => { e.preventDefault(); this.advance(); });
    $('su-skip').addEventListener('click', (e) => { e.preventDefault(); this.skip(); });
  }

  // Kaltstart des eigenen Hubschraubers (nur am Boden)
  begin(h) {
    if (!h || h.crashed || !this.g.settings.coldStart) return;
    this.h = h;
    this.step = 0; this.t = 0; this.running = null;
    h.engineOn = false; h.rpm = 0; h.starterN = 0; h.coldStart = true;
    this.active = true;
    this.render();
    $('startup').classList.remove('hidden');
  }

  advance() {
    if (!this.active) return;
    if (this.running) { this.t = 99; return; }   // laufenden Schritt abkürzen
    const s = STEPS[this.step];
    this.g.audio.play && this.g.audio.play('ping', { gain: 0.25, rate: 1.6 });
    if (s.run === 'starter') { this.running = 'starter'; this.t = 0; }
    else if (s.run === 'rotor') { this.running = 'rotor'; this.t = 0; this.h.engineOn = true; this.h.starterN = 0; }
    else if (s.run === 'tower') { this.finish(true); return; }
    else this.step++;
    this.render();
  }

  update(dt) {
    if (!this.active) return;
    const h = this.h;
    if (!h || h.crashed || h !== this.g.heli) { this.close(); return; }
    if (!h.engineOn && !this.running) h.rpm = h.starterN >= 1 ? Math.max(h.rpm, 0.22) : 0;   // Leerlauf nach dem Anlassen
    if (this.running === 'starter') {
      this.t += dt;
      h.starterN = Math.min(1, this.t / STEPS[this.step].t);
      h.rpm = Math.max(h.rpm, 0.22 * h.starterN);
      if (h.starterN >= 1) { this.running = null; this.step++; this.g.radio('Triebwerk läuft – N1 stabil im Leerlauf.', 'Crew', false, true); this.render(); }
    } else if (this.running === 'rotor') {
      this.t += dt;
      if (this.t > 50) h.rpm = 1;
      if (h.rpm >= 0.97) { this.running = null; this.step++; this.render(); }
      else this.renderProgress(h.rpm);
    }
    if (this.running === 'starter') this.renderProgress(h.starterN);
  }

  skip() {
    if (!this.active) return;
    const h = this.h;
    h.engineOn = true; h.rpm = Math.max(h.rpm, 0.35);
    this.finish(false);
  }

  finish(tower) {
    const h = this.h;
    h.engineOn = true; h.starterN = 0; h.coldStart = false;
    if (tower) this.g.radio(`Tower: ${this.g.callsign}, ${T.fobName} – Wind ruhig, frei zum Start nach eigenem Ermessen.`, 'Tower');
    this.close();
  }

  close() {
    this.active = false; this.running = null;
    if (this.h) { this.h.coldStart = false; this.h.starterN = 0; }
    $('startup').classList.add('hidden');
  }

  render() {
    const dev = this.g.input.device;
    const key = dev === 'gamepad' ? 'Ⓐ' : dev === 'touch' ? 'Antippen' : 'Enter';
    $('su-list').innerHTML = STEPS.map((s, i) => `<li class="${i < this.step ? 'done' : i === this.step ? 'cur' : ''}"><span>${i < this.step ? '✔' : i === this.step ? '▶' : '·'}</span> <span>${s.txt}</span>${i === this.step ? '<i class="su-bar"><b></b></i>' : ''}</li>`).join('');
    $('su-next').textContent = this.running ? 'BESCHLEUNIGEN' : this.step === STEPS.length - 1 ? 'FREIGABE ANFORDERN' : 'NÄCHSTER SCHRITT';
    $('su-key').textContent = key;
  }

  renderProgress(f) {
    const b = document.querySelector('#su-list .su-bar b');
    if (b) b.style.width = Math.round(Math.min(1, f) * 100) + '%';
  }
}
