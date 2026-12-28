// Hubschrauber: Flugmodell (arcade-nah mit Flugassistent), Treibstoff, Schaden, Kabine – Werte je nach Typ
import { applyEnv } from './gfx.js';
import * as THREE from './lib/three.module.min.js';
import { FUEL, G, HALF } from './config.js';
import { Figure } from './models.js';
import { buildHeliModel } from './heliModels.js';
import { HELI_TYPES, T, figFor } from './theme.js';
import { clamp, damp, rand } from './util.js';

const UP = new THREE.Vector3(0, 1, 0);
const crateGeo = new THREE.BoxGeometry(0.75, 0.55, 0.55);
const crateMat = new THREE.MeshLambertMaterial({ color: 0x55603a });

export class Helicopter {
  constructor(scene, effects, index = 0, type = 'uh1d') {
    this.scene = scene;
    this.effects = effects;
    this.index = index;
    this.seatFigs = [];
    this.setType(type);
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.up = new THREE.Vector3(0, 1, 0);
    this.fwd = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.events = [];
    this._v = new THREE.Vector3();
    this._n = new THREE.Vector3();

    // Blob-Schatten
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 1;
    scene.add(this.shadow);

    this.smokeEmitter = null;
  }

  // Hubschraubertyp wechseln (neues Modell, andere Flugwerte)
  setType(type) {
    this.type = HELI_TYPES[type] ? type : 'uh1d';
    this.spec = HELI_TYPES[this.type];
    if (this.model) this.scene.remove(this.model.group);
    this.model = buildHeliModel(this.spec, { number: this.spec.numbers[this.index % this.spec.numbers.length] });
    applyEnv(this.model.group, this.pbr !== false);
    // eigene Materialkopien (zum Abdunkeln nach einem Absturz)
    this.model.tint = [this.model.body, this.model.detail].filter(Boolean).map((m) => (m.material = m.material.clone()));
    this.model.rotorHome = this.model.mainRotor.position.clone();
    this.gear = (this.model.gear || [[-1.2, -this.spec.skidH, -2], [1.2, -this.spec.skidH, -2], [0, -this.spec.skidH, 2]]).map((g) => new THREE.Vector3(...g));
    // Luftwiderstand so, dass bei voll nach vorn gedrücktem Stick die Höchstgeschwindigkeit erreicht wird
    const S = this.spec;
    if (S.vmax) { const v = S.vmax * 0.5144 * 1.2; this.kDrag = Math.max(0.0001, (G * Math.tan(S.maxPitch) - 0.05 * v) / (v * v)); }
    else this.kDrag = 0.0009 * S.drag;
    this.model.rotorCenters = this.model.spin.filter((r) => r[1] === 'y').map((r) => r[0].position.clone());
    this.model.group.traverse((o) => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } });
    this.scene.add(this.model.group);
    this.seatFigs = [];
    if (this.passengers) this.updatePassengerDisplay();
  }

  reset(x, y, z, yaw) {
    // Notgelandete Maschine wird ersetzt: Wrack bleibt an der Absturzstelle stehen
    if (this.crashed && this.quietWreck) this.leaveWreck();
    this.pos.set(x, y + this.spec.skidH, z);
    this.vel.set(0, 0, 0);
    this.yaw = yaw; this.pitch = 0; this.roll = 0; this.yawRate = 0; this.pitchRate = 0; this.vrs = 0; this.failType = null;
    this.rpm = 0.35;
    this.engineOn = true;
    this.fuel = 100;
    this.hp = 100;
    this.leak = false;
    this.crashed = false;
    this.crashCause = '';
    this.contact = true;
    this.onGround = true;
    this.groundTime = 2;
    this.thrust = 0;
    this.thrustFrac = 0;
    this.agl = 0;
    this.passengers = [];
    this.treeWarn = 0;
    this.boundaryWarn = false;
    this.damageTaken = 0;
    this.lastHit = -10;
    this.downed = null;      // 'shot' | 'tech': Maschine kampfunfähig, muss notlanden
    this.tech = null;        // technische Störung { kind, t, limit }
    this.quietWreck = false;
    this.flightT = 0;
    for (const m of this.model.tint) m.color.setRGB(1, 1, 1);
    this.model.group.visible = true;
    this.model.mainRotor.rotation.set(0, 0, 0);
    this.model.mainRotor.position.copy(this.model.rotorHome);
    this.updatePassengerDisplay();
    if (this.smokeEmitter) { this.effects.removeEmitter(this.smokeEmitter); this.smokeEmitter = null; }
    if (this.fireEmitter) { this.effects.removeEmitter(this.fireEmitter); this.fireEmitter = null; }
    this.syncModel();
  }

  // Standbild des Wracks (eigene Materialkopien), höchstens drei Wracks gleichzeitig
  leaveWreck() {
    const src = this.model.group;
    src.updateMatrixWorld(true);
    const w = src.clone(true);
    w.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material;
      if (mat && mat.transparent) { if (mat.opacity < 0.05) o.visible = false; return; }   // Rotorscheibe ausblenden, Glas bleibt
      if (mat) o.material = mat.clone();
    });
    this.scene.add(w);
    const list = Helicopter.wrecks || (Helicopter.wrecks = []);
    list.push(w);
    while (list.length > 3) {
      const old = list.shift();
      this.scene.remove(old);
      old.traverse((o) => { if (o.isMesh && o.material && o.material.dispose) o.material.dispose(); });
    }
  }

  get mass() { const S = this.spec; return S.emptyMass + (S.fuelMassFull * this.fuel) / 100 + this.passengers.length * S.paxMass + (this.extMass || 0); }
  get speed() { return Math.hypot(this.vel.x, this.vel.z); }

  addPassenger(p) { this.passengers.push(p); this.updatePassengerDisplay(); }
  removePassenger() { const p = this.passengers.pop(); this.updatePassengerDisplay(); return p; }

  updatePassengerDisplay() {
    const seats = this.model.seats;
    const list = this.passengers.concat(Array.from({ length: this.playerPax || 0 }, () => ({ type: 'us' })));
    for (let i = 0; i < seats.length; i++) {
      const p = list[i];
      let f = this.seatFigs[i];
      if (p) {
        if (!p.fig) p.fig = figFor(p.type);
        const type = p.fig;
        if (!f || f.type !== type) {
          if (f) this.model.group.remove(f.group);
          const s = seats[i];
          if (type === 'cargo') {
            // Nachschubkiste auf dem Kabinenboden
            f = { type, group: new THREE.Mesh(crateGeo, crateMat) };
            f.group.position.set(s.p[0], -this.spec.skidH + 0.95, s.p[1]);
            f.group.rotation.y = s.r;
          } else {
            f = new Figure(type);
            f.group.position.set(s.p[0], 0, s.p[1]);
            f.group.rotation.y = s.r;
            f.sit(s.sit[0], s.sit[1]);
          }
          this.model.group.add(f.group);
          this.seatFigs[i] = f;
        }
        f.group.visible = true;
      } else if (f) f.group.visible = false;
    }
  }

  // Tür-Punkt am Boden (für ein-/aussteigende Soldaten)
  doorPoint(side, out = new THREE.Vector3()) {
    if (this.spec.door === 'ramp') out.set(side === 'left' ? -0.9 : 0.9, -this.spec.skidH, this.spec.rampZ + 1.6);
    else out.set(side === 'left' ? -2.2 : 2.2, -this.spec.skidH, 0.2);
    out.applyQuaternion(this.quat).add(this.pos);
    return out;
  }

  takeDamage(n, kind = 'bullet') {
    if (this.crashed || !(n > 0)) return;   // nie „heilen“ (z. B. harte Landung mit Restfahrt)
    // Schon kampfunfähig: weitere Treffer ändern nichts mehr, nur ein Volltreffer (Rakete, Bombe) zerreißt die Maschine
    if (this.downed && this.hp <= 0) { if (kind === 'bullet' && n >= 25) this.crash('Abgeschossen!'); return; }
    if (kind === 'bullet') n *= this.spec.armor || 1;   // Kampfhubschrauber sind gepanzert
    this.hp -= n;
    this.damageTaken += n;
    this.lastHit = performance.now() / 1000;
    if (kind === 'bullet' && !this.leak && this.hp < 80 && rand() < 0.08) { this.leak = true; this.leakRate = 0.45 + rand() * 0.3; this.events.push('leak'); }
    // weitere Treffer reißen das Leck weiter auf
    else if (kind === 'bullet' && this.leak && rand() < 0.15) this.leakRate = Math.min(1.6, (this.leakRate || 0.5) + 0.15);
    // Triebwerkstreffer (realistisch): bei schwerem Beschuss kann das Triebwerk ausfallen – Autorotation
    if (kind === 'bullet' && this.realism && this.engineOn && this.hp < 70 && rand() < 0.012 * n) this.failEngine('hit');
    if (this.hp <= 0) {
      this.hp = 0;
      // Struktur 0 durch Beschuss: entweder Absturz oder die Maschine ist kampfunfähig und muss notlanden.
      // Volltreffer (Rakete, schweres Kaliber in Serie) und Bodenkontakt in der Luft enden immer im Absturz.
      if (kind === 'bullet' && n < 25 && !this.contact && rand() < 0.65) this.disable('shot');
      else if (kind === 'bullet' && n < 25 && this.contact) this.disable('shot');
      else this.crash(kind === 'bullet' ? 'Abgeschossen!' : 'Hubschrauber zerstört!');
    }
  }

  // Maschine kampfunfähig (Struktur 0 oder technischer Defekt): Triebwerk aus, nur noch Autorotation bis zum Boden
  disable(why, announce = true) {
    if (this.crashed || this.downed) return;
    this.downed = why;
    this.tech = null;
    // Realistisch: Triebwerk aus → Autorotation. Sonst: Notleistung – Höhe nicht mehr zu halten, kontrolliertes Sinken
    if (this.engineOn && this.realism !== false) { this.engineOn = false; this.failType = 'down'; }
    if (announce) this.events.push(why === 'shot' ? 'structfail' : 'techdown');
  }

  // Technische Störung im Flug: 'engine' (sofort aus), 'chip' (Getriebe – bald Ausfall), 'fire' (Triebwerksbrand)
  techFault(kind) {
    if (this.crashed || this.downed || this.tech) return;
    if (kind === 'engine') { this.disable('tech', false); this.events.push('tech_engine'); return; }
    this.tech = { kind, t: 0, limit: kind === 'fire' ? 50 : 90 };
    this.events.push('tech_' + kind);
  }

  // Triebwerksausfall (Treffer oder Übung): Rotor läuft frei weiter, Pilot muss autorotieren
  failEngine(type = 'hit') {
    if (!this.engineOn || this.crashed) return;
    this.engineOn = false;
    this.failType = type;
    this.events.push(type === 'drill' ? 'drill' : 'enginefail');
  }

  // quiet: Notlandung überlebt – die Maschine bleibt als Wrack stehen (keine Explosion)
  crash(cause, quiet = false) {
    if (this.crashed) return;
    this.crashed = true;
    this.crashCause = cause;
    this.engineOn = false;
    this.quietWreck = quiet;
    this.tech = null;
    this.events.push('crash');
    this.crashTimer = 0;
    if (quiet) {
      this.yawRate = 0;
      this.vel.set(0, 0, 0);
      for (const m of this.model.tint) m.color.setRGB(0.72, 0.7, 0.68);
      return;
    }
    this.effects.explosion(this.pos.x, this.pos.y, this.pos.z, 1.2);
    for (const m of this.model.tint) m.color.setRGB(0.3, 0.28, 0.26);
    this.yawRate = 2.5 + rand() * 2;
  }

  update(dt, ctl, world, assist = true) {
    const m = this.model;
    if (this.crashed) { this.updateCrashed(dt, world); this.animate(dt); return; }

    // Triebwerk / Rotor (ohne Triebwerk: Rotordrehzahl aus der Autorotation, siehe Schub)
    if (this.engineOn) this.rpm = Math.min(1, this.rpm + dt * (this.coldStart ? 0.13 : 0.3));   // Kaltstart: Rotor läuft langsamer hoch

    if (this.engineOn) {
      const burn = (FUEL.idleBurn + FUEL.thrustBurn * this.thrustFrac) * this.spec.burn * (T.real ? 0.45 : 1) + (this.leak ? this.leakRate || 0.5 : 0);
      this.fuel -= burn * dt;
      this.burnRate = burn;
      if (this.fuel <= 0) { this.fuel = 0; this.engineOn = false; this.failType = 'fuel'; this.events.push('flameout'); }
    } else {
      this.burnRate = 0;
      // Tankleck: Sprit läuft auch bei stehendem Triebwerk aus
      if (this.leak && this.fuel > 0) { this.fuel = Math.max(0, this.fuel - (this.leakRate || 0.5) * dt); this.burnRate = this.leakRate || 0.5; }
    }
    // Tankleck: sichtbare Spritfahne unter dem Rumpf
    if (this.leak && this.fuel > 0 && rand() < dt * 25 * this.effects.mul) {
      const lp = (this._leakP || (this._leakP = new THREE.Vector3())).set(0, -this.spec.skidH * 0.55, 1.2).applyQuaternion(this.quat).add(this.pos);
      this.effects.smoke.spawn(lp.x, lp.y, lp.z, this.vel.x * 0.3 + (rand() - 0.5) * 0.4, -1.5, this.vel.z * 0.3 + (rand() - 0.5) * 0.4, 1.2, 0.2, 1.6, 0.85, 0.83, 0.78, 0.35, 0.6, 0.1);
    }
    // Nach einer Notlandung (Triebwerksausfall, nicht leerer Tank) startet die Crew das Triebwerk neu
    if (!this.engineOn && this.failType && this.failType !== 'fuel' && !this.downed && this.onGround && this.groundTime > 8 && this.fuel > 5) {
      this.engineOn = true; this.failType = null; this.events.push('restart');
    }

    // Laufende technische Störung: Getriebe-Chip → Triebwerk fällt nach Ablauf aus, Brand → Maschine zerbricht
    if (this.tech && this.tech.limit) {
      this.tech.t += dt;
      if (this.tech.kind === 'fire') { this.hp = Math.max(1, this.hp - dt * 0.6); }
      if (this.tech.t > this.tech.limit) {
        if (this.tech.kind === 'fire' && !this.contact) { this.crash('Triebwerksbrand – Maschine in der Luft explodiert!'); return; }
        if (!this.contact) this.disable('tech');
      }
    }
    if (!this.contact) this.flightT += dt;

    const S = this.spec;
    const mass = this.mass, W = mass * G;
    const ground = world.groundHeight(this.pos.x, this.pos.z);
    this.agl = Math.max(0, this.gearClearance(world));
    const ge = 1 + 0.13 * clamp(1 - this.agl / (S.rotorRadius * 1.5), 0, 1);   // Bodeneffekt bis ca. 1 Rotordurchmesser
    const power = (this.engineOn ? 1 : 0.58) * (this.hp < 25 ? 0.87 : 1) * (1 - 0.35 * (this.ice || 0));   // Vereisung kostet Leistung
    const Tmax = S.maxThrust * ge * power * this.rpm * this.rpm;

    // Lage
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.fwd.set(-sy, 0, -cy);
    this.right.set(cy, 0, -sy);
    const vf = this.vel.dot(this.fwd), vr = this.vel.dot(this.right);
    const hs = Math.hypot(vf, vr);
    let tp = -ctl.pitch * S.maxPitch;
    let tr = -ctl.roll * S.maxRoll;
    if (assist) {
      const ap = 1 - Math.min(1, Math.abs(ctl.pitch) / 0.15);
      const ar = 1 - Math.min(1, Math.abs(ctl.roll) / 0.15);
      tp += clamp(vf * 0.03, -0.26, 0.26) * ap;
      tr += clamp(vr * 0.04, -0.26, 0.26) * ar;
    }
    // Fest am Boden (Kollektiv unten): Lage folgt nur dem Gelände, kein Abbremsen per Neigung
    this.grounded = this.contact && ctl.collective < 0.15 && this.thrust < 0.97 * this.mass * G;
    if (this.grounded && this.groundTP !== undefined) { tp = this.groundTP; tr = this.groundTR; }
    const k = damp(3.2 * S.agility, dt);
    // Nicken mit kurzer Trägheit: die Nase setzt weich ein statt schlagartig (Endlage unverändert)
    const wantRate = (tp - this.pitch) * 3.2 * S.agility;
    this.pitchRate = (this.pitchRate || 0) + (wantRate - (this.pitchRate || 0)) * damp(12.8 * S.agility, dt);   // kritisch gedämpft: kein Überschwingen
    this.pitch += this.pitchRate * dt;
    this.roll += (tr - this.roll) * k;
    // Wirbelringstadium: schnelles Sinken fast ohne Fahrt – der Rotor sitzt im eigenen Abwind, Auftrieb bricht ein
    if (this.realism && this.engineOn && !this.contact && this.agl > 6) {
      const on = clamp((-this.vel.y - 5) / 3, 0, 1) * clamp((9 - hs) / 4, 0, 1);
      const was = this.vrs || 0;
      this.vrs = was + (on - was) * damp(on > was ? 1.5 : 0.9, dt);
      if (was < 0.3 && this.vrs >= 0.3) this.events.push('vrs');
      if (this.vrs > 0.05) {
        const t = performance.now() / 1000;
        this.pitch += Math.sin(t * 9.1) * 0.012 * this.vrs;
        this.roll += Math.sin(t * 7.3 + 1) * 0.016 * this.vrs;
      }
    } else this.vrs = Math.max(0, (this.vrs || 0) - dt);

    const speedFac = clamp((hs - 10) / 25, 0, 1);
    let yt = -ctl.yaw * S.yawRate * (1 - 0.45 * speedFac) + this.roll * 1.1 * speedFac;
    if (vf > 8) yt += -Math.atan2(vr, vf) * 1.4 * speedFac;
    if (this.contact) yt *= this.thrust > 0.7 * W ? 0.5 : 0;
    this.yawRate += (yt - this.yawRate) * damp(3 * S.agility, dt);
    this.yaw += this.yawRate * dt;

    // Rotorkreisebene (bestimmt die Schubrichtung) und Rumpflage getrennt: Im Reiseflug liegt der Rumpf
    // fast waagerecht, nur beim Beschleunigen und Abbremsen neigt sich die Nase deutlich.
    this.euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.quat.setFromEuler(this.euler);
    this.up.copy(UP).applyQuaternion(this.quat);
    const dragAcc = this.kDrag * vf * vf + 0.05 * Math.abs(vf);
    const trim = this.contact ? 0 : Math.sign(vf) * Math.atan(dragAcc / G) * 0.88;
    this.bodyPitch = this.pitch + trim;
    if (Math.abs(trim) > 0.001) {
      this.euler.set(this.bodyPitch, this.yaw, this.roll, 'YXZ');
      this.quat.setFromEuler(this.euler);
    }

    // Schub (Kollektiv als Steig-/Sinkratenvorgabe)
    let vyT = ctl.collective >= 0 ? ctl.collective * S.climbRate : ctl.collective * S.sinkRate;
    // Höhe halten (Tastatur, kein Kollektiv): Sollhöhe merken und sanft darauf zurückregeln
    if (ctl.altHold && !this.contact && this.engineOn && !this.downed) {
      // erst Steig-/Sinkrate abbauen, dann die erreichte Höhe festhalten
      if (this.holdY == null && Math.abs(this.vel.y) < 0.6) this.holdY = this.pos.y;
      vyT = this.holdY == null ? 0 : clamp((this.holdY - this.pos.y) * 0.7, -2.5, 2.5);
    } else this.holdY = null;
    if (this.contact && ctl.collective < 0.08) vyT = -3;
    else if (assist && vyT < 0 && this.agl < 22) vyT = Math.max(vyT, -1.5 - this.agl * 0.6); // Landehilfe: bremst die hohe Sinkrate bodennah rechtzeitig ab
    if (this.pos.y > 2400) vyT = Math.min(vyT, 0);
    if (this.downed && this.engineOn && !this.contact) vyT = Math.min(vyT, this.agl > 12 ? -3 : -1.2);   // Notleistung: sinkt immer
    const cosT = Math.max(this.up.y, 0.35);
    const Treq = (mass * (G + (vyT - this.vel.y) * 2.2)) / cosT;
    if (this.engineOn) this.thrust = clamp(Treq, 0, Tmax * (1 - 0.5 * (this.vrs || 0)));
    else {
      // Autorotation: Durchströmung von unten treibt den Rotor an, Blattanstellwinkel (Kollektiv) erzeugt Schub
      // und kostet Drehzahl. Kollektiv unten = Drehzahl halten, kurz vor dem Boden ziehen = Abfangen.
      const cp = 0.775 + 0.525 * clamp(ctl.collective, -1, 1);
      // Durchströmung: Sinken plus Abfangen (Nase hoch bei Fahrt drückt Luft von unten durch den Rotor)
      const flare = Math.max(0, -(this.vel.x * this.up.x + this.vel.z * this.up.z));
      const inflow = Math.max(0, -this.vel.y) + 0.04 * hs + flare * 0.6;
      const r2 = this.rpm * this.rpm;
      this.thrust = Math.min(W * r2 * (cp + 0.075 * inflow), S.maxThrust * 1.3 * r2);
      this.rpm = clamp(this.rpm + (0.006 * inflow - 0.1 * cp * r2 - 0.012) * dt, this.contact ? 0 : 0.25, 1.08);
    }
    this.thrustFrac = this.thrust / S.maxThrust;

    // Kräfte
    // Vortrieb nur aus der Neigung: Waagerechter Schubanteil entspricht dem Schub für Höhe halten,
    // damit Steigen und Sinken (Kollektiv) die Geschwindigkeit nicht verändern
    let Th = this.thrust;
    if (this.engineOn && !this.contact) { const Tlvl = (mass * G) / cosT; Th = Math.min(Tlvl, Tmax * (1 - 0.5 * (this.vrs || 0))); }
    const a = this._v.set(this.up.x * Th / mass, this.up.y * this.thrust / mass, this.up.z * Th / mass);
    a.y -= G;
    const df = -(this.kDrag * Math.abs(vf) * vf + 0.05 * vf);
    const dr = -(0.006 * Math.abs(vr) * vr + 0.3 * vr);
    a.x += this.fwd.x * df + this.right.x * dr;
    a.z += this.fwd.z * df + this.right.z * dr;
    a.y -= 0.01 * Math.abs(this.vel.y) * this.vel.y + 0.15 * this.vel.y;
    // Böen und Turbulenz über der heißen Wüste
    if (T.gusts && !this.contact) {
      const t = this.gustT = (this.gustT || rand() * 100) + dt;
      const gs = T.gusts * (0.4 + 0.6 * Math.max(0, Math.sin(t * 0.13) * Math.sin(t * 0.071 + 1)));
      const sizeK = 7.3 / S.rotorRadius;
      a.x += (Math.sin(t * 0.37) + 0.5 * Math.sin(t * 1.3 + 2)) * 1.1 * gs * sizeK;
      a.z += (Math.cos(t * 0.29 + 1) + 0.5 * Math.sin(t * 1.7)) * 1.1 * gs * sizeK;
      a.y += Math.sin(t * 2.3) * Math.sin(t * 0.9 + 3) * 1.4 * gs * sizeK;
      this.gustLevel = gs;
    }
    // Wetter: Böen in Bodennähe, Gewitterzellen (aus wxHazards.js)
    if (this.wxA && !this.contact) a.add(this.wxA);
    // Fallwinde und Verwirbelungen an Gipfel-Landezonen
    const pk = !this.contact && world.peakNear ? world.peakNear(this.pos.x, this.pos.z) : null;
    if (pk && this.pos.y < pk.y + 90) {
      const t = this.peakT = (this.peakT || 0) + dt;
      const k = 1 - Math.hypot(this.pos.x - pk.x, this.pos.z - pk.z) / 220;
      a.x += (Math.sin(t * 1.9) + 0.6 * Math.sin(t * 4.3)) * 1.5 * k;
      a.z += (Math.cos(t * 1.4 + 1) + 0.6 * Math.sin(t * 3.7 + 2)) * 1.5 * k;
      a.y += (Math.sin(t * 2.6) * 0.9 - 0.7) * k;
    }
    // Kartenrand
    this.boundaryWarn = false;
    const lim = HALF - 180;
    if (Math.abs(this.pos.x) > lim) { a.x -= Math.sign(this.pos.x) * (Math.abs(this.pos.x) - lim) * 0.12; this.boundaryWarn = true; }
    if (Math.abs(this.pos.z) > lim) { a.z -= Math.sign(this.pos.z) * (Math.abs(this.pos.z) - lim) * 0.12; this.boundaryWarn = true; }
    this.vel.addScaledVector(a, dt);
    // Harte Höchstgeschwindigkeit (z. B. CH-53: 130 kt), auch im Sturzflug
    if (S.vlimit) {
      const vl = (S.vlimit - 0.4) / 1.944, hv = Math.hypot(this.vel.x, this.vel.z);
      if (hv > vl) { const k = vl / hv; this.vel.x *= k; this.vel.z *= k; }
    }
    this.pos.addScaledVector(this.vel, dt);

    // Bodenkontakt über die Aufsetzpunkte (Räder/Kufen): der tiefste Punkt setzt zuerst auf,
    // z. B. das Heckrad beim Abfangen mit hochgenommener Nase
    const gh = world.height(this.pos.x, this.pos.z);
    const water = gh < -0.05;
    let clear = this.gearClearance(world);
    // Kein Hüpfen: steht die Maschine und hebt nicht ab, bleibt sie am Boden „kleben“
    if (this.grounded && clear > 0 && clear < 0.35 && this.vel.y < 1) { this.pos.y -= clear; clear = 0; }
    // Google 3D: Gebäude und Bäume stecken im Höhenraster – ein plötzlicher Sprung nach oben ist eine Wand
    if (T.real && clear < -2.2 && this.speed > 3) { this.crash('Gegen ein Hindernis geprallt!'); return; }
    if (clear <= 0) {
      if (!this.contact) {
        const vy = this.vel.y, h2 = this.speed;
        this.touchVy = vy; this.touchHs = h2;
        const tilt = Math.acos(clamp(this.up.y, -1, 1));
        if (water && (vy < -1.5 || h2 > 4)) { this.crash('Notwasserung im Fluss!'); }
        else if (vy < -9 || h2 > 22 || tilt > 0.75) this.crash('Absturz – zu harte Landung!');
        else if (this.downed && (vy < -4.2 || h2 > 9)) this.events.push('hardlanding');
        else if (vy < -4.2 || h2 > 9) {
          this.takeDamage(Math.max(0, -vy - 4.2) * 9 + Math.max(0, h2 - 9) * 2.5, 'impact');
          this.events.push('hardlanding');
        } else this.events.push('touchdown');
      }
      this.pos.y -= clear;
      if (this.vel.y < 0) this.vel.y = 0;
      const fr = damp(this.thrust > 0.9 * W ? 0.8 : this.speed < 4 ? 10 : 5, dt);
      this.vel.x *= 1 - fr;
      this.vel.z *= 1 - fr;
      if (this.grounded && this.speed < 0.4) { this.vel.x = 0; this.vel.z = 0; }
      this.contact = true;
      if (water) { this.takeDamage(4 * dt, 'impact'); this.events.push('water'); }
      if (this.thrust < 0.95 * W) {
        const n = world.normal(this.pos.x, this.pos.z, this._n);
        const tP = -Math.asin(clamp(n.dot(this.fwd), -1, 1));
        const tR = -Math.asin(clamp(n.dot(this.right), -1, 1));
        this.groundTP = tP; this.groundTR = tR;
        const kk = damp(8, dt);
        this.pitch += (tP - this.pitch) * kk;
        this.roll += (tR - this.roll) * kk;
        this.slope = Math.acos(n.y);
        if (this.slope > 0.33) {
          this.vel.x += n.x * 4 * dt; this.vel.z += n.z * 4 * dt;
          this.events.push('slope');
        }
      }
    } else this.contact = false;
    this.onGround = this.contact && this.speed < 1.6 && Math.abs(this.vel.y) < 0.8;
    this.groundTime = this.onGround ? this.groundTime + dt : 0;

    // Hochwasser: Hochspannungsleitungen und Gebäude
    if (world.wireDistance) {
      this.wireDist = world.wireDistance(this.pos);
      if (this.wireDist < S.rotorRadius * 0.9) { this.crash('In die Hochspannungsleitung geflogen!'); return; }
    }
    // Google 3D: Windräder, Masten, Türme, Schornsteine
    if (world.obstacleDistance) {
      const o = world.obstacleDistance(this.pos);
      this.obstDist = o ? o.d : 1e9;
      if (o && o.d < S.rotorRadius * 0.85) {
        this.crash({ wind: 'In ein Windrad geflogen!', tower: 'Gegen einen Mast geflogen!', mast: 'Gegen einen Sendemast geflogen!', chimney: 'Gegen einen Schornstein geflogen!' }[o.what] || 'Gegen ein Hindernis geflogen!');
        return;
      }
    }
    if (world.houseHit && world.houseHit(this.pos.x, this.pos.z, S.rotorRadius * 0.55, this.pos.y - S.skidH)) { this.crash('Mit einem Gebäude kollidiert!'); return; }
    if (world.bldg && world.bldg.heliHit(this.pos.x, this.pos.z, S.rotorRadius * 0.55, this.pos.y - S.skidH)) { this.crash('Mit einem Gebäude kollidiert!'); return; }
    // Bäume: Berührt der Rotor (oder Rumpf) einen Baum, stürzt die Maschine ab.
    // Gesucht wird mit etwas größerem Radius, damit vorher eine Warnung kommt.
    // KI-Piloten (ohne menschlichen Piloten) werden wie bisher nur weggedrückt.
    let tc = null;
    const rHit = S.rotorRadius * 0.85, rWarn = S.rotorRadius * 1.25;
    for (const rc of this.model.rotorCenters) {
      const wx = this.pos.x + this.fwd.x * -rc.z, wz = this.pos.z + this.fwd.z * -rc.z;
      const c = world.treeContact(wx, wz, rWarn, this.pos.y - S.skidH, this.pos.y + S.rotorTop);
      if (c && (!tc || c.pen > tc.pen)) tc = c;
    }
    if (tc) {
      const pen = tc.pen - (rWarn - rHit);   // Überdeckung mit dem echten Rotorkreis
      if (pen > 0.6 && this.humanPilot) {
        this.effects.puff(tc.x, Math.min(this.pos.y + 2.5, tc.top), tc.z, 0.22, 0.4, 0.15, 3, 1.5, 3, 1);
        this.crash(T.crashTrees);
        return;
      }
      this.treeWarn = 0.5;
      if (pen > 0) {
        const dx = this.pos.x - tc.x, dz = this.pos.z - tc.z;
        const l = Math.hypot(dx, dz) || 1;
        this.vel.x += (dx / l) * 14 * dt; this.vel.z += (dz / l) * 14 * dt;
        this.vel.y = Math.max(this.vel.y, 0.5);
        this.vel.multiplyScalar(1 - damp(2, dt));
        this.takeDamage(28 * dt, 'impact');
        if (pen > 6 && this.pos.y < tc.top - 5) this.crash(T.crashTrees);
        if (rand() < dt * 8) this.effects.puff(tc.x + dx * 0.4, Math.min(this.pos.y + 2.5, tc.top), tc.z + dz * 0.4, 0.22, 0.4, 0.15, 2, 1.5, 3, 1);
      }
    }
    this.treeWarn = Math.max(0, this.treeWarn - dt);

    this.fx(dt, world);
    this.syncModel();
    this.animate(dt);
  }

  // Kleinster Abstand eines Rads/einer Kufe zum Boden (negativ = im Boden)
  gearClearance(world) {
    let min = 1e9;
    const p = this._g || (this._g = new THREE.Vector3());
    for (const g of this.gear) {
      p.copy(g).applyQuaternion(this.quat).add(this.pos);
      const c = p.y - Math.max(world.height(p.x, p.z), 0);
      if (c < min) min = c;
    }
    return min;
  }

  // Rotorabwind und Schadensrauch (lokal und für Hubschrauber anderer Spieler)
  fx(dt, world) {
    if (this.crashed) return;
    // Rotorabwind-Staub
    // Wüste (Afghanistan, Mali): Brownout setzt früher ein, ist dichter und hält sich am Boden, solange der Rotor dreht
    const K = T.heavyDust || 0;
    const dustH = 22 * Math.sqrt(this.spec.rotorRadius / 7.3) * (T.dust > 1 ? 1.4 : 1) * (1 + 0.45 * K);
    const inFob0 = Math.hypot(this.pos.x - world.fob.x, this.pos.z - world.fob.z) < 220;
    const bo = T.dust > 1 && !inFob0 && this.rpm > 0.5 ? clamp(1 - this.agl / (dustH * (0.55 + 0.2 * K)), 0, 1) * Math.min(1, Math.max(this.thrustFrac * (1.4 + 0.3 * K), K * this.rpm)) * Math.min(1, world.dustAt(this.pos.x, this.pos.z) * (1 + 0.5 * K))
      * clamp(1 - (this.speed - 7) / 15, 0, 1) : 0;   // nur im Schwebe-/Landeanflug – im schnellen Tiefflug bleibt der Staub hinter dem Hubschrauber
    this.brownout = (this.brownout || 0) + (bo - (this.brownout || 0)) * Math.min(1, dt * (bo > (this.brownout || 0) ? 0.8 + 0.8 * K : 2 - 1.3 * K));
    if (this.rpm > 0.5 && this.agl < dustH) {
      const rate = (1 - this.agl / dustH) * 70 * Math.max(0.3, this.thrustFrac) * this.effects.mul * T.dust * (this.spec.rotorRadius / 7.3) * (1 + 1.3 * K);
      const rr = this.spec.rotorRadius / 7.3;
      this.dustAcc = (this.dustAcc || 0) + rate * dt;
      const inFob = Math.hypot(this.pos.x - world.fob.x, this.pos.z - world.fob.z) < 220;
      while (this.dustAcc > 1) {
        this.dustAcc -= 1;
        const ang = rand() * Math.PI * 2, r = (3 + rand() * 7) * rr;
        const px = this.pos.x + Math.cos(ang) * r, pz = this.pos.z + Math.sin(ang) * r;
        const ph = world.height(px, pz);
        const sp = 8 + rand() * 6;
        if (ph < 0) this.effects.dust(px, 0.3, pz, Math.cos(ang) * sp, Math.sin(ang) * sp, 0.82, 0.85, 0.82, 1.2);
        else if (T.dust > 1 && !inFob && world.dustAt(px, pz) > 0.5) { const c = T.dustCol || [0.86, 0.77, 0.6]; this.effects.dust(px, ph + 0.4, pz, Math.cos(ang) * sp * rr * (1 + 0.3 * K), Math.sin(ang) * sp * rr * (1 + 0.3 * K), c[0], c[1], c[2], 3.2 * Math.sqrt(rr) * (1 + 0.6 * K), 2.2 * (1 + 0.7 * K), 0.7 + 0.15 * K, 2.4 * (1 + 0.4 * K)); } // Brownout / Whiteout
        else if (T.dust > 1) { const c = T.dustCol || [0.82, 0.73, 0.59]; this.effects.dust(px, ph + 0.4, pz, Math.cos(ang) * sp * rr, Math.sin(ang) * sp * rr, c[0] * 0.85, c[1] * 0.85, c[2] * 0.85, 1.8, 1.2, 0.45); }
        else if (inFob) this.effects.dust(px, ph + 0.4, pz, Math.cos(ang) * sp, Math.sin(ang) * sp, 0.62, 0.45, 0.32, 1.5);
        else this.effects.dust(px, ph + 0.4, pz, Math.cos(ang) * sp, Math.sin(ang) * sp, 0.52, 0.5, 0.36, 1.3);
      }
    }

    // Schadensrauch
    if (this.hp < 50 && !this.smokeEmitter) {
      this.smokeEmitter = this.effects.addEmitter({ type: 'damage', rate: 12, acc: 0, src: () => (this.crashed ? null : this.exhaustPos()) });
    }
    if (this.smokeEmitter) { this.smokeEmitter.dark = this.hp < 25; this.smokeEmitter.fire = this.hp < 15; }
    if (this.hp >= 50 && this.smokeEmitter) { this.effects.removeEmitter(this.smokeEmitter); this.smokeEmitter = null; }

  }

  // ---------------------------------------------------------------- Netzwerk
  getState() {
    const p = this.pos, q = this.quat, v = this.vel;
    const f = (this.crashed ? 1 : 0) | (this.engineOn ? 2 : 0) | (this.contact ? 4 : 0) | (this.onGround ? 8 : 0) | (this.leak ? 16 : 0) | (this.quietWreck ? 32 : 0);
    const r = (x, n = 100) => Math.round(x * n) / n;
    return [r(p.x), r(p.y), r(p.z), r(q.x, 1e4), r(q.y, 1e4), r(q.z, 1e4), r(q.w, 1e4), r(v.x), r(v.y), r(v.z),
      r(this.rpm), r(this.fuel), r(this.hp), f, r(this.yaw, 1e3), r(this.thrustFrac), r(this.damageTaken), r(this.agl)];
  }

  applyState(st, cause) {
    if (!this.net) this.net = { p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), t: 0 };
    const n = this.net;
    const jump = n.t === 0 || this.pos.distanceTo(n.p.set(st[0], st[1], st[2])) > 60;
    n.p.set(st[0], st[1], st[2]); n.v.set(st[7], st[8], st[9]); n.q.set(st[3], st[4], st[5], st[6]); n.t = performance.now();
    if (jump) { this.pos.copy(n.p); this.quat.copy(n.q); }
    this.vel.copy(n.v);
    this.rpm = st[10]; this.fuel = st[11];
    const hp0 = this.hp;
    this.hp = st[12];
    this.hpDrop = Math.max(0, hp0 - this.hp);
    const f = st[13];
    this.engineOn = !!(f & 2); this.contact = !!(f & 4); this.onGround = !!(f & 8); this.leak = !!(f & 16);
    this.yaw = st[14]; this.thrustFrac = st[15]; this.damageTaken = st[16]; this.agl = st[17];
    if ((f & 1) && !this.crashed) this.crash(cause || 'Abgestürzt!', !!(f & 32));
    if (!(f & 1) && this.crashed) { this.reset(n.p.x, n.p.y - this.spec.skidH, n.p.z, this.yaw); this.pos.copy(n.p); this.quat.copy(n.q); }
  }

  // Hubschrauber, dessen Flugphysik ein anderes Gerät berechnet
  updateRemote(dt, world) {
    if (this.net && this.net.t) {
      const n = this.net;
      const age = Math.min(0.4, (performance.now() - n.t) / 1000);
      const tx = n.p.x + n.v.x * age, ty = n.p.y + n.v.y * age, tz = n.p.z + n.v.z * age;
      const k = damp(12, dt);
      this.pos.x += (tx - this.pos.x) * k; this.pos.y += (ty - this.pos.y) * k; this.pos.z += (tz - this.pos.z) * k;
      this.quat.slerp(n.q, k);
    }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    this.fwd.set(-sy, 0, -cy);
    this.right.set(cy, 0, -sy);
    this.up.set(0, 1, 0).applyQuaternion(this.quat);
    this.fx(dt, world);
    this.syncModel();
    this.animate(dt);
  }

  exhaustPos() { return this.model.group.localToWorld(this.model.exhaust.clone()); }

  updateCrashed(dt, world) {
    this.crashTimer += dt;
    if (this.quietWreck) {
      // notgelandetes Wrack: steht, Rotor läuft aus
      this.rpm = Math.max(0, this.rpm - dt * 0.12);
      this.syncModel();
      return;
    }
    const gnd = world.groundHeight(this.pos.x, this.pos.z);
    if (this.pos.y - this.spec.skidH > gnd + 0.1) {
      this.vel.y -= G * dt;
      this.vel.x *= 1 - damp(0.4, dt); this.vel.z *= 1 - damp(0.4, dt);
      this.pos.addScaledVector(this.vel, dt);
      this.yaw += this.yawRate * dt;
      this.roll += dt * 0.6;
      if (this.pos.y - this.spec.skidH <= gnd) {
        this.pos.y = gnd + this.spec.skidH - 0.4;
        this.effects.explosion(this.pos.x, this.pos.y, this.pos.z, 1.5);
        this.events.push('impact');
        this.vel.set(0, 0, 0);
      }
    } else {
      this.pos.y = gnd + this.spec.skidH - 0.4;
      this.vel.set(0, 0, 0);
      this.yawRate *= 1 - damp(3, dt);
      if (!this.fireEmitter) this.fireEmitter = this.effects.wreckFire(this.pos.x, gnd, this.pos.z);
    }
    this.rpm = Math.max(0, this.rpm - dt * 0.4);
    this.euler.set(this.pitch, this.yaw, Math.min(this.roll, 1.4), 'YXZ');
    this.quat.setFromEuler(this.euler);
    this.syncModel();
  }

  syncModel() {
    const g = this.model.group;
    g.position.copy(this.pos);
    g.quaternion.copy(this.quat);
    g.updateMatrixWorld(true);
  }

  animate(dt) {
    const m = this.model;
    for (const [obj, axis, rate] of m.spin) obj.rotation[axis] += this.rpm * rate * dt;
    m.discMat.opacity = this.rpm > 0.3 ? 0.08 + this.rpm * 0.08 : 0;
    const t = performance.now() / 1000;
    // Heckrampe: am Boden abgesenkt, im Flug waagerecht (Ausblick und Schussfeld nach hinten)
    if (m.ramp && !this.crashed) {
      const r = m.ramp, tgt = this.agl < 0.8 ? r.open : 0;
      r.ang += clamp(tgt - r.ang, -0.18 * dt, 0.18 * dt);
      r.obj.rotation.x = r.ang;
    }
    // Einziehfahrwerk (CH-53): ab 60 kt beim Beschleunigen ein, beim Verzögern unter 80 kt wieder aus.
    // Unter 60 kt oder dicht am Boden immer ausgefahren.
    if (m.retract && !this.crashed) {
      const r = m.retract, kt = this.speed * 1.944;
      const acc = dt > 0 ? (kt - (this._kt ?? kt)) / dt : 0;
      this._kt = kt;
      this._ktAcc = (this._ktAcc || 0) + (acc - (this._ktAcc || 0)) * Math.min(1, dt * 2);
      if (this.agl < 8 || this.contact || kt < 60) r.up = false;
      else if (!r.up && (kt > 80 || this._ktAcc > 0.3)) r.up = true;
      else if (r.up && kt < 80 && this._ktAcc < -0.3) r.up = false;
      r.k = clamp(r.k + (r.up ? dt : -dt) / 2.5, 0, 1);   // 2,5 s Ein-/Ausfahrzeit
      r.obj.position.y = r.k * r.lift;
      r.obj.visible = r.k < 0.999;
    }
    m.beaconMat.color.setHex(!this.crashed && (t % 1.2) < 0.12 ? 0xff2020 : 0x400000);
    // Schatten
    const gnd = this.agl;
    const s = this.spec.shadow + Math.min(gnd, 60) * 0.1;
    this.shadow.visible = gnd < 120 && !(this.realShadows && gnd < 30);
    this.shadow.position.set(this.pos.x + 0, this.pos.y - this.spec.skidH - gnd + 0.25, this.pos.z);
    this.shadow.scale.set(s, s * (this.spec.door === 'ramp' ? 1.8 : 1.25), 1);
    this.shadow.rotation.z = this.yaw;
    this.shadow.material.opacity = Math.max(0, 1 - gnd / 120);
  }
}
