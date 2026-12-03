// Geschosse, Bordschützen (M60/M240H/MG3) und Feindbeschuss
import * as THREE from './lib/three.module.min.js';
import { GUN, G } from './config.js';
import { clamp, wrapAngle, rand } from './util.js';

const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _d = new THREE.Vector3();

export class Combat {
  constructor(game) {
    this.game = game;
    this.bullets = [];   // echte Geschosse der Bordschützen (mit Trefferprüfung)
    this.visual = [];    // rein visuelle Leuchtspuren (Feind / Bodentruppen)
  }

  clear() { this.bullets.length = 0; this.visual.length = 0; this.grenades = []; }

  // visual=true: Geschoss eines anderen Spielers (nur Darstellung, keine Trefferprüfung)
  fire(p, dir, inherit, tracer, visual = false, speed = GUN.muzzleVel, ai = false, he = false, big = false) {
    this.bullets.push({
      p: p.clone(),
      v: dir.clone().multiplyScalar(speed).add(inherit),
      life: 0, tracer, visual, ai, he, big,
    });
  }

  // 70-mm-Rakete (Hydra): fliegt fast gerade mit Rauchspur, große Sprengwirkung
  rocket(p, v, visual = false) {
    this.rockets = this.rockets || [];
    this.rockets.push({ p: p.clone(), v: v.clone(), life: 0, visual });
    const g = this.game;
    g.audio.shot('thump', g.camera.position.distanceTo(p));
  }

  // 40-mm-Granate (M79): fliegt im Bogen und explodiert beim Aufschlag
  grenade(p, v, visual = false) {
    this.grenades = this.grenades || [];
    this.grenades.push({ p: p.clone(), v: v.clone(), life: 0, visual });
  }

  // scale: 1 = 40-mm-Granate, 0.6 = 30-mm-Geschoss, 1.6 = Rakete, 4 = Bombe
  explode(x, y, z, visual, scale = 1) {
    const g = this.game;
    g.effects.explosion(x, y + 0.5, z, 0.45 * Math.min(scale, 3));
    if (scale >= 0.9 || rand() < 0.3) g.audio.boom(g.camera.position.distanceTo(_v.set(x, y, z)) + 60 / scale);
    if (visual) return;
    for (const e of g.units.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.x - x, e.y - y, e.z - z);
      if (e.vehicle) { if (d < 3 * scale) g.units.damageEnemy(e, scale >= 1.5 ? 10 : scale * 3); continue; }
      if (d < 4.5 * scale || (d < 8 * scale && rand() < 0.5)) g.units.killEnemy(e);
      else if (d < 22 * scale) e.suppress = Math.max(e.suppress || 0, 4);
    }
    g.onExplosion && g.onExplosion(x, y, z);
  }

  // Sichtbare Leuchtspur von a nach b; onEnd wird bei Ankunft aufgerufen
  visualShot(a, b, speed, color, tracer, onEnd) {
    const d = new THREE.Vector3().subVectors(b, a);
    const len = d.length();
    this.visual.push({ p: a.clone(), dir: d.divideScalar(len || 1), speed, t: 0, T: len / speed, color, tracer, onEnd });
  }

  update(dt) {
    const g = this.game;
    const world = g.world, fx = g.effects, enemies = g.units.enemies;
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      const ox = b.p.x, oy = b.p.y, oz = b.p.z;
      b.v.y -= G * dt;
      b.p.addScaledVector(b.v, dt);
      b.life += dt;
      let dead = b.life > 2.6;
      // Treffer auf Gegner (Segment gegen Kugel)
      const sx = b.p.x - ox, sy = b.p.y - oy, sz = b.p.z - oz;
      const sl2 = sx * sx + sy * sy + sz * sz;
      // FPV-Drohnen lassen sich abschießen
      if (!b.visual && g.strikes && g.strikes.drones.length && g.strikes.hitTest(ox, oy, oz, sx, sy, sz)) dead = true;
      for (const e of enemies) {
        if (!e.alive || b.visual) continue;
        const cx = e.x - ox, cy = e.y + 0.9 - oy, cz = e.z - oz;
        if (Math.abs(cx) > 900 || Math.abs(cz) > 900) continue;
        const t = clamp((cx * sx + cy * sy + cz * sz) / (sl2 || 1), 0, 1);
        const dx = cx - sx * t, dy = cy - sy * t, dz = cz - sz * t;
        const d2 = dx * dx + dy * dy + dz * dz;
        // KI-Bordschützen treffen Feinde in Deckung deutlich seltener als Spieler
        const hr = e.vehicle ? 2.2 : 0.85;
        if (d2 < hr * hr && (e.vehicle || !(rand() < (e.cover || 0) + (b.ai ? 0.3 : 0)))) {
          if (b.he) { this.explode(b.p.x, b.p.y, b.p.z, false, 0.6); dead = true; break; }
          // gepanzert: Handwaffen kratzen nur, schwere MGs wirken, Panzerfaust/Rakete zerstört
          if (e.vehicle) { g.units.damageEnemy(e, b.big ? 2.5 : 0.3); fx.sparks(b.p.x, b.p.y, b.p.z); dead = true; break; }
          g.units.killEnemy(e);
          fx.puff(e.x, e.y + 1, e.z, 0.35, 0.12, 0.1, 2, 0.8, 1, 0.8);
          dead = true;
          break;
        }
        if (d2 < 7 * 7) e.suppress = Math.max(e.suppress, 2.5);
      }
      // Wandtreffer
      if (!dead && world.bldg && world.bldg.list.length && world.bldg.segHit(ox, oy, oz, b.p.x, b.p.y, b.p.z) >= 0) {
        const t = world.bldg.segHit(ox, oy, oz, b.p.x, b.p.y, b.p.z);
        const hx = ox + sx * t, hy = oy + sy * t, hz = oz + sz * t;
        fx.puff(hx, hy, hz, 0.6, 0.55, 0.45, 2, 0.7, 1.2, 0.8);
        if (b.he) this.explode(hx, hy, hz, b.visual, 0.6);
        dead = true;
      }
      // Bodentreffer
      if (!dead) {
        const gh = world.groundHeight(b.p.x, b.p.z);
        if (b.p.y <= gh) {
          if (world.height(b.p.x, b.p.z) < 0) fx.dust(b.p.x, 0.2, b.p.z, 0, 0, 0.85, 0.88, 0.85, 0.6);
          else fx.puff(b.p.x, gh + 0.3, b.p.z, 0.45, 0.38, 0.27, 2, 0.9, 1.5, 0.9);
          for (const e of enemies) if (e.alive && Math.abs(e.x - b.p.x) < 9 && Math.abs(e.z - b.p.z) < 9) e.suppress = Math.max(e.suppress, 2.5);
          if (b.he) this.explode(b.p.x, gh, b.p.z, b.visual, 0.6);
          dead = true;
        }
      }
      if (b.tracer && !dead) {
        _v.copy(b.v).normalize();
        fx.tracer(b.p.x, b.p.y, b.p.z, -_v.x, -_v.y, -_v.z, 11, 1.0, 0.28, 0.16);
      }
      if (dead) this.bullets.splice(i, 1);
    }

    const gr = this.grenades || [];
    for (let i = gr.length - 1; i >= 0; i--) {
      const n = gr[i];
      n.v.y -= G * dt;
      n.p.addScaledVector(n.v, dt);
      n.life += dt;
      let boom = n.life > 12;
      const gh = world.groundHeight(n.p.x, n.p.z);
      if (n.p.y <= gh + 0.1) { n.p.y = gh; boom = true; }
      if (!boom && !n.visual && n.life > 0.15) {
        for (const e of enemies) if (e.alive && Math.hypot(e.x - n.p.x, e.y + 1 - n.p.y, e.z - n.p.z) < 1.3) { boom = true; break; }
      }
      if (boom) { gr.splice(i, 1); this.explode(n.p.x, n.p.y, n.p.z, n.visual); continue; }
      fx.glow.spawn(n.p.x, n.p.y, n.p.z, 0, 0, 0, 0.05, 0.25, 0.2, 0.9, 0.8, 0.5, 0.5, 0, 0);
    }

    const rk = this.rockets || [];
    for (let i = rk.length - 1; i >= 0; i--) {
      const n = rk[i];
      n.v.y -= G * 0.25 * dt;
      const ox = n.p.x, oy = n.p.y, oz = n.p.z;
      n.p.addScaledVector(n.v, dt);
      n.life += dt;
      let boom = n.life > 6;
      const gh = world.groundHeight(n.p.x, n.p.z);
      if (n.p.y <= gh + 0.2) { n.p.y = gh; boom = true; }
      if (!boom && !n.visual) {
        for (const e of enemies) if (e.alive && Math.hypot(e.x - n.p.x, e.y + 1 - n.p.y, e.z - n.p.z) < (e.vehicle ? 3 : 1.5)) { boom = true; break; }
      }
      if (boom) { rk.splice(i, 1); this.explode(n.p.x, n.p.y, n.p.z, n.visual, 1.6); continue; }
      // Rauchspur und Triebwerksglühen
      fx.glow.spawn(n.p.x, n.p.y, n.p.z, 0, 0, 0, 0.06, 0.9, 0.4, 1, 0.75, 0.4, 0.9, 0, 0);
      fx.smoke.spawn(ox, oy, oz, 0, 0.3, 0, 1.4, 0.5, 2.6, 0.75, 0.75, 0.72, 0.45, 1.5, 0.2);
    }

    for (let i = this.visual.length - 1; i >= 0; i--) {
      const s = this.visual[i];
      s.t += dt;
      if (s.t >= s.T) {
        if (s.onEnd) s.onEnd();
        this.visual.splice(i, 1);
        continue;
      }
      const d = s.t * s.speed;
      if (s.tracer) {
        fx.tracer(s.p.x + s.dir.x * d, s.p.y + s.dir.y * d, s.p.z + s.dir.z * d, -s.dir.x, -s.dir.y, -s.dir.z, Math.min(10, d), s.color[0], s.color[1], s.color[2]);
      }
    }
  }
}

// ------------------------------------------------------------------ Bordschütze
export class Gunner {
  constructor(side, heli) {
    this.side = side;
    this.heli = heli;
    this.rig = heli.model.guns[side];
    this.baseYaw = this.rig.mount.userData.baseYaw;
    // nicht vorhandener Platz (z. B. rechter Schütze im Apache)
    this.disabled = !(heli.spec.seats || ['pilot', 'left', 'right']).includes(side);
    this.arc = this.rig.mount.userData.arc || heli.spec.gun.arc || { yaw: 1.35, pmin: -1.2, pmax: 0.35 };
    this.yaw = 0;
    this.pitch = -0.3;
    this.reset();
  }

  reset() {
    this.gun = this.heli.spec.gun;
    this.ammo = this.gun.ammo;
    this.mags = (this.gun.mags || 1) - 1;   // Ersatzmagazine
    this.reloadUntil = 0;
    this.cool = 0;
    this.burst = 0;
    this.pause = 0;
    this.target = null;
    this.retarget = 0;
    this.shots = 0;
    this.firing = false;
  }

  // Richtung im Hubschrauber-Koordinatensystem -> Schwenk/Neigung
  anglesTo(worldPoint, out) {
    const pivot = this.rig.mount.getWorldPosition(_w);
    _d.subVectors(worldPoint, pivot);
    const dist = _d.length();
    _q.copy(this.heli.quat).invert();
    _d.applyQuaternion(_q).divideScalar(dist || 1);
    out.yaw = wrapAngle(Math.atan2(-_d.x, -_d.z) - this.baseYaw);
    out.pitch = Math.asin(clamp(_d.y, -1, 1));
    out.dist = dist;
    return out;
  }

  inArc(a) { const r = this.arc; return Math.abs(a.yaw) < r.yaw && a.pitch > r.pmin && a.pitch < r.pmax; }

  // mode: 'player' (lokaler Spieler), 'ai' (KI auf dem Host), 'remote' (Winkel kommen übers Netz)
  update(dt, game, aimInput, fireInput, mode) {
    const h = this.heli;
    this.firing = false;
    this.mode = mode;
    if (h.crashed || this.disabled) return;
    this.cool = Math.max(-0.2, this.cool - dt);
    if (mode === 'remote') {
      if (this.netYaw !== undefined) {
        this.yaw += wrapAngle(this.netYaw - this.yaw) * Math.min(1, dt * 12);
        this.pitch += (this.netPitch - this.pitch) * Math.min(1, dt * 12);
      }
    } else if (mode === 'player') {
      this.yaw = clamp(this.yaw - aimInput.dx, -this.arc.yaw, this.arc.yaw);
      this.pitch = clamp(this.pitch - aimInput.dy, this.arc.pmin, this.arc.pmax);
      for (let n = 0; fireInput && this.cool <= 0 && n < (this.gun.minigun ? 10 : 4); n++) this.tryFire(game, this.gun.minigun ? 0.008 : 0.0035);
    } else {
      this.ai(dt, game);
    }
    this.rig.mount.rotation.y = this.baseYaw + this.yaw;
    this.rig.pitch.rotation.x = this.pitch;
    // Minigun: Laufbündel dreht beim Feuern hoch und läuft nach
    if (this.rig.spin) {
      this.spinV = Math.max(0, (this.spinV || 0) + (this.firing ? 60 : -25) * dt);
      this.spinV = Math.min(this.spinV, 60);
      this.rig.spin.rotation.z += this.spinV * dt;
    }
  }

  ai(dt, game) {
    const h = this.heli;
    this.retarget -= dt;
    const a = this._a || (this._a = {});
    if (this.retarget <= 0) {
      this.retarget = 0.35;
      let best = null, bestScore = 1e9;
      for (const e of game.units.enemies) {
        if (!e.alive) continue;
        const dx = e.x - h.pos.x, dz = e.z - h.pos.z;
        const d = Math.hypot(dx, dz, e.y - h.pos.y);
        if (d > this.gun.range) continue;
        if (!(e.reveal > 0 || d < 90)) continue;
        _v.set(e.x, e.y + 1, e.z);
        this.anglesTo(_v, a);
        if (!this.inArc(a)) continue;
        if (!game.world.los(h.pos.x, h.pos.y - 1, h.pos.z, e.x, e.y + 1.2, e.z)) continue;
        const score = d * (e.reveal > 0 ? 0.6 : 1) * (e.heavy ? 0.5 : 1) * (e === this.target ? 0.8 : 1);
        if (score < bestScore) { bestScore = score; best = e; }
      }
      if (best !== this.target && best) {
        this.burst = 0;
        this.pause = Math.max(this.pause, 1.2 + rand() * 1.5); // Reaktionszeit
        const dd = Math.hypot(best.x - h.pos.x, best.z - h.pos.z);
        this.err = new THREE.Vector3(rand() - 0.5, (rand() - 0.5) * 0.4, rand() - 0.5).normalize().multiplyScalar(9 + dd * 0.08);
      }
      this.target = best;
    }
    const t = this.target;
    let tyaw = 0, tpitch = -0.3, aligned = false;
    if (t && t.alive) {
      const d0 = Math.hypot(t.x - h.pos.x, t.y - h.pos.y, t.z - h.pos.z);
      const tt = d0 / this.gun.muzzleVel;
      _v.set(t.x - h.vel.x * tt, t.y + 0.9 + 0.5 * G * tt * tt, t.z - h.vel.z * tt);
      _v.y -= h.vel.y * tt;
      if (this.err) { _v.add(this.err); this.err.multiplyScalar(Math.exp(-dt * 0.35)); }
      this.anglesTo(_v, a);
      if (this.inArc(a)) {
        tyaw = a.yaw; tpitch = a.pitch;
        // Während eines Feuerstoßes wird nachgeführt statt abgesetzt
        const tol = this.burst > 0 ? 0.14 : 0.04;
        aligned = Math.abs(wrapAngle(tyaw - this.yaw)) < tol && Math.abs(tpitch - this.pitch) < tol;
      } else this.target = null;
    }
    const rate = 2.4 * dt;
    this.yaw += clamp(wrapAngle(tyaw - this.yaw), -rate, rate);
    this.pitch += clamp(tpitch - this.pitch, -rate, rate);
    if (t && aligned) {
      if (this.burst <= 0) {
        this.pause -= dt;
        // Lange Feuerstöße: MG 2,5–5 s, Minigun 1,5–3 s
        if (this.pause <= 0) {
          const secs = this.gun.minigun ? 1.5 + rand() * 1.5 : 2.5 + rand() * 2.5;
          this.burst = Math.round(this.gun.rpm / 60 * secs);
          this.pause = 1.0 + rand() * 1.5;
        }
      }
      for (let n = 0; this.burst > 0 && this.cool <= 0 && n < (this.gun.minigun ? 10 : 4); n++) if (this.tryFire(game, 0.03)) this.burst--; else break;
    }
  }

  crewName() { return this.side === 'left' ? 'Linker Schütze' : this.side === 'right' ? 'Rechter Schütze' : 'Heckschütze'; }

  // Munitionsanzeige: Gurt + Ersatzmagazine bzw. Magazinwechsel
  ammoText() { return this.reloadUntil ? '⟳' : this.ammo + (this.mags > 0 ? '+' + this.mags * this.gun.ammo : ''); }

  tryFire(game, spread) {
    if (this.cool > 0) return false;
    // Magazinwechsel (z. B. M3M: 2 Kästen à 400 Schuss)
    if (this.reloadUntil) {
      if (performance.now() / 1000 < this.reloadUntil) return false;
      this.reloadUntil = 0; this.ammo = this.gun.ammo; this.mags--;
    }
    if (this.ammo <= 0 && this.mags > 0) {
      this.reloadUntil = performance.now() / 1000 + 6;
      game.radio(`${this.crewName()}: Magazinwechsel!`, 'Crew', false, true);
      return false;
    }
    if (this.ammo <= 0) {
      if (!this.emptyWarned) { this.emptyWarned = true; game.radio(`${this.crewName()}: Munition leer!`, 'Crew', false, true); }
      return false;
    }
    this.emptyWarned = false;
    this.cool += 60 / this.gun.rpm;
    this.ammo--;
    this.shots++;
    this.firing = true;
    const muzzle = this.rig.muzzle.getWorldPosition(new THREE.Vector3());
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.rig.pitch.getWorldQuaternion(_q));
    dir.x += (rand() - 0.5) * spread * 2; dir.y += (rand() - 0.5) * spread * 2; dir.z += (rand() - 0.5) * spread * 2;
    dir.normalize();
    const tracer = this.shots % (this.gun.tracerEvery || 2) === 0;
    game.combat.fire(muzzle, dir, this.heli.vel, tracer, false, this.gun.muzzleVel, this.mode === 'ai', !!this.gun.he, !!this.gun.heavy);
    if (tracer && game.net) game.net.gunFire(this.heli.index, this.side, muzzle, dir);
    game.effects.muzzle(muzzle.x + dir.x * 0.3, muzzle.y + dir.y * 0.3, muzzle.z + dir.z * 0.3, true);
    if (this.gun.minigun) game.audio.loopShot(this, game.camera.position.distanceTo(muzzle));   // durchgehendes „BRRRT“
    else if (this.shots % (this.gun.soundEvery || 1) === 0) game.audio.shot(this.gun.he || this.gun.heavy ? 'dshk' : this.gun.minigun ? 'm16' : 'm60', game.camera.position.distanceTo(muzzle));
    return true;
  }
}
