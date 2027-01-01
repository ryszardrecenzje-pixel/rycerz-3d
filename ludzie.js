// Ludzkie ciała (MakeHuman, CC0): siatki z pliku, ubrania szyte z powierzchni ciała i płyty zbroi dopasowane do sylwetki.
import * as THREE from 'three';
import { WYM } from './ruch.js';
const { PI, sin, cos, min, max, abs, floor, atan2, hypot, round } = Math, V = (x, y, z) => new THREE.Vector3(x, y, z);
const plik = async (p) => { const r = await fetch(p); if (!r.ok) throw new Error(`Brak pliku ${p}`); return r; };
const [OPIS, DANE] = await Promise.all([plik('./modele/ludzie.json').then((r) => r.json()), plik('./modele/ludzie.bin').then((r) => r.arrayBuffer())]);
export const NAZWY_KOSCI = OPIS.kosci;
const u16 = (q) => new Uint16Array(DANE, ...q), u8 = (q) => new Uint8Array(DANE, ...q), punkty = (q) => Float32Array.from(new Int16Array(DANE, ...q), (x) => x / 1e4);
const NR = Object.fromEntries(OPIS.kosci.map((n, i) => [n, i]));
// Gdzie na wspólnym obrazku leży każda część twarzy: [u, v, skala]
const ATLAS = { oczy: [0, 0, 0.5], rzesy: [0.5, 0, 0.5], brwi1: [0, 0.5, 0.25], brwi2: [0.25, 0.5, 0.25], brwi3: [0.5, 0.5, 0.25] };

function normalne(P, T) { const n = new Float32Array(P.length); for (let i = 0; i < T.length; i += 3) { const a = T[i] * 3, b = T[i + 1] * 3, c = T[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } } for (let i = 0; i < n.length; i += 3) { const l = hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; } return n; }
function bryla(poz, nor, uv, ix, wag, ind) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(poz), 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(nor), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(uv), 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(Uint8Array.from(ix), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(Uint8Array.from(wag), 4, true)); g.setIndex(new THREE.BufferAttribute(Uint32Array.from(ind), 1)); return g; }

// Poza, w której zapisane są siatki: ręce odsunięte od tułowia, łokcie lekko zgięte.
export function pozaWiazania(st, wlacz = true) {
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    st['ramie' + n].rotation.set(0, 0, wlacz ? z * WYM.katBark : 0); st['lokiec' + n].rotation.x = wlacz ? -WYM.katLok : 0; st['noga' + n].rotation.set(wlacz ? WYM.katUdo : 0, 0, wlacz ? z * WYM.katNoga : 0); st['kolano' + n].rotation.x = wlacz ? WYM.katKol : 0;
    const s = st['stopa' + n]; s.quaternion.identity(); if (wlacz) { s.parent.updateWorldMatrix(true, false); s.parent.getWorldQuaternion(s.quaternion).invert(); }
  }
}

// Warsztat jednej postaci: kształt ciała + stawy w pozie wiązania.
export class Krawiec {
  constructor(ksztalt, st, los) {
    const K = OPIS.ksztalty[ksztalt]; Object.assign(this, { K, los, kosc: OPIS.kosci.map((n) => st[n].matrixWorld.clone()), odw: OPIS.kosci.map((n) => st[n].matrixWorld.clone().invert()), tab: {} });
    const C = OPIS.siatki.cialo, v = u16(C.v), t = u16(C.t); this.cialo = this.zrodlo(punkty(K.p), t.map((i) => v[i]), u8(C.ix), u8(C.w)); this.cialo.rogi = { v, t, uv: u16(C.uv) };
    const U = OPIS.siatki.ubranie; this.ubranie = this.zrodlo(punkty(K.u), u16(U.t), u8(U.ix), u8(U.w));
  }
  zrodlo(P, T, ix, w) { const n = P.length / 3, L = new Float32Array(P.length), q = V(); for (let i = 0; i < n; i++) { q.fromArray(P, i * 3).applyMatrix4(this.odw[ix[i * 4]]).toArray(L, i * 3); } return { P, T, N: normalne(P, T), ix, w, L, n }; }
  // Skóra: tylko te trójkąty, których nie zakrywa ubranie (pole > 0).
  skora(pole) {
    const { P, N, L, ix, w, rogi } = this.cialo, ok = new Uint8Array(P.length / 3); for (let i = 0; i < ok.length; i++) ok[i] = pole(OPIS.kosci[ix[i * 4]], L[i * 3], L[i * 3 + 1], L[i * 3 + 2]) > 0;
    const nr = new Map(), ind = [], poz = [], nor = [], uv = [], ix2 = [], wg = [];
    for (let i = 0; i < rogi.t.length; i += 3) if (ok[rogi.v[rogi.t[i]]] && ok[rogi.v[rogi.t[i + 1]]] && ok[rogi.v[rogi.t[i + 2]]]) for (let j = 0; j < 3; j++) { const c = rogi.t[i + j]; let m = nr.get(c); if (m === undefined) { nr.set(c, (m = nr.size)); const q = rogi.v[c]; for (let k = 0; k < 3; k++) { poz.push(P[q * 3 + k]); nor.push(N[q * 3 + k]); } uv.push(rogi.uv[c * 2] / 65535, rogi.uv[c * 2 + 1] / 65535); for (let k = 0; k < 4; k++) { ix2.push(ix[q * 4 + k]); wg.push(w[q * 4 + k]); } } ind.push(m); }
    return bryla(poz, nor, uv, ix2, wg, ind);
  }
  // Ubranie: powierzchnia ciała odsunięta o grub, przycięta dokładnie tam, gdzie pole spada do zera, z zawiniętym brzegiem.
  szata(zr, pole, grub, uvM = 3) {
    const { P, T, N, ix, w, L, n } = zr, s = new Float32Array(n), d = new Float32Array(n); for (let i = 0; i < n; i++) { const k = OPIS.kosci[ix[i * 4]], a = [k, L[i * 3], L[i * 3 + 1], L[i * 3 + 2], P[i * 3], P[i * 3 + 1], P[i * 3 + 2]]; s[i] = pole(...a); d[i] = typeof grub === 'function' ? grub(...a) : grub; }
    const p = [], dno = [], wi = [], nr = new Map(), ind = [], brzeg = [], wagi = (i, t, m) => { for (let k = 0; k < 4; k++) if (w[i * 4 + k]) m.set(ix[i * 4 + k], (m.get(ix[i * 4 + k]) ?? 0) + w[i * 4 + k] * t); };
    const wierz = (i, j = i, t = 0) => { const kl = i === j ? i : min(i, j) * 65536 + max(i, j) + 1e9; let m = nr.get(kl); if (m !== undefined) return m; nr.set(kl, (m = nr.size)); for (let k = 0; k < 3; k++) { const a = P[i * 3 + k] * (1 - t) + P[j * 3 + k] * t, b = N[i * 3 + k] * (1 - t) + N[j * 3 + k] * t; p.push(a + b * (d[i] * (1 - t) + d[j] * t)); dno.push(a + b * 0.001); } const g = new Map(); wagi(i, 1 - t, g); if (t) wagi(j, t, g); const l = [...g].sort((a, b) => b[1] - a[1]).slice(0, 4), c = l.reduce((a, b) => a + b[1], 0); wi.push(l.map(([a, b]) => [a, (b / c) * 255])); return m; };
    for (let i = 0; i < T.length; i += 3) {
      const t = [T[i], T[i + 1], T[i + 2]], w2 = t.map((q) => s[q] > 0), ile = w2[0] + w2[1] + w2[2]; if (!ile) continue; if (ile === 3) { ind.push(...t.map((q) => wierz(q))); continue; }
      const l = [], ciete = []; for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3]; if (w2[j]) l.push(wierz(a)); if (w2[j] !== w2[(j + 1) % 3]) { const m = wierz(a, b, s[a] / (s[a] - s[b])); l.push(m); ciete.push([m, w2[j]]); } }
      ind.push(l[0], l[1], l[2]); if (l.length === 4) ind.push(l[0], l[2], l[3]); const [a, b] = ciete; brzeg.push(a[1] ? [a[0], b[0]] : [b[0], a[0]]);
    }
    const nor = normalne(p, ind), poz = [], nn = [], uv = [], i4 = [], w4 = [], out = [], kopie = new Map(), q = V(); let ile = 0;
    const dodaj = (x, y, z, a, b, c, u, v, l) => { poz.push(x, y, z); nn.push(a, b, c); uv.push(u, v); let r = 255; for (let k = 0; k < 4; k++) { const g = l[k] ? (k === l.length - 1 ? r : min(r, round(l[k][1]))) : 0; r -= g; i4.push(l[k]?.[0] ?? 0); w4.push(g); } return ile++; };
    const obwod = (k) => (/tulow|cialo/.test(OPIS.kosci[k]) ? 3 : /glowa|noga/.test(OPIS.kosci[k]) ? 2 : 1);
    for (let i = 0; i < ind.length; i += 3) { const k = wi[ind[i]][0][0], ob = obwod(k) * (uvM / 3); let u0 = null; for (let j = 0; j < 3; j++) { const m = ind[i + j]; q.fromArray(p, m * 3).applyMatrix4(this.odw[k]); let u = atan2(q.x, q.z) / (2 * PI); if (u0 === null) u0 = u; else if (u - u0 > 0.5) u--; else if (u0 - u > 0.5) u++; const kl = m + '/' + k + '/' + floor(u * 2 + 9) ; let c = kopie.get(kl); if (c === undefined || abs(uv[c * 2] - u * ob) > 1e-6) { c = dodaj(p[m * 3], p[m * 3 + 1], p[m * 3 + 2], nor[m * 3], nor[m * 3 + 1], nor[m * 3 + 2], u * ob, q.y * uvM, wi[m]); kopie.set(kl, c); } out.push(c); } }
    for (const [a, b] of brzeg) { const A = V().fromArray(p, a * 3), B = V().fromArray(p, b * 3), C = V().fromArray(dno, a * 3), D = V().fromArray(dno, b * 3), m = B.clone().sub(A).cross(q.copy(C).sub(A)).normalize().negate(), z = [A, B, C, D].map((r, j) => dodaj(r.x, r.y, r.z, m.x, m.y, m.z, j % 2 ? 0.05 : 0, j > 1 ? 0.04 : 0, wi[j % 2 ? b : a])); out.push(z[0], z[2], z[1], z[1], z[2], z[3]); }
    return bryla(poz, nn, uv, i4, w4, out);
  }
  // Oczy, rzęsy, brwi i włosy
  czesc(n) {
    if (!this.K[n]) return null; const s = OPIS.siatki[n], P = punkty(this.K[n]), v = u16(s.v), t = u16(s.t), N = normalne(P, t.map((i) => v[i])), U = u16(s.uv), A = ATLAS[n] ?? [0, 0, 1], poz = [], nor = [], uv = [], ix = [], w = [];
    v.forEach((q, i) => { for (let k = 0; k < 3; k++) { poz.push(P[q * 3 + k]); nor.push(N[q * 3 + k]); } uv.push(A[0] + (U[i * 2] / 65535) * A[2], A[1] + (U[i * 2 + 1] / 65535) * A[2]); ix.push(NR.glowa, NR.tulow, 0, 0); const g = n === 'oczy' ? 1 : min(1, max(0, (P[q * 3 + 1] - 1.48) / 0.14)); w.push(round(g * 255), 255 - round(g * 255), 0, 0); }); return bryla(poz, nor, uv, ix, w, t);
  }
  get brwi() { return this.czesc(this.K.brwi_); }
  wlosy(doY) { const g = this.K.wlosy_ && this.czesc(this.K.wlosy_); if (g) { const t = g.index.array, P = g.attributes.position, l = []; for (let i = 0; i < t.length; i += 3) if (P.getY(t[i]) < doY) l.push(t[i], t[i + 1], t[i + 2]); g.setIndex(l); } return g; } // pod hełmem zostają tylko włosy, które spod niego wystają
  // Włosie z cienkich pasków wyrastających ze skóry: zarost i futro. kier(n, x, y, z) zwraca kierunek włosa.
  wlosie(zr, pole, ile, dl, gr, kier, baza = 0) {
    const { P, T, N, L, ix, w } = zr, l = [], sum = []; let s = 0; const A = V(), B = V(), C = V();
    for (let i = 0; i < T.length; i += 3) { const a = T[i]; if (pole(OPIS.kosci[ix[a * 4]], L[a * 3], L[a * 3 + 1], L[a * 3 + 2]) <= 0) continue; A.fromArray(P, a * 3); B.fromArray(P, T[i + 1] * 3).sub(A); C.fromArray(P, T[i + 2] * 3).sub(A); s += B.cross(C).length(); l.push(i); sum.push(s); }
    const poz = [], nor = [], uv = [], i4 = [], w4 = [], ind = [], n = V(), k = V(), bok = V();
    for (let j = 0; j < ile && l.length; j++) {
      const r = this.los() * s; let a = 0, b = sum.length - 1; while (a < b) { const m = (a + b) >> 1; if (sum[m] < r) a = m + 1; else b = m; } const i = l[a]; let u = this.los(), v = this.los(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const W = [1 - u - v, u, v]; A.set(0, 0, 0); n.set(0, 0, 0); for (let q = 0; q < 3; q++) { A.addScaledVector(B.fromArray(P, T[i + q] * 3), W[q]); n.addScaledVector(B.fromArray(N, T[i + q] * 3), W[q]); } n.normalize(); A.addScaledVector(n, baza);
      const q = T[i], d = dl * (0.55 + this.los() * 0.7); k.copy(kier(n, L[q * 3], L[q * 3 + 1], L[q * 3 + 2])); k.x += (this.los() - 0.5) * 0.35; k.y += (this.los() - 0.5) * 0.35; k.z += (this.los() - 0.5) * 0.35; k.normalize(); bok.crossVectors(k, n); if (bok.lengthSq() < 0.01) bok.set(1, 0, 0); bok.normalize().applyAxisAngle(k, (this.los() - 0.5) * 2); const o = poz.length / 3;
      for (let e = 0; e < 3; e++) { const f = e / 2, g = gr * (1 - f * 0.85); C.copy(A).addScaledVector(n, d * 0.35 * f * (1 - f * 0.4)).addScaledVector(k, d * f); for (const z of [-1, 1]) { poz.push(C.x + bok.x * g * z, C.y + bok.y * g * z, C.z + bok.z * g * z); nor.push(n.x, n.y, n.z); uv.push(0.3 + 0.4 * f, 0.5); for (let c = 0; c < 4; c++) { i4.push(ix[q * 4 + c]); w4.push(w[q * 4 + c]); } } } ind.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4);
    }
    return bryla(poz, nor, uv, i4, w4, ind);
  }
  // Promień ciała wokół kości w kierunku a (0 = przód) na wysokości y; na tej podstawie powstają płyty zbroi.
  promien(kosc) {
    return (this.tab[kosc] ??= (() => {
      const { P, ix, w, n } = this.ubranie, NY = 44, NA = 40, kor = kosc === 'tulow', q = V(), l = []; let y0 = 9, y1 = -9;
      for (let i = 0; i < n; i++) { const k = OPIS.kosci[ix[i * 4]]; if (!(kor ? /tulow|cialo|glowa/.test(k) : k === kosc)) continue; if (kor) { let r = 0; for (let j = 0; j < 4; j++) if (/ramie|noga/.test(OPIS.kosci[ix[i * 4 + j]])) r += w[i * 4 + j]; if (r > 45) continue; } q.fromArray(P, i * 3).applyMatrix4(this.odw[NR[kosc]]); l.push([q.y, atan2(q.x, q.z), hypot(q.x, q.z)]); y0 = min(y0, q.y); y1 = max(y1, q.y); }
      let t = new Float32Array(NY * NA); for (const [y, a, r] of l) { const j = min(NY - 1, floor(((y - y0) / (y1 - y0)) * NY)), i = floor(((a + PI) / (2 * PI)) * NA) % NA; t[j * NA + i] = max(t[j * NA + i], r); }
      const wez = (t, j, i) => t[max(0, min(NY - 1, j)) * NA + ((i + NA) % NA)]; for (let it = 0; it < 30 && t.includes(0); it++) { const o = t.slice(); for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) if (!t[j * NA + i]) { let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const r = wez(t, j + a, i + b); if (r) { s += r; c++; } } if (c) o[j * NA + i] = s / c; } t = o; }
      for (let it = 0; it < 3; it++) { const o = t.slice(); for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s += wez(t, j + a, i + b); o[j * NA + i] = it ? s / 9 : max(t[j * NA + i], s / 9); } t = o; }
      return (a, y) => { const j = max(0, min(NY - 1.001, ((y - y0) / (y1 - y0)) * NY - 0.5)), i = ((a + PI) / (2 * PI)) * NA - 0.5 + NA, a0 = floor(j), b0 = floor(i), u = j - a0, v = i - b0; return (wez(t, a0, b0) * (1 - v) + wez(t, a0, b0 + 1) * v) * (1 - u) + (wez(t, a0 + 1, b0) * (1 - v) + wez(t, a0 + 1, b0 + 1) * v) * u; };
    })());
  }
}
