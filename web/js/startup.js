// Optionales Anlassverfahren (Kaltstart): Schalterleiste im Spiel, von oben nach unten in der richtigen Reihenfolge drücken
// (Antippen/Klicken; Ⓐ / Enter drückt den nächsten Schalter). Falsche Reihenfolge: Hinweis der Crew. Jederzeit überspringbar.
import { T } from './theme.js';

const $ = (id) => document.getElementById(id);

// t: Sekunden, die ein Schritt nach dem Bestätigen läuft (0 = sofort erledigt)
const STEPS = [
  { btn: 'BATTERIE', on: 'EIN', txt: 'Batterie und Generator einschalten', t: 0 },
  { btn: 'KRAFTSTOFFPUMPE', on: 'EIN', txt: 'Kraftstoffpumpe einschalten', t: 0 },
  { btn: 'STARTER', on: 'N1 OK', txt: 'Triebwerk anlassen', t: 6, run: 'starter' },
  { btn: 'GAS: FLUGLEERLAUF', on: 'ROTOR 100 %', txt: 'Gashebel auf Flugleerlauf', t: 0, run: 'rotor' },
  { btn: 'WARNLEUCHTEN TEST', on: 'OK', txt: 'Warnleuchten prüfen', t: 0 },
  { btn: 'STARTFREIGABE', on: 'FREI', txt: 'Startfreigabe beim Tower anfordern', t: 0, run: 'tower' },
];

export class Startup {
  constructor(game) {
    this.g = game;
    this.active = false;
    const box = $('su-list');
    STEPS.forEach((st, i) => {
      const b = document.createElement('button');
      b.className = 'su-sw';
      b.innerHTML = '<i class="su-led"></i><span class="su-name"></span><span class="su-state"></span><b class="su-fill"></b>';
      b.querySelector('.su-name').textContent = st.btn;
      b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); this.press(i); });
      b.addEventListener('animationend', () => b.classList.remove('shake'));
      box.appendChild(b);
    });
    this.btns = [...box.children];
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

  // Schalter i gedrückt: nur der nächste in der Reihenfolge wirkt
  press(i) {
    if (!this.active) return;
    if (i < this.step) return;
    if (this.running) { if (i !== this.step) this.wrong(); return; }
    if (i !== this.step) { this.wrong(); return; }
    this.advance();
  }

  wrong() {
    const st = STEPS[this.step];
    this.g.audio.play && this.g.audio.play('ping', { gain: 0.3, rate: 0.6 });
    this.g.radioOnce('suwrong', 2.5, this.running ? 'Crew: Moment – warten, bis der laufende Schritt fertig ist.' : `Crew: Falsche Reihenfolge – zuerst: ${st.txt}.`, 'Crew', false, true);
    const b = this.btns[this.step];
    if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  }

  advance() {
    if (!this.active || this.running) return;
    const s = STEPS[this.step];
    this.g.haptics.pulse(0.25, 40, 1);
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
    this.btns.forEach((b, i) => {
      const st = STEPS[i];
      b.classList.toggle('done', i < this.step);
      b.classList.toggle('cur', i === this.step);
      b.classList.toggle('run', i === this.step && !!this.running);
      b.querySelector('.su-state').textContent = i < this.step ? st.on : i === this.step && this.running ? '…' : '';
      if (i !== this.step) b.querySelector('.su-fill').style.width = '0';
    });
    $('su-key').textContent = dev === 'gamepad' ? 'Ⓐ: nächster Schalter' : dev === 'touch' ? 'Von oben nach unten antippen' : 'Klicken oder Enter: nächster Schalter';
  }

  renderProgress(f) {
    const b = this.btns[this.step] && this.btns[this.step].querySelector('.su-fill');
    if (b) b.style.width = Math.round(Math.min(1, f) * 100) + '%';
  }
}
