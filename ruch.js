// Ruch ciała: krzywe ciosów, kroki ze stopami przyklejonymi do ziemi i ragdoll po śmierci.
import * as THREE from 'three';
import { odsun, zapadniaW } from './swiat.js';
import { PULAPKA } from './dane.js';
const { PI, sin, cos, min, max, abs, sqrt, acos, asin, atan2, hypot, random, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), gladko = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };

// Wymiary szkieletu w metrach dla wzrostu 1,85. Te same liczby stoją w narzedzia/piecz.mjs, który przygotował modele/ludzie.bin.
export const WYM = { biodra: 0.95, bark: [0.2, 0.546], ramie: 0.286, chwyt: [0.03, 0.374, 0.038], noga: [0.108, -0.005], udo: 0.4, golen: 0.475, kostka: 0.087, szyja: 0.68, helm: [-0.035, 0.03, 1.06], katBark: 0.736, katLok: 0.77, katNoga: 0.122, katUdo: -0.04, katKol: 0.075 };

// Podłoże pod punktem: nad otwartą zapadnią i dla tego, co już wpadło, jest nim dno dołu.
export const teren = { otwarta: () => false };
export function podloga(q) { const p = zapadniaW(q.x, q.z); return p && (q.y < -0.35 || teren.otwarta(p)) ? -PULAPKA.zapadnia.gleb : 0; }
const wScianach = (q, r) => { if (q.y > -0.1) return false; const p = zapadniaW(q.x, q.z, 0.5); if (!p) return false; const m = p.r - r; q.x = p.x + max(-m, min(m, q.x - p.x)); q.z = p.z + max(-m, min(m, q.z - p.z)); return true; };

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
const kierZ = (a) => atan2(sin(a), cos(a));
// u: 0..1 od postawienia stopy do następnego postawienia
function kostka(u, pod) {
  if (u < pod) { const t = u / pod, o = gladko((t - 0.5) / 0.5); return [0.36 - t, 0.085 + 0.115 * o, 0.75 * o]; }
  const t = (u - pod) / (1 - pod) * 5, i = min(4, floor(t)), x = t - i, K = (j) => PRZENOS[max(0, min(5, j))], [a, b, c, d] = [K(i - 1), K(i), K(i + 1), K(i + 2)];
  return b.map((q, n) => q + 0.5 * x * (c[n] - a[n] + x * (2 * a[n] - 5 * q + 4 * c[n] - d[n] + x * (3 * (q - c[n]) + d[n] - a[n]))));
}
// Kołysanie bioder w biegu: najniżej w połowie podparcia, najwyżej w locie.
export const podskok = (p) => -0.027 * (p.bieg ?? 0) * cos(2 * p.faza - PI - 2 * PI * podparcie(max(2, hypot(p.sx ?? 0, p.sz ?? 0))));
const cel2 = V(), L1 = WYM.udo, L2 = WYM.golen, hw = V(), cw = V();
export function stawiajStopy(p, a, dt) {
  const G = p.grupa, sk = G.scale.x, ky = G.rotation.y + p.cialo.rotation.y, v = hypot(p.sx ?? 0, p.sz ?? 0), idzie = v > 0.35, T = max(0.2, 0.44 - v * 0.04), rozkrok = idzie ? 0 : a.rodzaj ? 0.24 : 0.13, S = (p.stopy ??= {});
  p.slady = [];
  const vb = hypot(p.sx ?? 0, p.sz ?? 0), biegnie = vb > (p.bieg > 0.5 ? 1.9 : 2.5) && a.rodzaj !== 'cios' && a.rodzaj !== 'kop' && a.rodzaj !== 'rzut', b = (p.bieg = max(0, min(1, (p.bieg ?? 0) + (biegnie ? dt : -dt) * 7)));
  const pod = podparcie(max(2, vb)), dl = min(0.9, vb * pod * cykl(vb)) / sk, kier = atan2(p.sx ?? 0, p.sz ?? 0) - ky, wprzod = max(0, cos(kier)), skr = b * max(-0.65, min(0.65, abs(kierZ(kier)) < PI / 2 ? kierZ(kier) : kierZ(kier + PI))), faza0 = p.faza; if (b > 0) p.faza += (dt * 2 * PI) / cykl(vb);
  const dom = (n, z) => { const b = (n === 'P' ? -1 : 1) * 0.115 * sk * p.gruby, f = (n === 'P' ? -rozkrok : rozkrok) * sk; return [G.position.x + cos(ky) * b + sin(ky) * f + (p.sx ?? 0) * z, G.position.z - sin(ky) * b + cos(ky) * f + (p.sz ?? 0) * z]; };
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
    hw.set(q.x, G.position.y + q.y + WYM.kostka * sk, q.z); const biodro = p['noga' + n].position, d = p.cialo.worldToLocal(hw).sub(biodro);
    if (b > 0) {
      const lad = n === 'P' ? PI / 2 : PI * 1.5, obieg = (f) => { const q = (f - lad) / (2 * PI); return q - floor(q); }, u = obieg(p.faza), [x, y, w] = kostka(u, pod), h = WYM.kostka + (y - 0.085) * (0.45 + 0.55 * wprzod);
      if (u < obieg(faza0) && b > 0.5) p.slady.push({ x: G.position.x + sin(kier + ky) * 0.36 * dl * sk, z: G.position.z + cos(kier + ky) * 0.36 * dl * sk, kat: ky });
      d.lerp(cel2.set(sin(kier) * x * dl - biodro.x * 0.35, h - p.cialo.position.y - biodro.y, cos(kier) * x * dl), b); palce += (w * wprzod - palce) * b;
    }
    // Przy biegu w bok całe nogi skręcają w stronę ruchu, inaczej krzyżowałyby się i wyginały na boki.
    const cs = cos(skr), ss = sin(skr), dx = d.x * cs - d.z * ss; d.z = d.x * ss + d.z * cs; d.x = dx;
    const D = max(0.35, min(0.868, d.length())); brak = max(brak, (d.length() - 0.864) * (1 - b));
    const a1 = acos(min(1, (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))), kol = PI - acos(max(-1, min(1, (L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)))), th = atan2(-d.z, -d.y) - a1;
    p['noga' + n].rotation.set(th, skr, asin(max(-0.6, min(0.6, d.x / d.length())))); p['kolano' + n].rotation.x = kol; p['stopa' + n].rotation.x = -(th + kol) - p.cialo.rotation.x + palce;
  }
  p.obnizenie = max(0, min(0.15, (p.obnizenie ?? 0) + (brak > 0 ? brak * 0.5 : -dt * 0.35)));
}

// ---------- ragdoll ----------
const DOL = V(0, -1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion(), X = V(), Y = V(), Z = V(), M = new THREE.Matrix4();
const KON = { P: ['ramieP', 'lokiecP', 'nogaP', 'kolanoP'], L: ['ramieL', 'lokiecL', 'nogaL', 'kolanoL'] };
export function rozluznij(p, vx, vy, vz) {
  p.grupa.updateMatrixWorld(true); const sk = p.grupa.scale.x, pt = {}, w = (n, o, x, y, z) => { const q = o.localToWorld(V(x, y, z)); pt[n] = { p: q, s: q.clone(), r: 0.07 * sk }; };
  const stw = (n) => p[n].parent; w('mied', p.cialo, 0, 0, 0); w('klata', p.tulow, 0, 0.5, 0); w('leb', p.tulow, 0, 0.8, 0.03); pt.mied.r = pt.klata.r = 0.14 * sk; pt.leb.r = 0.11 * sk;
  for (const n of ['P', 'L']) { const z = n === 'P' ? -1 : 1; w('bark' + n, p.tulow, z * WYM.bark[0], WYM.bark[1], 0); w('biodro' + n, p.cialo, z * WYM.noga[0], WYM.noga[1], 0); w('lok' + n, stw('ramie' + n) ? p['ramie' + n] : p.tulow, 0, -WYM.ramie, 0); w('dl' + n, stw('lokiec' + n) ? p['lokiec' + n] : p.tulow, 0, -0.35, 0); w('kol' + n, p['noga' + n], 0, -L1, 0); w('st' + n, stw('kolano' + n) ? p['kolano' + n] : p['noga' + n], 0, stw('kolano' + n) ? -L2 : -L1 - L2, 0); }
  const wz = [], l = (a, b, min2 = 0) => wz.push([pt[a], pt[b], min2 ? min2 * sk : pt[a].p.distanceTo(pt[b].p), !!min2]), T = ['mied', 'klata', 'barkP', 'barkL', 'biodroP', 'biodroL']; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) l(T[i], T[j]);
  l('leb', 'klata'); l('leb', 'barkP', 0.3); l('leb', 'barkL', 0.3); l('leb', 'mied', 0.62);
  for (const n of ['P', 'L']) { wz.push([pt['bark' + n], pt['lok' + n], WYM.ramie * sk]); wz.push([pt['lok' + n], pt['dl' + n], 0.35 * sk]); wz.push([pt['biodro' + n], pt['kol' + n], L1 * sk]); wz.push([pt['kol' + n], pt['st' + n], L2 * sk]); l('st' + n, 'biodro' + n, 0.4); l('dl' + n, 'bark' + n, 0.22); l('lok' + n, 'mied', 0.2); l('kol' + n, 'klata', 0.42); } l('kolP', 'kolL', 0.15); l('stP', 'stL', 0.12);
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
        const wDole = wScianach(q.p, q.r), dno = q.r + podloga(q.p);
        if (q.p.y < dno) { q.p.y = dno; if (it === 0) { if (q.s.y - dno > 0.02 && !R.uderzyl) R.uderzyl = true; q.s.x += (q.p.x - q.s.x) * 0.35; q.s.z += (q.p.z - q.s.z) * 0.35; q.s.y = q.p.y + (q.p.y - q.s.y) * 0.05; } }
        if (!wDole) odsun(q.p, q.r);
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

// ---------- łuk ----------
// Ustawia rękę tak, żeby dłoń była w punkcie cel, a łokieć wychylał się w stronę lok (oba w świecie). waga: 0 zostawia pozę, 1 prowadzi rękę całkiem.
const KL = WYM.ramie, KP = 0.376, D1 = V(), D2 = V(), D3 = V(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion();
function prowadzReke(p, n, cel, lok, waga) {
  const r = p['ramie' + n], l = p['lokiec' + n], T = r.parent; T.updateWorldMatrix(true, false); T.worldToLocal(D1.copy(cel)).sub(r.position);
  const d = max(0.14, min(KL + KP - 0.004, D1.length())), a = acos(max(-1, min(1, (KL * KL + d * d - KP * KP) / (2 * KL * d)))); D1.normalize(); T.getWorldQuaternion(QA).invert(); D2.copy(lok).applyQuaternion(QA); D2.addScaledVector(D1, -D2.dot(D1)).normalize();
  const u = D3.copy(D1).multiplyScalar(cos(a)).addScaledVector(D2, sin(a)), f = D1.multiplyScalar(d).addScaledVector(u, -KL).normalize(), zg = acos(max(-1, min(1, f.dot(u))));
  Y.copy(u).negate(); Z.copy(f).addScaledVector(u, -f.dot(u)).normalize(); X.crossVectors(Y, Z); r.quaternion.slerp(QB.setFromRotationMatrix(M.makeBasis(X, Y, Z)), waga); l.rotation.x += (0.1 - zg - l.rotation.x) * waga;
}
const F = V(), BOK = V(), GORA = V(), LEWA = V(), PRAWA = V(), NOK = V(), KOL = V();
// Kolejno: dłoń sięga po strzałę za bark, zakłada ją na cięciwę, ciągnie do policzka; po strzale odskakuje w tył, a cięciwa jeszcze drga.
export function prowadzLuk(p, a, dt, napnij) {
  if (p.uciete.has('lokiecP') || p.uciete.has('lokiecL') || p.uciete.has('ramieP') || p.uciete.has('ramieL')) return;
  const n = a.rodzaj === 'luk' ? max(0.001, min(1, a.t)) : 0; if (n) { p.naciag = n; p.poStrz = 0; } else if (p.naciag) { p.poStrz = p.naciag > 0.2 && !a.rodzaj ? 0.5 : 0; p.naciag = 0; } else p.poStrz = max(0, (p.poStrz ?? 0) - dt);
  const po = p.poStrz, baza = p.bron; if (!n && !po) { baza.rotation.set(PI / 2, 0, 0); napnij(baza, 0, null); return; }
  const sk = p.grupa.scale.x, k = p.grupa.rotation.y, t = p.czas, q = (a.pochyl ?? 0) + 0.02, drz = n >= 1 ? 1 : 0, waga = n ? gladko(n / 0.1) : gladko(po / 0.3), ciag = gladko((n - 0.3) / 0.66), szarp = po ? sin((0.5 - po) * 11) * Math.exp(-(0.5 - po) * 9) : 0;
  F.set(sin(k) * cos(q), sin(q), cos(k) * cos(q)); BOK.set(cos(k), 0, -sin(k)); GORA.crossVectors(F, BOK); // BOK: lewa strona postaci
  p.ramieL.parent.updateWorldMatrix(true, false); p.ramieL.getWorldPosition(LEWA); LEWA.addScaledVector(F, (0.53 + 0.03 * ciag) * sk).addScaledVector(GORA, 0.1 * sk + drz * sin(t * 31) * 0.0025).addScaledVector(BOK, (-0.07 - 0.13 * ciag) * sk + drz * sin(t * 23) * 0.002);
  prowadzReke(p, 'L', LEWA, NOK.copy(GORA).negate().addScaledVector(BOK, 0.35), waga);
  // Łuk celuje dokładnie tam, gdzie rycerz, niezależnie od zgięcia łokcia; po strzale pochyla się w przód.
  Y.copy(GORA).addScaledVector(BOK, -0.16).normalize(); X.crossVectors(Y, F); QA.setFromRotationMatrix(M.makeBasis(X, Y, F)).multiply(QB.setFromAxisAngle(hw.set(1, 0, 0), szarp * 0.5));
  p.dlonL.rotation.set(0, 0, 0); p.dlonL.updateWorldMatrix(true, false); p.dlonL.getWorldQuaternion(QB).invert(); baza.quaternion.slerp(QB.multiply(QA), waga); baza.updateWorldMatrix(true, false);
  NOK.set(0, 0, -0.13 - 0.58 * ciag); baza.localToWorld(NOK);
  if (n) { // dłoń: bark -> kołczan -> cięciwa
    p.tulow.localToWorld(KOL.set(-0.13, 0.68, -0.18)); const z = gladko((n - 0.1) / 0.2); PRAWA.copy(KOL).lerp(NOK, z); PRAWA.addScaledVector(BOK, -sin(z * PI) * 0.16 * sk).addScaledVector(F, -0.015 * sk);
  } else PRAWA.copy(LEWA).addScaledVector(F, (-0.77 - 0.16 * gladko((0.5 - po) * 7)) * sk).addScaledVector(BOK, -0.12 * gladko((0.5 - po) * 7) * sk);
  prowadzReke(p, 'P', PRAWA, D3.copy(BOK).multiplyScalar(-1 - 0.2 * ciag).addScaledVector(F, -0.5 - 1.1 * ciag).addScaledVector(GORA, 0.05 - 0.45 * ciag), waga);
  const naC = n > 0.28; napnij(baza, n ? ciag : szarp * 0.12, n > 0.1 ? (naC ? NOK.set(0, 0, -0.13 - 0.58 * ciag) : baza.worldToLocal(NOK.copy(PRAWA))) : null, naC ? 0 : 1 - gladko((n - 0.1) / 0.18));
}
