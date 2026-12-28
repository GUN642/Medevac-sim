// Nachbearbeitung des Bildes (Stufe 2 = volle Effekte, 1 = sparsam, 0 = aus, direkte Ausgabe):
//  Szene (HDR, mit Tiefe) → volumetrische Wolken, Bodennebel und Kondensation am Rotor (Strahlverfolgung, reduzierte Auflösung)
//  → Spiegelungen auf Wasser im Bildraum → Umgebungsverdeckung → Lichtstrahlen → Überstrahlung mit anamorphem Streifen
//  → Zusammensetzen, Tonwertkurve, Körnung.
import * as THREE from './lib/three.module.min.js';
import { SKYU, SKY_GLSL, CLOUDU, CLOUD_GLSL, cloudTexture } from './atmos.js';
import { WATERU, WAVE_GLSL } from './water.js';
import { noiseTexture } from './gfx.js';

const VS = 'varying vec2 vUv; varying vec3 vRay; uniform mat4 uCamW; uniform vec2 uTan; void main(){ vUv = uv; vRay = (uCamW * vec4(position.xy * uTan, -1.0, 0.0)).xyz; gl_Position = vec4(position.xy, 0.0, 1.0); }';
// Lineare Tiefe entlang der Blickachse (m) aus dem Tiefenpuffer
const DEPTH = `
uniform sampler2D tDepth; uniform vec2 uNF; varying vec2 vUv; varying vec3 vRay;
float linZ(float d){ return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
float zAt(vec2 uv){ return linZ(texture2D(tDepth, uv).r); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }`;

const pass = (uniforms, fragmentShader, extra = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export class PostFX {
  constructor(renderer, level) {
    this.r = renderer;
    this.level = level;
    this.max = level;
    const gl = renderer.getContext();
    this.ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (!this.ok) { this.level = 0; return; }
    CLOUDU.uCl.value = cloudTexture();
    this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    this.cam = new THREE.Camera();
    this.size = new THREE.Vector2();
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    this.black.needsUpdate = true;
    this.build();
  }

  build() {
    const U = this.U = {
      tDepth: { value: null }, tScene: { value: null }, tCloud: { value: null }, tSsr: { value: null }, tAo: { value: null }, tRays: { value: null }, tBloom: { value: null }, tStreak: { value: null },
      uNF: { value: new THREE.Vector2() }, uCamW: { value: new THREE.Matrix4() }, uTan: { value: new THREE.Vector2() }, uCam: { value: new THREE.Vector3() },
      uVP: { value: new THREE.Matrix4() }, uFwd: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2() },
      uSunL: { value: new THREE.Color() }, uAmbL: { value: new THREE.Color() }, uFogD: { value: 0.0005 }, uFar: { value: 14000 }, uMist: { value: 0 }, uMistY: { value: 0 },
      uRot: { value: new THREE.Vector4() }, uRotN: { value: new THREE.Vector3(0, 1, 0) }, uVap: { value: 0 }, uTime: CLOUDU.uTime,
      uSunS: { value: new THREE.Vector3() }, uRayK: { value: 0 }, uLens: { value: 0 }, uAsp: { value: 1 }, uSat: { value: 1 }, uNoiseP: { value: noiseTexture() },
    };
    const S = { ...U, ...SKYU, ...CLOUDU, ...WATERU };
    const hi = this.max >= 2;
    // ---------------------------------------------------- Wolken, Bodennebel, Rotorkondensat
    this.mCloud = pass(S, `precision highp sampler3D; ${DEPTH} ${SKY_GLSL} ${CLOUD_GLSL}
      uniform vec3 uCam; uniform vec3 uSunL; uniform vec3 uAmbL; uniform float uFogD; uniform float uFar; uniform float uMist; uniform float uMistY; uniform vec4 uRot; uniform vec3 uRotN; uniform float uVap; uniform float uTime;
      float dens(vec3 p, float h, float lod){
        float d = cloudShape(p, h);
        if (d <= 0.0) return 0.0;
        if (lod > 0.5) { vec3 q = vec3(p.x + uClOff.x * 1.35, p.y - uTime * 1.5, p.z + uClOff.y * 1.35); float e = texture(uCl, q / 610.0).g * 0.7 + texture(uCl, q / 217.0).g * 0.3; d -= (1.0 - e) * 0.24 * (1.0 - smoothstep(0.0, 0.6, d)); }
        return max(d, 0.0);
      }
      void main(){
        float len = length(vRay); vec3 rd = vRay / len;
        float sceneD = zAt(vUv) * len; if (sceneD > uNF.y * 0.97) sceneD = 1e6;
        float jit = ign(gl_FragCoord.xy);
        vec3 col = vec3(0.0); float T = 1.0;
        // Kondensation an den Blattspitzen (Ring um die Rotorebene), nur nah
        if (uVap > 0.01) {
          vec3 oc = uCam - uRot.xyz; float R = uRot.w * 1.25;
          float b = dot(oc, rd), c = dot(oc, oc) - R * R, h = b * b - c;
          if (h > 0.0) {
            h = sqrt(h); float t0 = max(-b - h, 0.0), t1 = min(-b + h, sceneD);
            if (t1 > t0) {
              float st = (t1 - t0) / 18.0;
              for (int i = 0; i < 18; i++) {
                vec3 p = oc + rd * (t0 + (float(i) + jit) * st);
                float y = dot(p, uRotN), r = length(p - uRotN * y);
                float ring = exp(-pow((r - uRot.w * 0.97) / 0.55, 2.0) - pow((y + 0.25) / 0.42, 2.0)) + 0.35 * exp(-pow((r - uRot.w * 0.8) / 1.6, 2.0) - pow((y + 1.1) / 0.8, 2.0));
                float n = texture(uCl, vec3(p.x, p.y * 1.5 - uTime * 6.0, p.z) / 7.0).g;
                float a = 1.0 - exp(-ring * smoothstep(0.25, 0.75, n) * uVap * st * 0.3);
                col += T * a * (uAmbL + uSunL * 0.3) * 0.9; T *= 1.0 - a;
              }
            }
          }
        }
        float cs = dot(rd, sunDir);
        // Bodennebel: flache, ziehende Schwaden bis ~3 km
        if (uMist > 0.005) {
          float topY = uMistY + 70.0, a0 = 0.0, a1 = min(sceneD, 3200.0);
          if (uCam.y > topY) { if (rd.y < -0.001) a0 = (topY - uCam.y) / rd.y; else a0 = 1e6; }
          else if (rd.y > 0.001) a1 = min(a1, (topY - uCam.y) / rd.y);
          if (a1 > a0) {
            vec3 mc = hazeTint(fogCol, rd) * (1.0 + 0.5 * pow(max(cs, 0.0), 8.0) * sunVis);
            const int NM = ${hi ? 12 : 7};
            for (int i = 0; i < NM; i++) {
              float f0 = float(i) / float(NM), f1 = float(i + 1) / float(NM), f = mix(f0, f1, jit);
              float t = a0 + (a1 - a0) * f * f, st = (a1 - a0) * (f1 * f1 - f0 * f0);
              vec3 p = uCam + rd * t;
              float n = texture(uCl, vec3(p.x + uTime * 1.6, p.y * 2.6, p.z + uTime * 0.9) / 640.0).r;
              float d = exp(-max(p.y - uMistY, 0.0) / 17.0) * smoothstep(0.34, 0.85, n);
              float a = 1.0 - exp(-d * uMist * st * 0.0042 * smoothstep(20.0, 160.0, t));
              col += T * a * mc; T *= 1.0 - a;
            }
          }
        }
        // Wolkenschicht
        float y0 = uClBase, y1 = uClBase + uClH, t0, t1;
        if (abs(rd.y) < 1e-4) { t0 = uCam.y > y0 && uCam.y < y1 ? 0.0 : 1e6; t1 = 4000.0; }
        else { float a = (y0 - uCam.y) / rd.y, b = (y1 - uCam.y) / rd.y; t0 = max(min(a, b), 0.0); t1 = max(a, b); }
        t1 = min(min(t1, t0 + 5200.0), sceneD);
        if (t0 < uFar && t1 > t0 && T > 0.02) {
          const int NC = ${hi ? 34 : 18};
          float st = (t1 - t0) / float(NC), t = t0 + st * jit, g = 0.0;
          float TT = 1.0; vec3 cc = vec3(0.0); float dsum = 0.0, wsum = 0.0;
          float ph = mix(0.85, 1.9, pow(max(cs * 0.5 + 0.5, 0.0), 6.0)) + 1.6 * pow(max(cs, 0.0), 24.0);
          float sy = max(sunDir.y, 0.16);
          for (int i = 0; i < NC; i++) {
            vec3 p = uCam + rd * t; float h = (p.y - y0) / uClH;
            float d = dens(p, h, 1.0);
            if (d > 0.002) {
              // Selbstschatten: ${hi ? 4 : 2} Schritte zur Sonne
              float od = 0.0, ls = ${hi ? '46.0' : '95.0'};
              for (int j = 0; j < ${hi ? 4 : 2}; j++) { vec3 q = p + sunDir * ls * (float(j) + 0.6); od += dens(q, (q.y - y0) / uClH, 0.0) * ls; ls *= 1.35; }
              float beer = exp(-od * 0.034) * 0.78 + exp(-od * 0.007) * 0.22;
              float pw = 1.0 - 0.55 * exp(-d * 9.0);
              vec3 L = uSunL * beer * pw * ph + uAmbL * mix(0.55, 1.15, clamp(h, 0.0, 1.0));
              float a = 1.0 - exp(-d * st * 0.05);
              cc += TT * a * L; TT *= 1.0 - a; dsum += t * a; wsum += a;
              if (TT < 0.02) break;
            }
            t += st;
          }
          // Luftperspektive: ferne Wolken verschwimmen im Dunst
          float dm = wsum > 0.0 ? dsum / wsum : t0;
          float fd = exp(-pow(dm * uFogD, 2.0)) * smoothstep(uFar, uFar * 0.55, dm);
          float al = (1.0 - TT) * fd;
          cc = wsum > 0.0 ? mix(skyCol(rd) * (1.0 - TT), cc, fd) * fd : vec3(0.0);
          col += T * cc; T *= 1.0 - al;
        }
        gl_FragColor = vec4(min(col, vec3(30.0)), T);
      }`);
    // ---------------------------------------------------- Spiegelung im Bildraum (nur Wasser: Alpha der Szene = 0)
    this.mSsr = pass(S, `${DEPTH} ${SKY_GLSL} ${WAVE_GLSL}
      uniform sampler2D tScene; uniform sampler2D tCloud; uniform vec3 uCam; uniform mat4 uVP; uniform vec3 uFwd;
      void main(){
        float w = 1.0 - texture2D(tScene, vUv).a;
        gl_FragColor = vec4(0.0);
        if (w < 0.05) return;
        float z = zAt(vUv); vec3 P = uCam + vRay * z; float dist = length(vRay) * z;
        vec3 V = normalize(-vRay);
        vec4 wv = waveAt(P.xz); vec3 N = normalize(vec3(-wv.x, 1.0, -wv.y));
        float F = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.02), 5.0) / (1.0 + uAmp * smoothstep(80.0, 1800.0, dist) * 9.0);
        // Spiegelbild ruhiger als das Glitzern (Mittel über den Bildpunkt)
        vec3 Ns = normalize(vec3(-wv.x * 0.45, 1.0, -wv.y * 0.45));
        vec3 R = reflect(-V, Ns); R.y = max(abs(R.y), 0.012); R = normalize(R);
        float jit = ign(gl_FragCoord.xy);
        float t = 0.6 + dist * 0.004, st = 0.9 + dist * 0.012, tp = 0.0; vec2 hit = vec2(-1.0); float ok = 0.0;
        t += st * jit;
        for (int i = 0; i < ${hi ? 36 : 20}; i++) {
          vec3 q = P + R * t; vec4 c = uVP * vec4(q, 1.0);
          if (c.w < 0.1) break;
          vec2 uv = c.xy / c.w * 0.5 + 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
          float sz = zAt(uv);
          if (c.w > sz && sz < uNF.y * 0.9) {
            if (c.w - sz < st * 3.0 + t * 0.1 + 3.0) {
              float a = tp, b = t;
              for (int k = 0; k < 5; k++) { float m = (a + b) * 0.5; vec4 e = uVP * vec4(P + R * m, 1.0); vec2 u2 = e.xy / e.w * 0.5 + 0.5; if (e.w > zAt(u2)) { b = m; hit = u2; } else a = m; }
              if (hit.x < 0.0) hit = uv;
              ok = 1.0; break;
            }
          }
          tp = t; t += st; st *= ${hi ? '1.17' : '1.36'};
        }
        vec3 sk = skyCol(R), refl = sk; float conf = 0.0;
        if (ok > 0.5) {
          vec4 s = texture2D(tScene, hit);
          vec2 e = smoothstep(vec2(0.0), vec2(0.09), hit) * smoothstep(vec2(0.0), vec2(0.09), 1.0 - hit);
          conf = e.x * e.y * s.a; refl = min(s.rgb, vec3(6.0));
        } else {
          // Wolken spiegeln sich mit (unendlich ferner Punkt)
          vec4 c = uVP * vec4(R, 0.0);
          if (c.w > 0.0) { vec2 uv = c.xy / c.w * 0.5 + 0.5; vec2 e = smoothstep(vec2(0.0), vec2(0.12), uv) * smoothstep(vec2(0.0), vec2(0.12), 1.0 - uv);
            if (e.x * e.y > 0.0 && zAt(uv) > uNF.y * 0.9) { vec4 cl = texture2D(tCloud, uv); refl = sk * cl.a + cl.rgb; conf = e.x * e.y; } }
        }
        gl_FragColor = vec4((refl - sk) * F * conf, 1.0);
      }`);
    // ---------------------------------------------------- Umgebungsverdeckung (nur Stufe 2)
    this.mAo = pass(S, `${DEPTH} uniform vec2 uRes; uniform sampler2D tScene;
      void main(){
        float z = zAt(vUv); gl_FragColor = vec4(1.0);
        if (z > 260.0 || z < 0.7) return;
        vec3 P = vRay * z;
        vec2 px = 1.0 / uRes;
        vec2 ux = vUv + vec2(px.x, 0.0), uy = vUv + vec2(0.0, px.y);
        float zx = zAt(ux), zy = zAt(uy), zx2 = zAt(vUv - vec2(px.x, 0.0)), zy2 = zAt(vUv - vec2(0.0, px.y));
        vec3 rx = dFdx(vRay), ry = dFdy(vRay);
        vec3 dx = abs(zx - z) < abs(z - zx2) ? (vRay + rx) * zx - P : P - (vRay - rx) * zx2;
        vec3 dy = abs(zy - z) < abs(z - zy2) ? (vRay + ry) * zy - P : P - (vRay - ry) * zy2;
        vec3 N = normalize(cross(dx, dy)); if (dot(N, vRay) > 0.0) N = -N;
        float rad = clamp(0.35 + z * 0.02, 0.4, 3.2), an = ign(gl_FragCoord.xy) * 6.2832, occ = 0.0;
        float pr = min(rad / z / length(ry) * px.y, 0.09);
        for (int i = 0; i < 9; i++) {
          float f = (float(i) + 0.6) / 9.0; an += 2.39996; vec2 o = vec2(cos(an), sin(an)) * pr * sqrt(f) * vec2(uRes.y / uRes.x, 1.0);
          vec2 uv = vUv + o; float s = zAt(uv);
          vec3 q = (vRay + rx * o.x * uRes.x + ry * o.y * uRes.y) * s - P;
          float l = length(q); occ += max(dot(N, q) / (l + 1e-4) - 0.12, 0.0) * smoothstep(rad * 1.8, rad * 0.4, l);
        }
        float w = texture2D(tScene, vUv).a;
        gl_FragColor = vec4(mix(1.0, clamp(1.0 - occ / 9.0 * 1.9, 0.25, 1.0), smoothstep(260.0, 140.0, z) * w));
      }`);
    // ---------------------------------------------------- Lichtstrahlen (radial von der Sonne aus)
    this.mRays = pass(S, `${DEPTH} uniform sampler2D tCloud; uniform vec3 uSunS; uniform float uAsp;
      void main(){
        vec2 d = (uSunS.xy - vUv) / ${hi ? '28.0' : '16.0'}, uv = vUv + d * ign(gl_FragCoord.xy); float s = 0.0, w = 1.0, ws = 0.0;
        for (int i = 0; i < ${hi ? 28 : 16}; i++) {
          vec2 c = clamp(uv, vec2(0.002), vec2(0.998));
          vec2 q = (uv - uSunS.xy) * vec2(uAsp, 1.0);
          float g = exp(-dot(q, q) * 9.0);
          float open = step(uNF.y * 0.9, zAt(c)) * texture2D(tCloud, c).a;
          s += open * g * w; ws += w; w *= 0.965; uv += d;
        }
        gl_FragColor = vec4(s / ws);
      }`);
    // ---------------------------------------------------- Überstrahlung
    this.mBright = pass({ ...U, tIn: { value: null }, uPx: { value: new THREE.Vector2() } }, `uniform sampler2D tIn; uniform sampler2D tCloud; uniform vec2 uPx; varying vec2 vUv;
      vec3 g(vec2 o){ vec3 c = min(texture2D(tIn, vUv + o * uPx).rgb, vec3(24.0)); float l = max(c.r, max(c.g, c.b)); return c * max(l - 1.15, 0.0) / max(l, 1e-3) / (1.0 + l * 0.12); }
      void main(){ gl_FragColor = vec4((g(vec2(-0.5)) + g(vec2(0.5, -0.5)) + g(vec2(-0.5, 0.5)) + g(vec2(0.5))) * 0.25 * texture2D(tCloud, vUv).a, 1.0); }`);
    this.mDown = pass({ tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uCamW: U.uCamW, uTan: U.uTan }, `uniform sampler2D tIn; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tIn, vUv).rgb * 0.25; for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); c += texture2D(tIn, vUv + o * uPx).rgb * 0.1875; } gl_FragColor = vec4(c, 1.0); }`);
    this.mUp = pass({ tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uCamW: U.uCamW, uTan: U.uTan }, `uniform sampler2D tIn; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = texture2D(tIn, vUv).rgb * 0.25; vec2 o = uPx;
        c += (texture2D(tIn, vUv + vec2(o.x, 0.0)).rgb + texture2D(tIn, vUv - vec2(o.x, 0.0)).rgb + texture2D(tIn, vUv + vec2(0.0, o.y)).rgb + texture2D(tIn, vUv - vec2(0.0, o.y)).rgb) * 0.125;
        c += (texture2D(tIn, vUv + o).rgb + texture2D(tIn, vUv - o).rgb + texture2D(tIn, vUv + vec2(o.x, -o.y)).rgb + texture2D(tIn, vUv + vec2(-o.x, o.y)).rgb) * 0.0625;
        gl_FragColor = vec4(c, 1.0); }`, { blending: THREE.AdditiveBlending, transparent: true });
    // Anamorpher Streifen: nur waagerecht weichgezeichnet
    this.mStreak = pass({ tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uCamW: U.uCamW, uTan: U.uTan }, `uniform sampler2D tIn; uniform vec2 uPx; varying vec2 vUv;
      void main(){ vec3 c = vec3(0.0); float ws = 0.0; for (int i = -9; i <= 9; i++) { float f = float(i), w = exp(-abs(f) * 0.24); c += texture2D(tIn, vUv + vec2(f * uPx.x, 0.0)).rgb * w; ws += w; } gl_FragColor = vec4(c / ws, 1.0); }`);
    // ---------------------------------------------------- Endbild
    this.mFinal = pass(S, `${DEPTH} uniform sampler2D tScene; uniform sampler2D tCloud; uniform sampler2D tSsr; uniform sampler2D tAo; uniform sampler2D tRays; uniform sampler2D tBloom; uniform sampler2D tStreak;
      uniform vec2 uRes; uniform vec3 uSunS; uniform vec3 sunCol; uniform float uRayK; uniform float uLens; uniform float uAsp; uniform float uTime; uniform vec3 uCam; uniform float uClBase;
      float disk(vec2 p, vec2 c, float r, float s){ return smoothstep(r, r * s, length((p - c) * vec2(uAsp, 1.0))); }
      void main(){
        vec4 sc = texture2D(tScene, vUv);
        vec3 c = max(sc.rgb, vec3(0.0));
        vec2 px = 1.0 / uRes;
        #ifdef AO
          // kantenbewusste Mittelung
          float z = zAt(vUv), ao = 0.0, w = 0.0;
          for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i - (i / 3) * 3) - 1.0, float(i / 3) - 1.0) * px * 2.2; float zz = zAt(vUv + o); float k = 1.0 / (0.02 + abs(zz - z) / z * 12.0); ao += texture2D(tAo, vUv + o).r * k; w += k; }
          c *= mix(1.0, ao / w, 0.85);
        #endif
        c += texture2D(tSsr, vUv).rgb * (1.0 - sc.a);
        c = max(c, vec3(0.0));
        // Wolken/Nebel: 4 versetzte Abtastungen glätten das Raster der reduzierten Auflösung
        vec4 cl = vec4(0.0); vec2 q = px * ${hi ? '1.5' : '2.0'};
        cl += texture2D(tCloud, vUv + vec2(-q.x, -q.y * 0.4)); cl += texture2D(tCloud, vUv + vec2(q.x * 0.4, -q.y)); cl += texture2D(tCloud, vUv + vec2(q.x, q.y * 0.4)); cl += texture2D(tCloud, vUv + vec2(-q.x * 0.4, q.y));
        cl *= 0.25;
        c = c * cl.a + cl.rgb;
        c += sunCol * texture2D(tRays, vUv).r * uRayK;
        vec3 bl = texture2D(tBloom, vUv).rgb;
        c += bl * 0.075;
        #ifdef LENS
          vec3 st = texture2D(tStreak, vUv).rgb;
          c += st * vec3(0.35, 0.62, 1.0) * 0.16;
          if (uLens > 0.002) {
            // Reflexe in der Linse auf der Achse Sonne – Bildmitte
            // Sonne verdeckt? An ihrer Stelle enthält das Strahlenbild genau die freie Sicht
            float sv = texture2D(tRays, clamp(uSunS.xy, vec2(0.01), vec2(0.99))).r;
            vec2 ax = vec2(0.5) - uSunS.xy;
            vec3 gh = vec3(0.0);
            gh += vec3(0.25, 0.5, 0.9) * disk(vUv, uSunS.xy + ax * 0.55, 0.035, 0.6) * 0.5;
            gh += vec3(0.8, 0.55, 0.25) * disk(vUv, uSunS.xy + ax * 1.35, 0.06, 0.8) * 0.22;
            gh += vec3(0.3, 0.85, 0.6) * disk(vUv, uSunS.xy + ax * 1.7, 0.028, 0.5) * 0.4;
            gh += vec3(0.45, 0.5, 0.95) * disk(vUv, uSunS.xy + ax * 2.15, 0.11, 0.92) * 0.14;
            vec2 e = (vUv - uSunS.xy) * vec2(uAsp, 1.0);
            gh += vec3(0.4, 0.65, 1.0) * exp(-abs(e.y) * 190.0) * exp(-abs(e.x) * 2.6) * 0.75;
            c += gh * uLens * sv * 0.32;
          }
        #endif
        vec2 v = vUv - 0.5; c *= 1.0 - dot(v, v) * 0.42;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (ign(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) * 0.014;
      }`, { toneMapped: true, defines: {} });
  }

  alloc(w, h, lvl) {
    this.dispose();
    const HF = THREE.HalfFloatType, mk = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    dt.minFilter = dt.magFilter = THREE.NearestFilter;
    this.t = {
      scene: mk(w, h, { depthBuffer: true, depthTexture: dt, samples: lvl >= 2 ? 4 : 2 }),
      cloud: mk(w / (lvl >= 2 ? 2 : 3), h / (lvl >= 2 ? 2 : 3)),
      ssr: mk(w / 2, h / 2), rays: mk(w / 4, h / 4),
      down: [2, 4, 8, 16, 32].map((d) => mk(w / d, h / d)),
      sA: mk(w / 8, h / 8), sB: mk(w / 8, h / 8),
    };
    if (lvl >= 2) this.t.ao = mk(w / 2, h / 2, { type: THREE.UnsignedByteType });
    this.key = w + 'x' + h + '/' + lvl;
    this.mFinal.defines = lvl >= 2 ? { AO: 1, LENS: 1 } : { LENS: 1 };
    this.mFinal.needsUpdate = true;
  }
  dispose() {
    if (!this.t) return;
    for (const k in this.t) for (const r of [].concat(this.t[k])) { if (r.depthTexture) r.depthTexture.dispose(); r.dispose(); }
    this.t = null;
  }

  setLevel(l) { this.level = this.ok ? Math.min(l, this.max) : 0; if (!this.level) { this.dispose(); this.key = ''; } }

  draw(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }

  // env: Werte aus dem Spiel (Licht, Wetter, Rotor …), siehe main.js fxEnv()
  render(scene, cam, env) {
    const r = this.r, U = this.U, lvl = this.level;
    r.getDrawingBufferSize(this.size);
    // sparsame Stufe: Auflösung der Szene höchstens Faktor 1,25 der CSS-Größe
    const k = lvl >= 2 ? 1 : Math.min(1, 1.25 / r.getPixelRatio());
    const w = Math.round(this.size.x * k), h = Math.round(this.size.y * k);
    if (this.key !== w + 'x' + h + '/' + lvl) this.alloc(w, h, lvl);
    const t = this.t, auto = r.autoClear, sh = r.shadowMap.autoUpdate;
    cam.updateMatrixWorld();
    r.setRenderTarget(t.scene);
    const wm = env.water;
    if (wm) wm.blending = THREE.CustomBlending;
    r.render(scene, cam);
    if (wm) wm.blending = THREE.NormalBlending;
    r.autoClear = false; r.shadowMap.autoUpdate = false;

    U.tScene.value = t.scene.texture; U.tDepth.value = t.scene.depthTexture;
    U.uNF.value.set(cam.near, cam.far);
    U.uCamW.value.copy(cam.matrixWorld);
    const ty = 1 / cam.projectionMatrix.elements[5], tx = 1 / cam.projectionMatrix.elements[0];
    U.uTan.value.set(tx, ty);
    U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    U.uRes.value.set(w, h); U.uAsp.value = w / h;
    U.uSunL.value.copy(env.sun).multiplyScalar(env.sunI * 0.33);
    U.uAmbL.value.copy(env.hemi).multiplyScalar(env.hemiI * 0.36);
    U.uFogD.value = env.cloudHaze; U.uFar.value = env.cloudFar;
    U.uMist.value = env.mist; U.uMistY.value = env.mistY;
    U.uVap.value = env.vapor; if (env.vapor > 0) { U.uRot.value.copy(env.rotor); U.uRotN.value.copy(env.rotorN); }

    // Sonne im Bild
    const s = this._s || (this._s = new THREE.Vector4()), sd = SKYU.sunDir.value;
    s.set(sd.x, sd.y, sd.z, 0).applyMatrix4(U.uVP.value);
    let front = 0;
    if (s.w > 0.05) {
      U.uSunS.value.set(s.x / s.w * 0.5 + 0.5, s.y / s.w * 0.5 + 0.5, 0);
      const ox = Math.max(0, Math.abs(U.uSunS.value.x - 0.5) - 0.5), oy = Math.max(0, Math.abs(U.uSunS.value.y - 0.5) - 0.5);
      front = Math.max(0, 1 - Math.hypot(ox, oy) * 2.2);
    }
    const lum = env.sunVis * Math.min(1, env.sunI / 1.5) * Math.min(1, Math.max(0, sd.y * 12 + 0.6));
    U.uRayK.value = front * lum * (0.34 + env.haze * 0.35);

    this.draw(this.mCloud, t.cloud); U.tCloud.value = t.cloud.texture;
    if (env.water) this.draw(this.mSsr, t.ssr);
    U.tSsr.value = env.water ? t.ssr.texture : this.black;
    if (t.ao) { U.uRes.value.set(t.ao.width, t.ao.height); this.draw(this.mAo, t.ao); U.tAo.value = t.ao.texture; U.uRes.value.set(w, h); }
    const rays = U.uRayK.value > 0.004;
    if (rays) this.draw(this.mRays, t.rays);
    U.tRays.value = rays ? t.rays.texture : this.black;

    const D = t.down, step = (m, src, dst, f = 1) => { m.uniforms.tIn.value = src.texture; m.uniforms.uPx.value.set(f / src.width, f / src.height); this.draw(m, dst); };
    step(this.mBright, t.scene, D[0]);
    for (let i = 1; i < D.length; i++) step(this.mDown, D[i - 1], D[i]);
    step(this.mStreak, D[2], t.sA, 2.2); step(this.mStreak, t.sA, t.sB, 5.5); U.tStreak.value = t.sB.texture;
    for (let i = D.length - 1; i > 0; i--) step(this.mUp, D[i], D[i - 1]);
    U.tBloom.value = D[0].texture;

    U.uLens.value = front * lum;
    this.draw(this.mFinal, null);
    r.autoClear = auto; r.shadowMap.autoUpdate = sh;
  }
}

// Leistungswächter: senkt die Effektstufe, wenn die Bildrate dauerhaft einbricht
export class FxGovernor {
  constructor(fx) { this.fx = fx; this.t = 0; this.n = 0; this.bad = 0; this.wait = 6; this.done = false; }
  frame(dt) {
    const fx = this.fx;
    if (!fx || this.done) return false;
    if (dt > 0.5) { this.t = this.n = 0; return false; }   // Pause, Tab im Hintergrund
    if (this.wait > 0) { this.wait -= dt; return false; }   // Laden, Shader übersetzen
    this.t += dt; this.n++;
    if (this.t < 2) return false;
    const fps = this.n / this.t; this.t = this.n = 0;
    this.bad = fps < 27 ? this.bad + 1 : Math.max(0, this.bad - 1);
    if (this.bad < 3) return false;
    this.bad = 0; this.wait = 4;
    if (fx.level > 0) { fx.setLevel(fx.level - 1); return true; }
    // Effekte schon aus: als letzte Stufe die Auflösung senken
    this.done = true;
    if (fx.r.getPixelRatio() > 1.25) { fx.r.setPixelRatio(1.25); this.resized = true; }
    return false;
  }
}
