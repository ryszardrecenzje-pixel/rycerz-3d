// Ruch ciała: krzywe ciosów, kroki ze stopami przyklejonymi do ziemi i ragdoll po śmierci.
import * as THREE from 'three';
import { ARENA, FILARY } from './dane.js';
const { PI, sin, cos, min, max, abs, sqrt, acos, asin, atan2, hypot, random, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), gladko = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };

// Pozy: [zamach, trafienie, dobieg]. ty/tx/tz: skręt i pochylenie tułowia, rP*: prawe ramię, lP: łokieć, dP: nadgarstek, rL*/lL: lewa ręka.
const POZY = {
  prawo:   [{ ty: -1.05, tx: 0.02, tz: 0.06, rPx: -1.75, rPy: -1.0, lP: -1.25, dP: 0.9 }, { ty: 0.1, tx: 0.22, tz: -0.06, rPx: -1.45, rPy: -0.1, lP: -0.22, dP: 1.38 }, { ty: 0.95, tx: 0.18, tz: -0.1, rPx: -1.15, rPy: 0.95, lP: -0.5, dP: 1.5 }],
  lewo:    [{ ty: 0.95, tx: 0.08, tz: -0.08, rPx: -1.55, rPy: 1.0, lP: -1.15, dP: 1.3 }, { ty: 0, tx: 0.22, tz: 0.05, rPx: -1.4, rPy: 0, lP: -0.18, dP: 1.38 }, { ty: -0.95, tx: 0.12, tz: 0.1, rPx: -1.25, rPy: -0.95, lP: -0.32, dP: 1.2 }],
  gora:    [{ ty: -0.4, tx: -0.24, rPx: -2.9, rPy: -0.1, lP: -1.25, dP: -0.3 }, { ty: 0.2, tx: 0.42, rPx: -1.1, rPy: 0.12, lP: -0.12, dP: 1.2 }, { ty: 0.38, tx: 0.6, rPx: -0.42, rPy: 0.32, lP: -0.25, dP: 1.25 }],
  podrzut: [{ ty: -0.65, tx: 0.52, rPx: 0.3, rPy: -0.5, lP: -0.4, dP: 1.5 }, { ty: 0.12, tx: 0.05, rPx: -1.6, rPy: -0.1, lP: -0.14, dP: 1.4 }, { ty: 0.42, tx: -0.32, rPx: -2.75, rPy: 0.12, lP: -0.22, dP: 1.15 }],
  sztych:  [{ ty: -0.85, tx: 0.05, rPx: 0.55, rPy: 0, lP: -1.95, dP: 1.35 }, { ty: 0.55, tx: 0.36, rPx: -1.42, rPy: -0.35, lP: -0.06, dP: 1.42 }, { ty: 0.5, tx: 0.33, rPx: -1.3, rPy: -0.3, lP: -0.3, dP: 1.5 }],
  mlyn:    [{ ty: -0.9, tx: 0.12, rPx: -1.5, rPy: -0.9, lP: -0.7, dP: 1.2 }, { ty: 0.1, tx: 0.18, tz: -0.12, rPx: -1.48, rPy: -0.2, lP: -0.1, dP: 1.42 }, { ty: 0.5, tx: 0.15, tz: -0.1, rPx: -1.4, rPy: 0.4, lP: -0.15, dP: 1.42 }],
  zeskok:  [{ ty: -0.25, tx: -0.4, rPx: -3.0, rPy: 0, lP: -1.3, dP: -0.4 }, { ty: 0.2, tx: 0.72, rPx: -0.95, rPy: 0.1, lP: -0.1, dP: 1.2 }, { ty: 0.25, tx: 0.82, rPx: -0.5, rPy: 0.2, lP: -0.2, dP: 1.2 }],
  oszczep: [{ ty: -1.1, tx: -0.24, tz: 0.12, rPx: -1.7, rPy: 0, rPz: -1.3, lP: -1.3, rLx: -1.5, rLy: 0.35, lL: -0.15 }, { ty: 0.4, tx: 0.28, tz: -0.06, rPx: -2.3, rPy: 0, rPz: -0.4, lP: -0.2, rLx: -0.5, rLy: 0.1, lL: -1.1 }, { ty: 0.85, tx: 0.4, tz: -0.1, rPx: -0.9, rPy: 0, rPz: 0.1, lP: -0.25, rLx: 0.15, rLy: 0, lL: -1 }],
  prosty:  [{ ty: -0.55, tx: 0.05, rPx: -0.6, rPy: 0, lP: -2.15, dP: 0 }, { ty: 0.65, tx: 0.24, rPx: -1.55, rPy: -0.2, lP: -0.05, dP: 0 }, { ty: 0.5, tx: 0.18, rPx: -1.3, rPy: 0, lP: -0.7, dP: 0 }],
  lewy:    [{ ty: 0.6, tx: 0.05, rLx: -0.6, rLy: 0, lL: -2.15 }, { ty: -0.65, tx: 0.24, rLx: -1.55, rLy: 0.2, lL: -0.05 }, { ty: -0.5, tx: 0.18, rLx: -1.3, rLy: 0, lL: -0.7 }],
};
const bezBroni = { prawo: 'prosty', lewo: 'lewy', gora: 'prosty', mlyn: 'lewy', podrzut: 'prosty', sztych: 'prosty', zeskok: 'gora' };
// Gładka krzywa przez pozy: start (skąd ciało akurat jest) → zamach → trafienie → dobieg → spoczynek.
export function poza(p, a, c) {
  if (p.nrRuchu !== a.nr) { p.nrRuchu = a.nr; p.skad = { ...p.teraz }; }
  let n = a.anim ?? 'gora'; if (!p.typ || p.typ === 'piesc') n = p.uciete.has('lokiecP') ? 'lewy' : bezBroni[n] ?? n;
  const P = POZY[n] ?? POZY.gora, z = a.wind ?? 0.72, cz = [0, z, 1, 1.42, 2], t = max(0, min(2, a.t)); let i = 0; while (i < 3 && t > cz[i + 1]) i++;
  const u = (t - cz[i]) / (cz[i + 1] - cz[i]), h = cz[i + 1] - cz[i];
  for (const k in P[0]) {
    const w = [p.skad[k] ?? c[k], P[0][k], P[1][k], P[2][k], c[k]], m = (j) => (j === 0 || j === 4 ? 0 : j === 1 ? 0 : (w[j + 1] - w[j - 1]) / (cz[j + 1] - cz[j - 1]));
    // W zamachu ciało na moment zastyga, w trafieniu ma pełną prędkość.
    const u2 = u * u, u3 = u2 * u; c[k] = (2 * u3 - 3 * u2 + 1) * w[i] + (u3 - 2 * u2 + u) * h * m(i) + (-2 * u3 + 3 * u2) * w[i + 1] + (u3 - u2) * h * m(i + 1);
  }
  return n;
}

// ---------- kroki ----------
// Bieg: krzywa kostki względem biodra. Faza lotu i zgięta noga z tyłu, więc miednica nie musi się obniżać.
// Klucze przenoszenia nogi: [w przód (ułamek długości podparcia), wysokość, palce w dół]
const PRZENOS = [[-0.64, 0.2, 0.75], [-0.72, 0.4, 1.15], [-0.36, 0.52, 1.0], [0.2, 0.4, 0.45], [0.47, 0.19, 0], [0.36, 0.085, -0.08]];
const cykl = (v) => max(0.56, 0.86 - v * 0.045), podparcie = (v) => max(0.18, min(0.42, 0.9 / (v * cykl(v))));
// u: 0..1 od postawienia stopy do następnego postawienia
function kostka(u, pod) {
  if (u < pod) { const t = u / pod, o = gladko((t - 0.5) / 0.5); return [0.36 - t, 0.085 + 0.115 * o, 0.75 * o]; }
  const t = (u - pod) / (1 - pod) * 5, i = min(4, floor(t)), x = t - i, K = (j) => PRZENOS[max(0, min(5, j))], [a, b, c, d] = [K(i - 1), K(i), K(i + 1), K(i + 2)];
  return b.map((q, n) => q + 0.5 * x * (c[n] - a[n] + x * (2 * a[n] - 5 * q + 4 * c[n] - d[n] + x * (3 * (q - c[n]) + d[n] - a[n]))));
}
// Kołysanie bioder w biegu: najniżej w połowie podparcia, najwyżej w locie.
export const podskok = (p) => -0.027 * (p.bieg ?? 0) * cos(2 * p.faza - PI - 2 * PI * podparcie(max(2, hypot(p.sx ?? 0, p.sz ?? 0))));
const cel2 = V(), L1 = 0.43, L2 = 0.435, hw = V(), cw = V();
export function stawiajStopy(p, a, dt) {
  const G = p.grupa, sk = G.scale.x, ky = G.rotation.y + p.cialo.rotation.y, v = hypot(p.vx, p.vz), idzie = v > 0.35, T = max(0.2, 0.44 - v * 0.04), rozkrok = idzie ? 0 : a.rodzaj ? 0.24 : 0.13, S = (p.stopy ??= {});
  p.slady = [];
  const vb = hypot(p.sx ?? 0, p.sz ?? 0), biegnie = vb > (p.bieg > 0.5 ? 1.9 : 2.5) && a.rodzaj !== 'cios' && a.rodzaj !== 'kop' && a.rodzaj !== 'rzut', b = (p.bieg = max(0, min(1, (p.bieg ?? 0) + (biegnie ? dt : -dt) * 7)));
  const pod = podparcie(max(2, vb)), dl = min(0.9, vb * pod * cykl(vb)) / sk, kier = atan2(p.sx ?? 0, p.sz ?? 0) - ky, wprzod = max(0, cos(kier)), faza0 = p.faza; if (b > 0) p.faza += (dt * 2 * PI) / cykl(vb);
  const dom = (n, z) => { const b = (n === 'P' ? -1 : 1) * 0.115 * sk * p.gruby, f = (n === 'P' ? -rozkrok : rozkrok) * sk; return [G.position.x + cos(ky) * b + sin(ky) * f + p.vx * z, G.position.z - sin(ky) * b + cos(ky) * f + p.vz * z]; };
  const blad = {}; for (const n of ['P', 'L']) { const [x, z] = dom(n, 0), q = (S[n] ??= { x, z, y: 0, t: 1, kat: ky }); blad[n] = hypot(q.x - x, q.z - z); if (blad[n] > 1.7) { Object.assign(q, { x, z, t: 1 }); blad[n] = 0; } }
  const prog = idzie ? min(0.55, 0.12 + v * T * 0.42) : 0.13;
  for (const [n, m] of blad.P > blad.L ? [['P', 'L'], ['L', 'P']] : [['L', 'P'], ['P', 'L']]) if (S[n].t >= 1 && S[m].t > (v > 3 ? 0.72 : 0.97) && (blad[n] > prog || abs(atan2(sin(ky - S[n].kat), cos(ky - S[n].kat))) > 0.7)) { Object.assign(S[n], { ox: S[n].x, oz: S[n].z, okat: S[n].kat, t: 0 }); break; }
  p.cialo.updateWorldMatrix(true, false); let brak = 0;
  for (const n of ['P', 'L']) {
    const q = S[n]; let palce = 0;
    if (q.t < 1) {
      q.t = min(1, q.t + dt / (idzie ? T : 0.24)); const [x, z] = dom(n, idzie ? T * (1 - q.t) + T * 0.5 : 0), e = gladko(q.t); q.x = q.ox + (x - q.ox) * e; q.z = q.oz + (z - q.oz) * e; q.y = sin(q.t * PI) * (0.06 + min(0.2, v * 0.04)) * sk; q.kat = ky; palce = sin(q.t * PI * 2) * 0.35 * min(1, v / 3);
      if (b === 0) p.faza = (p.krokow ?? 0) * PI * 2 + (n === 'P' ? -PI / 2 : PI / 2) + PI * q.t; if (q.t >= 1) { q.y = 0; if (n === 'L') p.krokow = (p.krokow ?? 0) + 1; if (b < 0.5) p.slady.push({ x: q.x, z: q.z, kat: ky }); }
    }
    hw.set(q.x, G.position.y + q.y + 0.085 * sk, q.z); const biodro = p['noga' + n].position, d = p.cialo.worldToLocal(hw).sub(biodro);
    if (b > 0) {
      const lad = n === 'P' ? PI / 2 : PI * 1.5, obieg = (f) => { const q = (f - lad) / (2 * PI); return q - floor(q); }, u = obieg(p.faza), [x, y, w] = kostka(u, pod), h = 0.085 + (y - 0.085) * (0.45 + 0.55 * wprzod);
      if (u < obieg(faza0) && b > 0.5) p.slady.push({ x: G.position.x + sin(kier + ky) * 0.36 * dl * sk, z: G.position.z + cos(kier + ky) * 0.36 * dl * sk, kat: ky });
      d.lerp(cel2.set(sin(kier) * x * dl - biodro.x * 0.35, h - p.cialo.position.y - biodro.y, cos(kier) * x * dl), b); palce += (w * wprzod - palce) * b;
    }
    const D = max(0.35, min(0.858, d.length())); brak = max(brak, (d.length() - 0.85) * (1 - b));
    const a1 = acos(min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))), kol = PI - acos(max(-1, min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)))), th = atan2(-d.z, -d.y) - a1;
    p['noga' + n].rotation.set(th, 0, asin(max(-0.6, min(0.6, d.x / d.length())))); p['kolano' + n].rotation.x = kol; p['stopa' + n].rotation.x = -(th + kol) - p.cialo.rotation.x + palce;
  }
  p.obnizenie = max(0, min(0.15, (p.obnizenie ?? 0) + (brak > 0 ? brak * 0.5 : -dt * 0.35)));
}

// ---------- ragdoll ----------
const DOL = V(0, -1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), X = V(), Y = V(), Z = V(), M = new THREE.Matrix4();
const KON = { P: ['ramieP', 'lokiecP', 'nogaP', 'kolanoP'], L: ['ramieL', 'lokiecL', 'nogaL', 'kolanoL'] };
export function rozluznij(p, vx, vy, vz) {
  p.grupa.updateMatrixWorld(true); const sk = p.grupa.scale.x, pt = {}, w = (n, o, x, y, z) => { const q = o.localToWorld(V(x, y, z)); pt[n] = { p: q, s: q.clone(), r: 0.07 * sk }; };
  const stw = (n) => p[n].parent; w('mied', p.cialo, 0, 0, 0); w('klata', p.tulow, 0, 0.42, 0); w('leb', p.tulow, 0, 0.76, 0.02); pt.mied.r = pt.klata.r = 0.14 * sk; pt.leb.r = 0.11 * sk;
  for (const n of ['P', 'L']) { const z = n === 'P' ? -1 : 1; w('bark' + n, p.tulow, z * 0.215 * p.gruby, 0.425, 0); w('biodro' + n, p.cialo, z * 0.092 * p.gruby, -0.04, 0); w('lok' + n, stw('ramie' + n) ? p['ramie' + n] : p.tulow, 0, -0.29, 0); w('dl' + n, stw('lokiec' + n) ? p['lokiec' + n] : p.tulow, 0, -0.3, 0); w('kol' + n, p['noga' + n], 0, -0.43, 0); w('st' + n, stw('kolano' + n) ? p['kolano' + n] : p['noga' + n], 0, stw('kolano' + n) ? -0.43 : -0.86, 0); }
  const wz = [], l = (a, b, min2 = 0) => wz.push([pt[a], pt[b], min2 ? min2 * sk : pt[a].p.distanceTo(pt[b].p), !!min2]), T = ['mied', 'klata', 'barkP', 'barkL', 'biodroP', 'biodroL']; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) l(T[i], T[j]);
  l('leb', 'klata'); l('leb', 'barkP', 0.3); l('leb', 'barkL', 0.3); l('leb', 'mied', 0.62);
  for (const n of ['P', 'L']) { wz.push([pt['bark' + n], pt['lok' + n], 0.29 * sk]); wz.push([pt['lok' + n], pt['dl' + n], 0.3 * sk]); wz.push([pt['biodro' + n], pt['kol' + n], 0.43 * sk]); wz.push([pt['kol' + n], pt['st' + n], 0.43 * sk]); l('st' + n, 'biodro' + n, 0.4); l('dl' + n, 'bark' + n, 0.22); l('lok' + n, 'mied', 0.2); l('kol' + n, 'klata', 0.42); } l('kolP', 'kolL', 0.15); l('stP', 'stL', 0.12);
  const h = 1 / 120; for (const [n, q] of Object.entries(pt)) { const g = 0.45 + 0.75 * max(0, q.p.y - 0.2); q.s.x -= (vx * g + (random() - 0.5) * 0.6) * h; q.s.z -= (vz * g + (random() - 0.5) * 0.6) * h; q.s.y -= vy * h * (n.startsWith('st') ? 0.6 : 1); }
  p.rag = { pt, wz, t: 0, zapas: 0, uderzyl: false }; p.grupa.rotation.set(0, 0, 0);
}
export function krokRagdolla(p, dt) {
  const R = p.rag, h = 1 / 120; R.t += dt; if (R.t < 6) R.zapas += dt; let n = 0;
  while (R.zapas >= h && n++ < 10) {
    R.zapas -= h; const op = R.t > 3 ? 0.97 : 0.9985;
    for (const q of Object.values(R.pt)) { const x = q.p.x - q.s.x, y = q.p.y - q.s.y, z = q.p.z - q.s.z; q.s.copy(q.p); q.p.x += x * op; q.p.y += y * op - 13 * h * h; q.p.z += z * op; }
    for (let it = 0; it < 7; it++) {
      for (const [a, b, d, tylkoMin] of R.wz) { X.subVectors(b.p, a.p); const l = X.length() || 1e-6; if (tylkoMin && l >= d) continue; X.multiplyScalar(((l - d) / l) * 0.5); a.p.add(X); b.p.sub(X); }
      for (const q of Object.values(R.pt)) {
        if (q.p.y < q.r) { q.p.y = q.r; if (it === 0) { if (q.s.y - q.r > 0.02 && !R.uderzyl) R.uderzyl = true; q.s.x += (q.p.x - q.s.x) * 0.35; q.s.z += (q.p.z - q.s.z) * 0.35; q.s.y = q.p.y + (q.p.y - q.s.y) * 0.05; } }
        const l = hypot(q.p.x, q.p.z), m = ARENA - q.r; if (l > m) { q.p.x *= m / l; q.p.z *= m / l; } for (const f of FILARY) { const dx = q.p.x - f.x, dz = q.p.z - f.z, o = hypot(dx, dz), k = f.r + q.r; if (o < k && o > 0.001) { q.p.x = f.x + (dx / o) * k; q.p.z = f.z + (dz / o) * k; } }
      }
    }
  }
  // Ułożenie stawów według punktów
  const { pt } = R, G = p.grupa, sk = G.scale.x, uklad = (q, gora, bokL, bokP) => { Y.copy(gora).normalize(); X.subVectors(bokL, bokP); X.addScaledVector(Y, -X.dot(Y)).normalize(); Z.crossVectors(X, Y); return q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); };
  hw.addVectors(pt.barkP.p, pt.barkL.p).multiplyScalar(0.5).sub(pt.mied.p); uklad(qa, hw, pt.biodroL.p, pt.biodroP.p); uklad(qb, hw, pt.barkL.p, pt.barkP.p);
  G.position.set(pt.mied.p.x, 0, pt.mied.p.z); G.rotation.set(0, 0, 0); p.cialo.position.set(0, pt.mied.p.y / sk, 0); p.cialo.quaternion.copy(qa); p.tulow.quaternion.copy(qa).invert().multiply(qb);
  cw.subVectors(pt.leb.p, pt.klata.p); uklad(qc, cw, pt.barkL.p, pt.barkP.p); p.glowa.quaternion.copy(qb).invert().multiply(qc).slerp(qa.identity(), 0.35); uklad(qa, hw, pt.biodroL.p, pt.biodroP.p);
  const kosc = (o, rodzic, a, b, cel) => { X.copy(DOL).applyQuaternion(rodzic); Y.subVectors(b.p, a.p).normalize(); const q = new THREE.Quaternion().setFromUnitVectors(X, Y).multiply(rodzic); o.quaternion.copy(rodzic).invert().multiply(q); return q; };
  for (const n of ['P', 'L']) { const r = kosc(p[KON[n][0]], qb, pt['bark' + n], pt['lok' + n]); kosc(p[KON[n][1]], r, pt['lok' + n], pt['dl' + n]); const u = kosc(p[KON[n][2]], qa, pt['biodro' + n], pt['kol' + n]); kosc(p[KON[n][3]], u, pt['kol' + n], pt['st' + n]); p['stopa' + n].rotation.x = 0.5; }
}

// ---------- smuga za ostrzem ----------
const ILE = 22, DZ = 5;
export class SmugaOstrza {
  constructor(scena) { const n = ILE * DZ; this.g = new THREE.BufferGeometry(); this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); this.g.setAttribute('w', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); this.g.setIndex(ix); this.l = []; this.kolor = { value: new THREE.Color() };
    this.m = new THREE.Mesh(this.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { kolor: this.kolor }, vertexShader: 'attribute vec2 w; varying vec2 v; void main(){ v = w; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 v; uniform vec3 kolor; void main(){ gl_FragColor = vec4(kolor * v.x * v.x * (pow(v.y, 5.) * 1.3 + v.y * .22), 1.); }' })); this.m.frustumCulled = false; this.m.renderOrder = 5; scena.add(this.m); }
  krok(bron, od, dl, tnie, dt) {
    for (const q of this.l) q.t -= dt / 0.2; while (this.l[0]?.t <= 0) this.l.shift();
    if (tnie && bron) { bron.updateWorldMatrix(true, false); this.l.push({ a: bron.localToWorld(V(0, 0, od)), b: bron.localToWorld(V(0, 0, dl)), t: 1 }); if (this.l.length > ILE) this.l.shift(); }
    const L = this.l, P = this.g.attributes.position, W = this.g.attributes.w; let n = 0; const cr = (a, b, c, d, t, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    for (let i = 0; i < L.length - 1; i++) { const q = [L[max(0, i - 1)], L[i], L[i + 1], L[min(L.length - 1, i + 2)]]; for (let j = 0; j < DZ; j++) { const t = j / DZ, w = q[1].t + (q[2].t - q[1].t) * t; for (const [s, y] of [['a', 0], ['b', 1]]) { P.setXYZ(n, cr(q[0][s], q[1][s], q[2][s], q[3][s], t, 'x'), cr(q[0][s], q[1][s], q[2][s], q[3][s], t, 'y'), cr(q[0][s], q[1][s], q[2][s], q[3][s], t, 'z')); W.setXY(n, max(0, w), y); n++; } } }
    this.g.setDrawRange(0, max(0, n / 2 - 1) * 6); P.needsUpdate = W.needsUpdate = true;
  }
}
export const OSTRZE = { miecz: [0.25, 1.06], topor: [0.62, 0.98], maczuga: [0.5, 0.82], wlocznia: [1.3, 1.85] };
