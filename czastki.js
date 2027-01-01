// Cząstki: kurz, dym, iskry, ogień wybuchu, żar i deszcz. Jedna siatka tablic, symulacja w procesorze.
import * as THREE from 'three';
import { SZUM_GLSL } from './grafika.js';
const { sin, cos, random, min, max, PI } = Math, N = 1400;
export class Czastki {
  constructor(scena) {
    this.d = Array.from({ length: N }, () => ({ t: 0 })); this.i = 0; const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv);
    const A = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = A('gdzie', 4); this.k = A('kol', 4); this.v = A('ped', 4); this.g = g; this.swiatlo = { value: new THREE.Color('#fff') };
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { swiatlo: this.swiatlo },
      vertexShader: `attribute vec4 gdzie, kol, ped; varying vec2 u; varying vec4 k; varying float rodz, z; void main(){ u = uv; k = kol; rodz = ped.w; z = gdzie.x + gdzie.z * 7.;
        vec4 v = viewMatrix * vec4(gdzie.xyz, 1.); vec2 q = position.xy; if (rodz > .5) { vec2 s = (viewMatrix * vec4(ped.xyz, 0.)).xy; float l = length(s); s = l > .01 ? s / l : vec2(0., 1.); q = s * q.y * (1. + l * .55) + vec2(-s.y, s.x) * q.x; } else { float c = cos(ped.x), e = sin(ped.x); q = mat2(c, e, -e, c) * q; }
        v.xy += q * gdzie.w; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `precision highp float; varying vec2 u; varying vec4 k; varying float rodz, z; uniform vec3 swiatlo; ${SZUM_GLSL} void main(){ float r = length(u - .5) * 2.; if (rodz > .5) { float a = smoothstep(1., .1, r) * k.a; gl_FragColor = vec4(k.rgb * a, 0.); return; }
        float n = fbm(u * 2.4 + z); float a = smoothstep(1., .15, r + (n - .5) * .9) * k.a; if (rodz < -.5) gl_FragColor = vec4(k.rgb * a * (.35 + 1.5 * n), a * .35); else gl_FragColor = vec4(k.rgb * swiatlo * (.55 + .8 * n) * a, a); }` })); m.frustumCulled = false; m.renderOrder = 4; scena.add(m);
    // Deszcz porusza się razem z kamerą
    const D = 5000, dg = new THREE.InstancedBufferGeometry(); dg.setIndex(p.index); dg.setAttribute('position', p.attributes.position); dg.setAttribute('los', new THREE.InstancedBufferAttribute(new Float32Array(D * 3).map(() => random()), 3)); dg.instanceCount = D; this.dsz = { czas: { value: 0 }, moc: { value: 0 } };
    this.deszcz = new THREE.Mesh(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.dsz, vertexShader: 'attribute vec3 los; uniform float czas; varying float a; void main(){ vec3 r = vec3(26., 13., 26.), p = los * r; p.y -= czas * (17. + los.x * 5.); p.x += czas * 2.2; p = mod(p - cameraPosition + r * .5, r) - r * .5 + cameraPosition; vec3 b = normalize(cross(vec3(.12,-1.,0.), p - cameraPosition)); p += b * position.x * .008 + vec3(-.12, 1., 0.) * position.y * .62; a = step(0., p.y) * smoothstep(1.2, 4., distance(p, cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }', fragmentShader: 'uniform float moc; varying float a; void main(){ gl_FragColor = vec4(.62,.72,.85, .24 * moc * a); }', side: THREE.DoubleSide })); this.deszcz.frustumCulled = false; this.deszcz.renderOrder = 6; scena.add(this.deszcz);
  }
  // rodz: 'dym' | 'iskra' | 'ogien'
  dodaj(rodz, x, y, z, vx, vy, vz, r, kolor, alfa, zycie, o = {}) { Object.assign(this.d[this.i], { rodz: rodz === 'dym' ? 0 : rodz === 'iskra' ? 1 : -1, x, y, z, vx, vy, vz, r, kolor, alfa, zycie, t: zycie, graw: 0, opor: 1.5, rosnie: 1, dno: y < -0.3 ? y - 0.1 : 0.02, kat: random() * 6, obrot: (random() - 0.5) * 1.5, ...o }); this.i = (this.i + 1) % N; }
  kurz(x, z, ile, v = 1, r = 0.5) { for (let i = 0; i < ile; i++) { const k = random() * 6.28, q = v * (0.4 + random()); this.dodaj('dym', x + sin(k) * 0.2, 0.1 + random() * 0.15, z + cos(k) * 0.2, sin(k) * q, 0.25 + random() * 0.4, cos(k) * q, r * (0.5 + random() * 0.7), [0.62, 0.47, 0.31], 0.3, 0.9 + random() * 0.9, { opor: 2.6, rosnie: 1.5 }); } }
  iskry(x, y, z, ile, v = 5, kolor = [6, 3, 0.9]) { for (let i = 0; i < ile; i++) { const k = random() * 6.28, q = v * (0.2 + random()); this.dodaj('iskra', x, y, z, sin(k) * q, (random() - 0.2) * v, cos(k) * q, 0.022 + random() * 0.025, kolor, 1, 0.25 + random() * 0.5, { graw: 9, opor: 0.8, rosnie: 0 }); } }
  wybuch(x, z) {
    for (let i = 0; i < 46; i++) { const k = random() * 6.28, q = random() * 6; this.dodaj('ogien', x + sin(k) * 0.3, 0.5 + random() * 0.6, z + cos(k) * 0.3, sin(k) * q, 1 + random() * 5, cos(k) * q, 0.7 + random() * 1.1, [9, 3.1, 0.6], 0.95, 0.35 + random() * 0.5, { opor: 4, rosnie: 1.4 }); }
    for (let i = 0; i < 34; i++) { const k = random() * 6.28, q = random() * 3; this.dodaj('dym', x + sin(k) * 0.5, 0.6 + random(), z + cos(k) * 0.5, sin(k) * q, 1.2 + random() * 2.4, cos(k) * q, 1.1 + random() * 1.3, [0.09, 0.08, 0.075], 0.6, 1.8 + random() * 2, { opor: 1.6, rosnie: 1.3 }); }
    this.kurz(x, z, 26, 6, 1.2); this.iskry(x, 0.8, z, 90, 12, [9, 4, 1]);
  }
  // Mgiełka krwi przy trafieniu, słup ognia z paleniska i smuga za strzałą.
  mgla(x, y, z, kat, ile) { for (let i = 0; i < ile; i++) { const q = 0.5 + random() * 1.6, k = kat + (random() - 0.5) * 1.2; this.dodaj('dym', x, y, z, sin(k) * q, 0.3 + random() * 0.6, cos(k) * q, 0.14 + random() * 0.16, [0.3, 0.012, 0.01], 0.5, 0.35 + random() * 0.35, { opor: 4, rosnie: 2.2, graw: 1.5 }); } }
  zar(x, z, r, dt) { for (let i = dt * 90; i > random(); i--) { const k = random() * 6.28, q = r * Math.sqrt(random()) * 0.8; this.dodaj('ogien', x + sin(k) * q, 0.15, z + cos(k) * q, 0, 3 + random() * 2.6, 0, 0.35 + random() * 0.4, [7, 2.2, 0.35], 0.75, 0.35 + random() * 0.35, { opor: 0.8, rosnie: 0.9 }); if (random() < 0.3) this.dodaj('iskra', x + sin(k) * q, 0.4, z + cos(k) * q, sin(k), 3 + random() * 3, cos(k), 0.02, [6, 2.2, 0.5], 1, 0.8 + random() * 0.8, { graw: 1.5, opor: 0.7, rosnie: 0 }); if (random() < 0.12) this.dodaj('dym', x, 2.2, z, 0.2, 1.6, 0.1, 0.8, [0.1, 0.09, 0.08], 0.3, 1.6, { opor: 0.5, rosnie: 1.6 }); } }
  smuga(p) { const v = 0.3; this.dodaj('iskra', p.x, p.y, p.z, p.vx * v, p.vy * v, p.vz * v, 0.03, [0.42, 0.42, 0.46], 1, 0.16, { opor: 9, rosnie: 0 }); }
  krok(dt, czas, deszcz, zrodla, kam, slonce = 0) {
    // Pyłki w słońcu i krople rozbijające się o piasek, zawsze w pobliżu kamery
    if (dt > 0) { const wkolo = (r) => { const k = random() * 6.28, q = r * Math.sqrt(random()); return [kam.x + sin(k) * q, kam.z + cos(k) * q]; };
      for (let i = dt * 26 * slonce; i > random(); i--) { const [x, z] = wkolo(9); this.dodaj('iskra', x, 0.3 + random() * 3, z, (random() - 0.3) * 0.25, (random() - 0.4) * 0.12, (random() - 0.5) * 0.25, 0.008 + random() * 0.008, [0.9, 0.72, 0.46], 0.8, 3 + random() * 3, { opor: 0, rosnie: 0 }); }
      for (let i = dt * 170 * deszcz; i > random(); i--) { const [x, z] = wkolo(11); this.dodaj('dym', x, 0.04, z, 0, 0.5, 0, 0.035, [0.75, 0.85, 0.95], 0.42, 0.16, { opor: 3, rosnie: 2.5 }); } }
    // Żar i dym nad ogniami
    if (dt > 0 && random() < dt * 26) { const [x, y, z, q] = zrodla[(random() * min(14, zrodla.length)) | 0]; this.dodaj('iskra', x + (random() - 0.5) * 0.2, y + 0.4 * q, z + (random() - 0.5) * 0.2, (random() - 0.5) * 0.5, 0.8 + random(), (random() - 0.5) * 0.5, 0.018, [5, 1.8, 0.4], 1, 1.2 + random() * 1.4, { graw: -0.5, opor: 0.3, rosnie: 0 }); if (random() < 0.3) this.dodaj('dym', x, y + q, z, 0.1, 0.8, 0.1, 0.4, [0.12, 0.11, 0.1], 0.16, 3, { opor: 0.2, rosnie: 1.6 }); }
    const a = this.a.array, k = this.k.array, v = this.v.array; let n = 0;
    for (const p of this.d) {
      if (p.t <= 0) continue; p.t -= dt; if (p.t <= 0) continue;
      const o = max(0, 1 - p.opor * dt); p.vx *= o; p.vz *= o; p.vy = p.vy * o - p.graw * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.dno) { p.y = p.dno; p.vy *= -0.35; } p.kat += p.obrot * dt;
      const w = 1 - p.t / p.zycie, al = p.alfa * min(1, w * 9) * (p.rodz > 0 ? p.t / p.zycie : (1 - w) ** 1.3), i = n * 4; a[i] = p.x; a[i + 1] = p.y; a[i + 2] = p.z; a[i + 3] = p.r * (1 + p.rosnie * w); k[i] = p.kolor[0]; k[i + 1] = p.kolor[1]; k[i + 2] = p.kolor[2]; k[i + 3] = al; if (p.rodz > 0) { v[i] = p.vx; v[i + 1] = p.vy; v[i + 2] = p.vz; } else v[i] = p.kat; v[i + 3] = p.rodz; n++;
    }
    this.g.instanceCount = n; for (const q of [this.a, this.k, this.v]) q.needsUpdate = true; this.dsz.czas.value = czas; this.dsz.moc.value = deszcz; this.deszcz.visible = deszcz > 0.02;
  }
}
