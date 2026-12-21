// Synthetischer Sound über Web Audio (keine externen Dateien nötig)
export class AudioSys {
  constructor() {
    this.ctx = null;
    this.volume = 0.8;
    this.voices = 0;
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.9;
    this.sfx.connect(this.master);

    this.buffers = {
      rotor: this.makeRotor(),
      m60: this.makeShot(0.22, 1400, 35, 0.9),
      ak: this.makeShot(0.18, 2200, 40, 0.6),
      dshk: this.makeShot(0.35, 700, 18, 1.0),
      m16: this.makeShot(0.16, 2600, 45, 0.5),
      shotgun: this.makeShot(0.4, 1100, 14, 1.2),
      pistol: this.makeShot(0.14, 2000, 50, 0.4),
      thump: this.makeShot(0.2, 400, 25, 1.4),
      click: this.makeShot(0.03, 6000, 200, 0),
      hit: this.makePing(),
      boom: this.makeBoom(),
      squelch: this.makeSquelch(),
      noise: this.makeNoise(2),
      brrt: this.makeBrrt(),
      brrtLoop: this.makeBrrt(true),
    };
    this.loops = {};

    // Rotor
    this.rotorSrc = ctx.createBufferSource();
    this.rotorSrc.buffer = this.buffers.rotor;
    this.rotorSrc.loop = true;
    this.rotorFilter = ctx.createBiquadFilter();
    this.rotorFilter.type = 'lowpass';
    this.rotorFilter.frequency.value = 900;
    this.rotorGain = ctx.createGain();
    this.rotorGain.gain.value = 0;
    this.rotorSrc.connect(this.rotorFilter).connect(this.rotorGain).connect(this.master);
    this.rotorSrc.start();
    // Turbine
    this.turb = ctx.createOscillator();
    this.turb.type = 'sawtooth';
    this.turb.frequency.value = 600;
    this.turbFilter = ctx.createBiquadFilter();
    this.turbFilter.type = 'bandpass';
    this.turbFilter.frequency.value = 2400;
    this.turbFilter.Q.value = 3;
    this.turbGain = ctx.createGain();
    this.turbGain.gain.value = 0;
    this.turb.connect(this.turbFilter).connect(this.turbGain).connect(this.master);
    this.turb.start();
    const ns = ctx.createBufferSource();
    ns.buffer = this.buffers.noise;
    ns.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'highpass';
    nf.frequency.value = 3000;
    this.whineGain = ctx.createGain();
    this.whineGain.gain.value = 0;
    ns.connect(nf).connect(this.whineGain).connect(this.master);
    ns.start();
    // Wind
    const ws = ctx.createBufferSource();
    ws.buffer = this.buffers.noise;
    ws.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = 500;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0;
    ws.connect(this.windFilter).connect(this.windGain).connect(this.master);
    ws.start();
    // Warnton
    this.warnOsc = ctx.createOscillator();
    this.warnOsc.type = 'square';
    this.warnOsc.frequency.value = 880;
    this.warnGain = ctx.createGain();
    this.warnGain.gain.value = 0;
    this.warnOsc.connect(this.warnGain).connect(this.master);
    this.warnOsc.start();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  makeNoise(sec) {
    const b = this.ctx.createBuffer(1, this.ctx.sampleRate * sec, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  makeRotor() {
    // 2-Blatt-Rotor: ca. 10,8 Blattdurchgänge pro Sekunde ("Whop-Whop")
    const sr = this.ctx.sampleRate;
    const pulses = 22, period = 1 / 10.8;
    const len = Math.floor(sr * period * pulses);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const ph = (t % period) / period;
      const env = Math.exp(-ph * 9) * (ph < 0.02 ? ph / 0.02 : 1);
      const n = Math.random() * 2 - 1;
      lp += (n - lp) * 0.08;
      const thump = Math.sin(2 * Math.PI * 62 * (t % period)) * Math.exp(-ph * 7);
      d[i] = (lp * 2.2 * env + thump * 0.8 * env) * 0.55 + lp * 0.12;
    }
    return b;
  }

  // A-10 GAU-8: 70 Schuss pro Sekunde verschmelzen zu einem tiefen Brummen ("BRRRT")
  // Gatling-Kanone (A-10) bzw. Minigun: verschmolzene Schussfolge als tiefes Knattern.
  // loop = nahtlos wiederholbare Sekunde ohne Ein-/Ausblenden
  makeBrrt(loop = false) {
    const sr = this.ctx.sampleRate, dur = loop ? 1 : 1.6, len = Math.floor(sr * dur);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr, ph = (t * (loop ? 50 : 65)) % 1;
      const env = loop ? 1 : Math.min(1, t * 30) * Math.min(1, (1.6 - t) * 6);
      lp += ((Math.random() * 2 - 1) - lp) * 0.15;
      d[i] = (Math.exp(-ph * 6) * (lp * 1.6 + Math.sin(ph * 40) * 0.5)) * env * 0.9;
    }
    return b;
  }

  // Dauerton (Jet-Triebwerk, fremder Hubschrauber) mit Lautstärke/Tonhöhe pro Bild
  setLoop(key, gain, rate = 1, freq = 1200) {
    if (!this.ctx) return;
    let L = this.loops[key];
    if (!L) {
      if (gain < 0.005) return;
      const src = this.ctx.createBufferSource();
      src.buffer = key === 'rotor2' ? this.buffers.rotor : this.buffers.noise;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = key === 'rotor2' ? 'lowpass' : 'bandpass';
      const g = this.ctx.createGain();
      g.gain.value = 0;
      src.connect(f).connect(g).connect(this.sfx);
      src.start();
      L = this.loops[key] = { src, f, g };
    }
    const t = this.ctx.currentTime;
    L.at = performance.now(); L.on = gain > 0.005;
    L.g.gain.setTargetAtTime(gain, t, 0.08);
    L.src.playbackRate.setTargetAtTime(rate, t, 0.1);
    L.f.frequency.setTargetAtTime(freq, t, 0.1);
  }

  makeShot(dur, cutoff, decay, thumpAmt) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * dur);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let lp = 0;
    const k = Math.min(1, (2 * Math.PI * cutoff) / sr);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      lp += (Math.random() * 2 - 1 - lp) * k;
      const env = Math.exp(-t * decay);
      d[i] = (lp * 1.6 + Math.sin(2 * Math.PI * 90 * t) * thumpAmt * Math.exp(-t * 30)) * env;
    }
    return b;
  }

  makePing() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.25);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      d[i] = (Math.sin(2 * Math.PI * 2300 * t) * 0.5 + Math.sin(2 * Math.PI * 3700 * t) * 0.3 + (Math.random() * 2 - 1) * Math.exp(-t * 200)) * Math.exp(-t * 22);
    }
    return b;
  }

  makeBoom() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 2.5);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      lp += (Math.random() * 2 - 1 - lp) * 0.03;
      d[i] = (lp * 3 + Math.sin(2 * Math.PI * 40 * t) * Math.exp(-t * 4)) * Math.exp(-t * 1.6);
    }
    return b;
  }

  makeSquelch() {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * 0.22);
    const b = this.ctx.createBuffer(1, len, sr);
    const d = b.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const tone = t < 0.07 ? Math.sin(2 * Math.PI * 1400 * t) * 0.4 : 0;
      d[i] = (tone + (Math.random() * 2 - 1) * 0.35 * (t > 0.06 ? Math.exp(-(t - 0.06) * 18) : 0));
    }
    return b;
  }

  play(name, { gain = 1, rate = 1, delay = 0, lowpass = 0, cap = 40 } = {}) {
    if (!this.ctx || this.voices > cap) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffers[name];
    s.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    let node = s;
    if (lowpass) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpass;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(this.sfx);
    this.voices++;
    s.onended = () => { this.voices--; };
    s.start(this.ctx.currentTime + delay);
  }

  // Schuss mit Entfernungsdämpfung
  // extra: zusätzliche Verzögerung (z. B. für über das Netz gebündelte Feuerstöße)
  shot(type, dist, extra = 0) {
    const g = Math.min(1, 40 / Math.max(10, dist));
    if (g < 0.02) return;
    const delay = Math.min(1.5, dist / 343) + extra;
    // Feindfeuer ('ak') darf die eigenen Waffen nicht verdrängen: niedrigere Obergrenze gleichzeitiger Töne
    this.play(type, { gain: g * (type === 'm60' ? 0.55 : type === 'click' ? 0.3 : 0.9), rate: 0.92 + Math.random() * 0.16, delay, lowpass: dist > 150 ? 1800 : 0, cap: type === 'ak' ? 24 : 44 });
  }

  // Raketenwarnung: schnelles Piepen für einige Sekunden
  alarm(sec = 3) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = 1250;
    g.gain.value = 0;
    for (let k = 0; k < sec * 7; k++) { g.gain.setValueAtTime(0.06, t + k / 7); g.gain.setValueAtTime(0, t + k / 7 + 0.07); }
    o.connect(g).connect(this.sfx);
    o.start(t); o.stop(t + sec);
  }
  // Dauerton für schnell feuernde Waffen: jeder Schuss hält den Ton kurz am Leben, danach klingt er aus
  loopShot(key, dist, hold = 0.07) {
    if (!this.ctx) return;
    const g0 = Math.min(1, 50 / Math.max(10, dist));
    const L = this.gunLoops || (this.gunLoops = new Map());
    let v = L.get(key);
    const t = this.ctx.currentTime;
    if (!v) {
      if (g0 < 0.02) return;
      const s = this.ctx.createBufferSource();
      s.buffer = this.buffers.brrtLoop; s.loop = true;
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass';
      const g = this.ctx.createGain(); g.gain.value = 0;
      s.connect(f).connect(g).connect(this.sfx);
      s.start();
      v = { s, f, g };
      L.set(key, v);
    }
    v.f.frequency.value = dist > 150 ? 1600 : 6000;
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(g0 * 0.9, t, 0.01);
    v.g.gain.setTargetAtTime(0, t + hold, 0.035);
    clearTimeout(v.stop);
    v.stop = setTimeout(() => { try { v.s.stop(); } catch (e) { /* schon gestoppt */ } L.delete(key); }, 1500);
  }
  hit() { this.play('hit', { gain: 0.6, rate: 0.8 + Math.random() * 0.5 }); }
  boom(dist = 0) { this.play('boom', { gain: Math.min(1, 200 / Math.max(50, dist)), delay: Math.min(2, dist / 343) }); }
  radio() { this.play('squelch', { gain: 0.5 }); }

  // Alle Dauertöne (Rotor, Turbine, Wind, Warnton, Jet/Rotor anderer Maschinen, Miniguns) ausblenden
  quiet(k = 0.04) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const g of [this.warnGain, this.rotorGain, this.turbGain, this.whineGain, this.windGain]) if (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, k); }
    for (const L of Object.values(this.loops || {})) { L.g.gain.cancelScheduledValues(t); L.g.gain.setTargetAtTime(0, t, k); L.on = false; }
    for (const v of (this.gunLoops || new Map()).values()) { v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, k); }
  }
  // Wächter (jedes Bild aufrufen): Dauertöne, die niemand mehr nachführt, verstummen lassen.
  // Sonst bleibt z. B. der Warnton auf seinem letzten Pegel stehen, wenn das Spiel die Simulation anhält
  // (Mehrspieler beendet, Hauptmenü) – ein Dauerton, der erst mit einem Neustart der App verschwand.
  watchdog() {
    if (!this.ctx) return;
    const now = performance.now();
    if (!this.isQuiet && now - (this.lastUpd || 0) > 300) { this.quiet(); this.isQuiet = true; }
    for (const L of Object.values(this.loops || {})) {
      if (L.on && now - (L.at || 0) > 400) { L.g.gain.cancelScheduledValues(this.ctx.currentTime); L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); L.on = false; }
    }
  }

  update(h, inside, warn, time, dist = 0) {
    if (!this.ctx) return;
    this.lastUpd = performance.now();
    this.isQuiet = false;
    const t = this.ctx.currentTime;
    const far = Math.min(1, 30 / Math.max(30, dist));
    const rpm = h.rpm;
    const load = h.thrustFrac;
    const ra = (h.spec && h.spec.rotorAudio) || 1;
    this.rotorSrc.playbackRate.setTargetAtTime(Math.max(0.2, rpm * (0.96 + load * 0.08) * ra), t, 0.1);
    this.rotorGain.gain.setTargetAtTime(h.crashed ? 0 : rpm * (0.35 + load * 0.5) * (inside ? 0.8 : 1) * far, t, 0.1);
    this.rotorFilter.frequency.setTargetAtTime(inside ? 700 : 1200 + load * 1500, t, 0.1);
    const eng = h.crashed ? 0 : h.engineOn ? 1 : (h.starterN || 0);   // Anlassen: Turbine läuft schon, Rotor noch nicht
    this.turb.frequency.setTargetAtTime(380 + Math.max(rpm, (h.starterN || 0) * 0.55) * 520 * (0.9 + load * 0.2), t, 0.2);
    this.turbGain.gain.setTargetAtTime(eng * Math.max(rpm, (h.starterN || 0) * 0.55) * (inside ? 0.05 : 0.035) * far, t, 0.2);
    this.whineGain.gain.setTargetAtTime(eng * Math.max(rpm, (h.starterN || 0) * 0.55) * 0.05 * far, t, 0.2);
    const sp = h.vel.length();
    this.windGain.gain.setTargetAtTime(dist > 5 ? 0 : Math.min(0.35, sp / 160) * (inside ? 0.6 : 1), t, 0.2);
    this.windFilter.frequency.setTargetAtTime(300 + sp * 15, t, 0.2);
    const beep = warn && (Math.floor(time * 4) % 2 === 0) ? 0.05 : 0;
    this.warnGain.gain.setTargetAtTime(beep, t, 0.01);
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
}
