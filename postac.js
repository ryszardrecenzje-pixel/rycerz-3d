// Realistyczne postacie: bryły o ludzkich proporcjach, płyty pancerza na sprężynach, tkaniny liczone fizycznie,
// krew na materiałach i odcinane części ciała.
import * as THREE from 'three';
import { modelBroni, napnijLuk } from './bronie.js';
import { MOKRO } from './grafika.js';
import { gdySkan } from './skany.js';
import { poza, stawiajStopy, podskok, krokRagdolla, podloga, prowadzLuk, WYM } from './ruch.js';
import { Krawiec, pozaWiazania, NAZWY_KOSCI } from './ludzie.js';
const { PI, sin, cos, min, max, abs, floor, exp, sqrt, atan2, hypot } = Math;
const los = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(777);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------- faktury ----------
function faktura(n, rysuj, px, py, kolor) {
  const p = document.createElement('canvas'); p.width = p.height = n; rysuj(p.getContext('2d'), n);
  const t = new THREE.CanvasTexture(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(px, py); t.anisotropy = 8; if (kolor) t.colorSpace = THREE.SRGBColorSpace; return t;
}
const szumT = (baza, ile, r, a) => (c, n) => { c.fillStyle = `rgb(${baza},${baza},${baza})`; c.fillRect(0, 0, n, n); for (let i = 0; i < ile; i++) { c.globalAlpha = a * los(); c.fillStyle = i % 2 ? '#000' : '#fff'; c.beginPath(); c.arc(los() * n, los() * n, r * los(), 0, 7); c.fill(); } c.globalAlpha = 1; };
const rysy = (c, n) => { szumT(105, 500, 26, 0.12)(c, n); for (let i = 0; i < 420; i++) { c.globalAlpha = 0.1 + los() * 0.4; c.strokeStyle = i % 3 ? '#e8e8e8' : '#222'; c.lineWidth = 0.5 + los(); const x = los() * n, y = los() * n, k = los() * 6.28, d = 6 + los() * 50; c.beginPath(); c.moveTo(x, y); c.lineTo(x + cos(k) * d, y + sin(k) * d); c.stroke(); } c.globalAlpha = 1; };
const ogniwa = (jasny, ciemny) => (c, n) => { c.fillStyle = ciemny; c.fillRect(0, 0, n, n); const m = n / 8; c.lineWidth = m * 0.2; for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) { const cx = (x + (y % 2 ? 0.5 : 0)) * m, cy = y * m; c.strokeStyle = jasny; c.beginPath(); c.ellipse(cx + m / 2, cy + m / 2, m * 0.42, m * 0.5, 0, 0, 7); c.stroke(); } };
const splot = (c, n) => { c.fillStyle = '#888'; c.fillRect(0, 0, n, n); for (let i = 0; i < n; i += 4) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(i, 0, 1.6, n); c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(0, i, n, 1.6); } };
const pikowanie = (c, n) => { for (let i = 0; i < 8; i++) { const w = n / 8, g = c.createLinearGradient(i * w, 0, (i + 1) * w, 0); g.addColorStop(0, '#111'); g.addColorStop(0.5, '#eee'); g.addColorStop(1, '#111'); c.fillStyle = g; c.fillRect(i * w, 0, w + 1, n); } };
const T = {
  rysy: faktura(512, rysy, 1, 1), kolB: faktura(256, ogniwa('#fff', '#000'), 7, 5), kolM: faktura(256, ogniwa('#b9bcc2', '#24252a'), 7, 5, true), splot: faktura(128, splot, 7, 7), pik: faktura(256, pikowanie, 3, 1),
  skora: faktura(256, szumT(130, 2600, 5, 0.4), 2, 2), cera: faktura(256, szumT(128, 5000, 1.6, 0.35), 22, 22), plusk: faktura(256, (c, n) => { c.clearRect(0, 0, n, n); c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { const k = los() * 6.28, d = los() ** 1.6 * n * 0.42, r = (1 - d / n / 0.5) * n * 0.13 * los() + 2; c.beginPath(); c.ellipse(n / 2 + cos(k) * d, n / 2 + sin(k) * d, r * 1.5, r * 0.8, k, 0, 7); c.fill(); } }, 1, 1),
};
export const PLUSK = T.plusk;

// Materiał, na którym może pojawić się krew (uniform krew: 0..1).
function zKrwia(m, krew) {
  m.onBeforeCompile = (s) => {
    s.uniforms.krew = krew; s.uniforms.mokro = MOKRO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMiejsce;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMiejsce = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vMiejsce; uniform float krew, mokro; float plamaKrwi, brud;
      float lk(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5); }
      float sk(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(lk(i),lk(i+vec3(1,0,0)),f.x),mix(lk(i+vec3(0,1,0)),lk(i+vec3(1,1,0)),f.x),f.y),mix(mix(lk(i+vec3(0,0,1)),lk(i+vec3(1,0,1)),f.x),mix(lk(i+vec3(0,1,1)),lk(i+vec3(1,1,1)),f.x),f.y),f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      brud = sk(vMiejsce * 6.) * .55 + sk(vMiejsce * 31.) * .3 + sk(vMiejsce * 90.) * .15; diffuseColor.rgb *= mix(.5, 1.22, smoothstep(.15, .8, brud)) * (1. - mokro * .22);
      plamaKrwi = krew > .01 ? smoothstep(.86 - krew * .46, .92 - krew * .46, sk(vMiejsce * 13.) * .6 + sk(vMiejsce * vec3(46., 15., 46.)) * .4) : 0.;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.1, .002, .003), plamaKrwi * .93);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (.5 - brud) * .32 - mokro * .22, .12, 1.); roughnessFactor = mix(roughnessFactor, .2, plamaKrwi);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= 1. - plamaKrwi;');
  };
  m.customProgramCacheKey = () => 'krew'; return m;
}
const D = THREE.DoubleSide, PBR = (o) => new THREE.MeshStandardMaterial({ side: D, ...o });
export const KREW = PBR({ color: '#4d0205', roughness: 0.22 });
export const KOSC = PBR({ color: '#d8c9a8', roughness: 0.6 });
function materialy(o, krew) {
  const m = {
    stal: PBR({ color: o.stal ?? '#8d939b', metalness: 0.96, roughness: o.matowa ? 0.72 : 0.5, roughnessMap: T.rysy, bumpMap: T.rysy, bumpScale: 0.35 }), okucie: PBR({ color: o.okucie ?? '#b98a35', metalness: 0.95, roughness: 0.36 }),
    kolczuga: PBR({ map: T.kolM, bumpMap: T.kolB, bumpScale: 2.2, metalness: 0.75, roughness: 0.48 }), pikowana: PBR({ color: o.pikowana ?? '#8a7a5c', bumpMap: T.pik, bumpScale: 7, roughness: 0.95 }),
    tkanina: new THREE.MeshPhysicalMaterial({ side: D, color: o.tkanina, bumpMap: T.splot, bumpScale: 0.9, roughness: 0.94, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color(o.tkanina).lerp(new THREE.Color('#fff'), 0.35) }), znak: PBR({ color: o.znak, roughness: 0.85 }), skora: PBR({ color: o.skora ?? '#4a2d1a', bumpMap: T.skora, bumpScale: 1.6, roughness: 0.68 }),
    cialo: PBR({ color: o.karnacja ?? '#f1ddd0', bumpMap: T.cera, bumpScale: 0.3, roughness: 0.56 }), twarz: PBR({ alphaTest: 0.35, roughness: 0.4 }), fryzura: PBR({ color: o.wlosy ?? '#2e1c10', alphaTest: 0.4, roughness: 0.6 }), rekawica: PBR({ color: o.stal ?? '#8d939b', metalness: 0.9, roughness: 0.52 }), wlosy: PBR({ color: o.wlosy ?? '#2e1c10', roughness: 0.85 }), czern: PBR({ color: '#050505', roughness: 1 }), pioro: PBR({ color: o.pioro ?? '#8c1518', roughness: 0.95 }), teczowka: PBR({ color: '#3d2a18', roughness: 0.1 }), oko: PBR({ color: '#c9c1b2', roughness: 0.15 }), zar: PBR({ color: '#ff2a10', emissive: '#ff2a10', emissiveIntensity: 2.5 }),
  };
  // Zbiry noszą zardzewiałe żelazo ze skanu, rycerze czystą stal; skóra ma prawdziwe zmarszczki.
  if (o.matowa) gdySkan('metal', (q) => { m.stal.color.lerp(new THREE.Color('#fff'), 0.3); Object.assign(m.stal, { map: q.kolor, normalMap: q.normalne, roughnessMap: q.arm, metalnessMap: q.arm, bumpMap: null, roughness: 1, metalness: 1, needsUpdate: true }); });
  gdySkan('skora', (q) => Object.assign(m.skora, { normalMap: q.normalne, roughnessMap: q.arm, bumpMap: null, roughness: 1, needsUpdate: true }));
  gdySkan('len', (q) => { for (const t of [q.normalne, q.arm]) t.repeat.set(2, 2); Object.assign(m.tkanina, { normalMap: q.normalne, roughnessMap: q.arm, bumpMap: null, roughness: 1, needsUpdate: true }); });
  gdySkan(o.cera ?? 'cera1', (q) => Object.assign(m.cialo, { map: q.kolor, needsUpdate: true })); gdySkan('twarz', (q) => Object.assign(m.twarz, { map: q.kolor, needsUpdate: true })); if (o.fryzura) gdySkan(o.fryzura, (q) => Object.assign(m.fryzura, { map: q.kolor, needsUpdate: true }));
  for (const k in m) zKrwia(m[k], krew); return m;
}

// ---------- bryły ----------
// Skóra z przekrojów: pierścienie [y, rx, rz, cz, cx] od dołu do góry; tab(a, y): promień ciała, wtedy rx to odstęp od niego; kat: zakres kąta (0 = przód), f: rzeźbienie.
function skorupa(pier, { seg = 28, kat = [-PI, PI], p = 2, f = null, tab = null } = {}) {
  const gest = 2, w = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), r5 = pier.map((q) => (tab ? [q[0], q[1], q[1], 0, 0] : [...q, 0, 0, 0].slice(0, 5)));
  for (let i = 0; i < r5.length - 1; i++) for (let j = 0; j < gest; j++) w.push(r5[i].map((_, k) => cr((r5[i - 1] ?? r5[i])[k], r5[i][k], r5[i + 1][k], (r5[i + 2] ?? r5[i + 1])[k], j / gest))); w.push(r5.at(-1));
  const poz = [], uv = [], ind = [], calosc = kat[1] - kat[0] > 6.28;
  w.forEach(([y, rx, rz, cz, cx], j) => { for (let i = 0; i <= seg; i++) { const a = kat[0] + ((kat[1] - kat[0]) * i) / seg, s = sin(a), c = cos(a), m = (p === 2 ? 1 : (abs(s) ** p + abs(c) ** p) ** (-1 / p)) * (f ? f(a, y) : 1), r = tab ? tab(a, y) : 0; poz.push(cx + s * (r + rx) * m, y, cz + c * (r + rz) * m); uv.push(i / seg, j / (w.length - 1)); } });
  for (let j = 0; j < w.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + seg + 1; ind.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
  if (calosc) { const n = g.attributes.normal; for (let j = 0; j < w.length; j++) { const a = j * (seg + 1), b = a + seg, v = V(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
  g.userData.brzeg = (gora) => { const j = gora ? w.length - 1 : 0, l = []; for (let i = 0; i <= seg - (calosc ? 1 : 0); i++) { const q = (j * (seg + 1) + i) * 3; l.push(V(poz[q], poz[q + 1], poz[q + 2])); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l, calosc), seg, 0.0045, 5, calosc); };
  return g;
}
function dodaj(r, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); r.add(m); return m; }
// Płyta pancerza z wywiniętym brzegiem
function plyta(r, pier, mat, op, x = 0, y = 0, z = 0) { const g = skorupa(pier, op); dodaj(r, g, mat, x, y, z); for (const q of op?.brzegi ?? [0]) dodaj(r, g.userData.brzeg(q), op?.okucie ?? mat, x, y, z); }
const staw = (r, nazwa, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.name = nazwa; g.position.set(x, y, z); r.add(g); return g; };
const kula = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), walec = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), pudlo = (x, y, z) => new THREE.BoxGeometry(x, y, z);

const gs = (x, m, s) => exp(-(((x - m) / s) ** 2));
// Kosmyki: zarost, włosy, futro
function kosmyki(r, mat, ile, gdzie, dl, gr) { const g = []; for (let i = 0; i < ile; i++) { const [p, k] = gdzie(los(), los()), c = new THREE.ConeGeometry(gr * (0.6 + los() * 0.7), dl * (0.6 + los() * 0.7), 4); c.translate(0, dl * 0.4, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), k.normalize())); c.translate(p.x, p.y, p.z); g.push(c); } dodaj(r, scalGeo(g.map((q) => ({ g: q }))), mat); }

const CIALO = [0.6, 0.35, 0.24];
export function scalGeo(l) {
  const poz = [], nor = [], uv = [], kol = [], ind = []; let baza = 0; const v = V(), nm = new THREE.Matrix3();
  for (const { g, m } of l) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, C = g.attributes.color; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); poz.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i); if (m) v.applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); uv.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); if (C) kol.push(C.getX(i), C.getY(i), C.getZ(i)); else kol.push(...CIALO); }
    if (g.index) for (let i = 0; i < g.index.count; i++) ind.push(baza + g.index.getX(i)); else for (let i = 0; i < P.count; i++) ind.push(baza + i); baza += P.count;
  }
  const o = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', poz, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', kol, 3]]) o.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); o.setIndex(ind); return o;
}
// Łączy siatki jednego stawu o tym samym materiale, żeby karta graficzna miała mniej pracy.
export function scal(g) {
  for (const d of [...g.children]) if (!d.isMesh) scal(d);
  const wg = new Map(); for (const m of g.children.filter((q) => q.isMesh)) { m.updateMatrix(); if (!wg.has(m.material)) wg.set(m.material, []); wg.get(m.material).push({ g: m.geometry, m: m.matrix }); g.remove(m); }
  for (const [mat, l] of wg) { const m = new THREE.Mesh(scalGeo(l), mat); m.castShadow = rzucaCien(mat); m.receiveShadow = true; g.add(m); }
}
function rzucaCien(mat) { return !['okucie', 'oko', 'teczowka', 'czern', 'znak', 'zar', 'twarz'].includes(mat.name); }

// Cała postać na wspólnym szkielecie: stawy są kośćmi, a każdy materiał to jedna siatka, więc karta ma kilka razy mniej wywołań.
const kosciGrupy = (g) => { const k = []; g.traverse((q) => { if (!q.isMesh) k.push(q); }); return k; }, ZASIEG = new THREE.Sphere(V(0, 1, 0), 3.2);
function przepisz(P, N, m, n, poz, nor, b, ile) {
  for (let i = 0; i < ile; i++) {
    const o = i * 3, w = (b + i) * 3, u = (b + i) * 4, x = P[o], y = P[o + 1], z = P[o + 2], a = N[o], c = N[o + 1], d = N[o + 2]; if (!m) { poz[w] = x; poz[w + 1] = y; poz[w + 2] = z; nor[u] = a * 127; nor[u + 1] = c * 127; nor[u + 2] = d * 127; continue; }
    poz[w] = m[0] * x + m[4] * y + m[8] * z + m[12]; poz[w + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; poz[w + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    const e = n[0] * a + n[3] * c + n[6] * d, f = n[1] * a + n[4] * c + n[7] * d, h = n[2] * a + n[5] * c + n[8] * d, l = 127 / (sqrt(e * e + f * f + h * h) || 1); nor[u] = e * l; nor[u + 1] = f * l; nor[u + 2] = h * l;
  }
}
function zlacz(g, szyte, st) {
  const t = g.getObjectByName('tarcza'); if (t) scal(t); // tarcza zostaje osobno: bywa chowana i podmieniana na skan
  pozaWiazania(st); g.updateMatrixWorld(true); const kosci = kosciGrupy(g), nr = new Map(kosci.map((k, i) => [k, i])), zLudzi = NAZWY_KOSCI.map((n) => nr.get(st[n])), wg = new Map(), siatki = [], dla = (m) => wg.get(m) ?? wg.set(m, []).get(m);
  g.traverse((q) => { if (q.isMesh && q.parent !== t) siatki.push(q); }); for (const m of siatki) { dla(m.material).push({ g: m.geometry, m: m.matrixWorld, k: nr.get(m.parent) }); m.removeFromParent(); } for (const q of szyte) dla(q.mat).push({ g: q.geo });
  const nm = new THREE.Matrix3();
  for (const [mat, l] of wg) {
    let n = 0, c = 0; for (const { g: q } of l) { n += q.attributes.position.count; c += q.index?.count ?? q.attributes.position.count; }
    const poz = new Float32Array(n * 3), nor = new Int8Array(n * 4), uv = new Float32Array(n * 2), ix = new Uint8Array(n * 4), wag = new Uint8Array(n * 4), ind = new Uint32Array(c); let b = 0, e = 0;
    for (const { g: q, m, k } of l) { const c = q.attributes.position.count; przepisz(q.attributes.position.array, q.attributes.normal.array, m && m.elements, m && nm.getNormalMatrix(m).elements, poz, nor, b, c); if (q.attributes.uv) uv.set(q.attributes.uv.array, b * 2); if (m) for (let i = b * 4; i < (b + c) * 4; i += 4) { ix[i] = k; wag[i] = 255; } else { wag.set(q.attributes.skinWeight.array, b * 4); const I = q.attributes.skinIndex.array; for (let i = 0; i < c * 4; i++) ix[b * 4 + i] = zLudzi[I[i]]; } const I = q.index?.array, ile = I ? I.length : c; for (let i = 0; i < ile; i++) ind[e++] = b + (I ? I[i] : i); b += c; }
    const geo = new THREE.BufferGeometry(); for (const [a, d] of [['position', new THREE.BufferAttribute(poz, 3)], ['normal', new THREE.BufferAttribute(nor, 4, true)], ['uv', new THREE.BufferAttribute(uv, 2)], ['skinIndex', new THREE.BufferAttribute(ix, 4)], ['skinWeight', new THREE.BufferAttribute(wag, 4, true)]]) geo.setAttribute(a, d); geo.setIndex(new THREE.BufferAttribute(ind, 1));
    const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = rzucaCien(mat); m.receiveShadow = true; m.boundingSphere = ZASIEG; g.add(m);
  }
  g.userData.odwrotne = kosci.map((k) => k.matrixWorld.clone().invert()); pozaWiazania(st, false); g.updateMatrixWorld(true);
}

// ---------- stroje ----------
export const STROJE = {
  rycerz:  { ksztalt: 'rycerz', stal: '#8f969f', okucie: '#c0913a', tkanina: '#173a7a', znak: '#c99a3c', zbroja: 'plytowa', helm: 'przylbica', pioro: '#a3161a', tarcza: true, plaszcz: [0.56, 1.12] },
  towarzysz: { ksztalt: 'rycerz', stal: '#8f969f', okucie: '#b9bdc4', tkanina: '#1f5a2c', znak: '#d8d2c0', zbroja: 'plytowa', helm: 'przylbica', pioro: '#d9a520', tarcza: true, plaszcz: [0.56, 1.12] },
  piechur: { ksztalt: 'piechur', cera: 'cera2', wlosy: '#3a281a', zarost: [0.01, 1300], karnacja: '#ecd3c2', stal: '#77756f', matowa: true, okucie: '#5d5a55', tkanina: '#6e1f1a', znak: '#c8b48a', zbroja: 'kolcza', helm: 'kapalin', tarcza: true },
  lucznik: { ksztalt: 'lucznik', tkanina: '#34482a', znak: '#1e2a18', zbroja: 'skorzana', helm: 'kaptur', wlosy: '#5a3a1e', pikowana: '#6f6246' },
  osilek:  { ksztalt: 'osilek', cera: 'cera2', fryzura: 'long01', zarost: [0.075, 2600], karnacja: '#e6c6b2', stal: '#5f5b57', matowa: true, okucie: '#3f3b38', tkanina: '#4d3520', znak: '#2a1a10', zbroja: 'naga', helm: 'nosal', gruby: 1.14, wlosy: '#3b1f0f' },
  czarny:  { ksztalt: 'rycerz', stal: '#2b2c31', okucie: '#7d1a1c', tkanina: '#3a0a10', znak: '#a01c22', zbroja: 'plytowa', helm: 'garnczkowy', pioro: '#1a0c0e', tarcza: true, gruby: 1.02, plaszcz: [0.62, 1.12], rogi: true },
  tarczownik: { ksztalt: 'rycerz', stal: '#6d7176', okucie: '#8a7440', tkanina: '#2c3440', znak: '#a8915a', zbroja: 'kolcza', helm: 'garnczkowy', tarcza: 1.28, gruby: 1.02 },
  wlocznik: { ksztalt: 'wlocznik', cera: 'cera3', zarost: [0.011, 1500], stal: '#7c7467', matowa: true, okucie: '#6b5a3a', tkanina: '#5a4a16', znak: '#c9b070', zbroja: 'skorzana', helm: 'kapalin', wlosy: '#6b4a22', bezKolczana: true },
  berserk: { ksztalt: 'berserk', fryzura: 'long01', zarost: [0.05, 2400], karnacja: '#eccab4', stal: '#4d4a48', matowa: true, okucie: '#2f2c2a', tkanina: '#3b1712', znak: '#7a1a12', zbroja: 'naga', helm: 'brak', gruby: 1.04, wlosy: '#7a2f12' },
  kat:     { ksztalt: 'kat', cera: 'cera2', karnacja: '#dcc0b0', stal: '#35312f', matowa: true, okucie: '#5a1512', tkanina: '#120d0d', znak: '#5a1512', zbroja: 'naga', helm: 'kaptur', gruby: 1.2, wlosy: '#0d0a09', maska: true },
  krol:    { ksztalt: 'rycerz', stal: '#4a4038', okucie: '#e08a24', tkanina: '#3b0d06', znak: '#ff9a2a', zbroja: 'plytowa', helm: 'garnczkowy', korona: true, tarcza: true, gruby: 1.02, plaszcz: [0.68, 1.16] },
};

// Region ubrania: mapa { kość: wartość albo funkcja(x, y, z we współrzędnych kości) }; dodatnie = w środku.
const region = (m) => (k, x, y, z, X, Y, Z) => { const f = m[k.replace(/[PL]$/, '')]; return f === undefined ? -0.03 : typeof f === 'function' ? f(x, y, z, X, Y, Z) : f; }, fala = (x, y, z) => sin(x * 41 + y * 17) * cos(z * 37 - y * 23);
function zbuduj(o, M) {
  const g = new THREE.Group(), pl = o.zbroja === 'plytowa', naga = o.zbroja === 'naga', kolcza = o.zbroja === 'kolcza', skorzana = o.zbroja === 'skorzana', rd = { okucie: M.okucie }, zamkniety = o.helm === 'przylbica' || o.helm === 'garnczkowy', W = WYM;
  const cialo = staw(g, 'cialo', 0, W.biodra), tulow = staw(cialo, 'tulow'), gl = staw(tulow, 'glowa', 0, W.szyja), st = { cialo, tulow, glowa: gl };
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const r = (st['ramie' + n] = staw(tulow, 'ramie' + n, z * W.bark[0], W.bark[1])); r.rotation.order = 'YXZ'; const l = (st['lokiec' + n] = staw(r, 'lokiec' + n, 0, -W.ramie)); staw(l, 'dlon' + n, -z * W.chwyt[0], -W.chwyt[1], W.chwyt[2]);
    const b = (st['noga' + n] = staw(cialo, 'noga' + n, z * W.noga[0], W.noga[1])), k = (st['kolano' + n] = staw(b, 'kolano' + n, 0, -W.udo)); st['stopa' + n] = staw(k, 'stopa' + n, 0, -W.golen); b.rotation.order = 'YXZ';
  }
  pozaWiazania(st); g.updateMatrixWorld(true); const K = new Krawiec(o.ksztalt, st, los), C = K.cialo, U = K.ubranie, szyte = []; pozaWiazania(st, false);
  const szyj = (geo, mat) => geo && szyte.push({ geo, mat }), szata = (mat, m, grub, zr = U, uv) => szyj(K.szata(zr, region(m), grub, uv), mat), plat = (r, kosc, l, mat, op) => plyta(r, l, mat, { seg: 40, ...op, tab: K.promien(kosc) });
  const gran = (sila, szer) => (a) => 1 + sila * gs(a, 0, szer);

  // ---- ciało ----
  const dlonie = !pl && !skorzana, twarz = !zamkniety;
  szyj(K.skora(region({ ...(twarz ? { glowa: o.helm === 'kapalin' || o.helm === 'kaptur' ? (x, y, z) => (z > 0 ? 1.45 - hypot(x / 0.06, (y - 0.07) / 0.09) : -1) : 1, tulow: naga ? 1 : (x, y) => y - 0.57 } : {}), ...(naga ? { tulow: 1, cialo: 1, ramie: 1, lokiec: 1 } : dlonie ? { lokiec: (x, y) => -0.2 - y } : {}) })), M.cialo);
  if (twarz) { szyj(K.czesc('oczy'), M.twarz); szyj(K.czesc('rzesy'), M.twarz); szyj(K.brwi, M.twarz); if (o.helm === 'brak' || o.helm === 'nosal') szyj(K.wlosy(o.helm === 'nosal' ? 1.765 : 9), M.fryzura); }
  // Zarost: y liczone od szyi; usta są na 0,012, czubek brody na -0,03.
  if (twarz && o.zarost) {
    const [dl, gestosc] = o.zarost, oslona = o.helm === 'kapalin' || o.helm === 'kaptur', kier = (n, x, y, z) => V(n.x * 0.5 - x * 2, -0.9 - dl * 5, n.z * 0.5), broda = region({ glowa: (x, y, z) => { const q = abs(x), gora = q < 0.03 ? -0.004 : -0.004 + (q - 0.03) * 1.55; return z < 0.02 ? -1 : min(gora - y, y + 0.06, 0.1 - y, oslona ? (0.93 - hypot(x / 0.056, (y - 0.07) / 0.085)) * 0.06 : 1); } }), was = region({ glowa: (x, y, z) => (z > 0.08 && abs(x) < 0.034 && abs(x) > 0.002 ? min(y - 0.019, 0.032 - abs(x) * 0.25 - y) : -1) });
    szyj(K.wlosie(C, broda, gestosc, dl, dl > 0.03 ? 0.0015 : 0.0006, kier), M.wlosy); szyj(K.wlosie(C, was, gestosc * 0.16, min(dl, 0.026), 0.0007, (n, x) => V(Math.sign(x) * 1.1, -0.75, 0.35)), M.wlosy);
  }

  // ---- ubranie pod zbroją ----
  const rabek = (x, y, z, X, Y) => Y - 0.83, posladki = (k, x, y, z) => (k === 'cialo' && z < 0 ? 0.022 * gs(x, 0, 0.035) * gs(y, -0.07, 0.09) : 0); // kaftan nie wciska się między pośladki
  const spodnie = pl ? M.kolczuga : kolcza ? M.pikowana : M.tkanina, pas = pl ? 0.045 : 0.06;
  szata(spodnie, { cialo: naga ? (x, y) => 0.09 - y : (x, y) => 0.03 - y, tulow: naga ? (x, y) => 0.09 - y : -0.03, noga: 1, kolano: (x, y) => y + (pl ? 0.44 : 0.3) }, pl ? 0.006 : (k, x, y, z) => 0.012 + 0.006 * fala(x, y, z) + (k.startsWith('kolano') ? 0.004 * gs(y, -0.12, 0.06) : 0));
  if (pl) szata(M.kolczuga, { tulow: (x, y) => max(-0.02 - y, y - 0.47, abs(x) - 0.15), ramie: 1, lokiec: (x, y) => y + 0.25, glowa: 1 }, 0.007);
  if (kolcza) {
    szata(M.pikowana, { lokiec: (x, y) => y + 0.262 }, (k, x, y, z) => 0.009 + 0.003 * fala(x, y, z));
    szata(M.kolczuga, { tulow: (x, y) => y - 0.5, cialo: (x, y) => -0.08 - y, noga: (x, y, z) => y + 0.2 + 0.012 * sin(x * 50), ramie: 1, lokiec: (x, y) => y + 0.07, glowa: 1 }, (k, x, y) => (k.startsWith('noga') ? 0.022 - y * 0.05 : k.startsWith('lokiec') ? 0.019 - y * 0.08 : k.startsWith('ramie') ? 0.013 : 0.011));
    szata(M.tkanina, { tulow: (x, y) => 0.575 - y - max(0, 0.11 - abs(x)) * 0.25, cialo: rabek, noga: rabek, ramie: (x, y) => y - 0.012 }, (k, x, y, z) => (/cialo|noga/.test(k) ? 0.03 : 0.02) + posladki(k, x, y, z) + 0.005 * sin(x * 48 + sin(y * 14)) * gs(y, 0.02, 0.2));
  }
  if (skorzana) {
    szata(M.pikowana, { tulow: (x, y) => max(y - 0.5, abs(x) - 0.15), ramie: 1, lokiec: (x, y) => y + 0.262, glowa: (x, y) => 0.012 - y }, (k, x, y, z) => 0.011 + 0.003 * fala(x, y, z));
    szata(M.skora, { tulow: (x, y) => 0.565 - y - max(0, 0.1 - abs(x)) * 0.5, cialo: rabek, noga: rabek, ramie: (x, y) => y + 0.035 }, (k, x, y, z) => 0.022 + (/cialo|noga/.test(k) ? 0.008 : 0) + posladki(k, x, y, z), U, 4);
    for (let i = 0; i < 7; i++) { const y = 0.1 + i * 0.055, r = K.promien('tulow')(0, y) + 0.026; dodaj(tulow, new THREE.CapsuleGeometry(0.0032, 0.05, 3, 6), M.znak, 0, y, r, 0, 0, i % 2 ? 1 : -1); }
    szata(M.skora, { tulow: (x, y, z) => 0.018 - abs(y - 0.3 - x * 1.15) }, 0.029, U, 6);
    if (!o.bezKolczana) { const k = staw(tulow, 'kolczan', -0.09, 0.4, -0.2); k.rotation.set(0.15, 0, 0.4); dodaj(k, walec(0.05, 0.04, 0.46, 24), M.skora); for (const y of [-0.2, 0.2]) dodaj(k, new THREE.TorusGeometry(y < 0 ? 0.042 : 0.05, 0.005, 8, 24), M.okucie, 0, y, 0, PI / 2); for (let i = 0; i < 9; i++) { const x = (los() - 0.5) * 0.06, z = (los() - 0.5) * 0.06; dodaj(k, walec(0.004, 0.004, 0.2, 6), M.wlosy, x, 0.27, z); for (const q of [0, 2.1, 4.2]) dodaj(k, pudlo(0.002, 0.07, 0.024), M.oko, x, 0.32, z, 0, q); } }
  }
  if (naga) {
    for (const z of [-1, 1]) szata(M.skora, { tulow: (x, y) => 0.021 - abs(y - 0.33 - z * x * 1.15) * 0.66 }, z > 0 ? 0.006 : 0.009, U, 6);
    szata(M.skora, { tulow: (x, y) => min(y - 0.03, 0.15 - y), cialo: (x, y) => y - 0.03 }, 0.018, U, 5);
    if (o.helm !== 'kaptur') szyj(K.wlosie(U, region({ tulow: (x, y, z) => min(y - 0.49 + (z > 0 ? 0 : 0.05), 0.62 - y), ramie: (x, y) => y + 0.03 }), 2600, 0.065, 0.0024, (n) => V(n.x * 0.7, -0.75, n.z * 0.7), 0.004), M.wlosy); szata(M.skora, { tulow: (x, y, z) => min(y - 0.49 + (z > 0 ? 0 : 0.05), 0.62 - y), ramie: (x, y) => y + 0.03 }, 0.006);
  }
  // Pas z klamrą, sakwą i sztyletem
  const rp = K.promien('tulow'), grp = pl ? 0.034 : naga ? 0.024 : 0.03; plat(tulow, 'tulow', [[pas - 0.021, grp], [pas, grp + 0.003], [pas + 0.021, grp]], M.skora, { brzegi: [] }); dodaj(tulow, new THREE.TorusGeometry(0.025, 0.0055, 8, 24), M.okucie, 0, pas, rp(0, pas) + grp + 0.006); dodaj(tulow, new THREE.CapsuleGeometry(0.004, 0.03, 3, 6), M.okucie, 0.004, pas, rp(0, pas) + grp + 0.008, 0, 0, PI / 2);
  { const a = 1.0, r = rp(a, 0) + grp + 0.02, x = sin(a) * r, z = cos(a) * r; dodaj(cialo, kula(0.05, 20, 16), M.skora, x, -0.01, z, 0, a).scale.set(0.95, 1.1, 0.6); dodaj(cialo, kula(0.008, 10, 8), M.okucie, x * 1.1, 0, z * 1.1); const b = -1.25, q = rp(b, -0.05) + grp + 0.012, X = sin(b) * q, Z = cos(b) * q; dodaj(cialo, walec(0.016, 0.007, 0.24, 16), M.skora, X, -0.09, Z, 0.2); dodaj(cialo, walec(0.012, 0.011, 0.09, 12), M.wlosy, X, 0.075, Z - 0.034, 0.2); dodaj(cialo, new THREE.CapsuleGeometry(0.007, 0.06, 4, 8), M.okucie, X, 0.03, Z - 0.025, PI / 2 + 0.2); }

  // ---- płyty ----
  if (pl) {
    const klata = (a, y) => 1 + 0.075 * gs(a, 0, 0.16) * gs(y, 0.3, 0.3);
    plat(tulow, 'tulow', [[0.105, 0.019], [0.17, 0.021], [0.27, 0.029], [0.38, 0.033], [0.47, 0.025], [0.535, 0.017], [0.575, 0.016]], M.stal, { seg: 64, f: klata, brzegi: [1], ...rd });
    plat(tulow, 'tulow', [[0.55, 0.03], [0.58, 0.024], [0.62, 0.019], [0.665, 0.02], [0.69, 0.026]], M.stal, { seg: 48, brzegi: [0, 1], ...rd });
    for (let i = 0; i < 4; i++) { const f = staw(tulow, `folda${i}`, 0, 0.11 - i * 0.045, 0), y = 0.11 - i * 0.045; plyta(f, [[-0.056, 0.03 + i * 0.008], [-0.02, 0.029 + i * 0.008], [0.005, 0.024 + i * 0.008]], M.stal, { f: gran(0.05, 0.2), seg: 48, tab: (a, q) => rp(a, q + y) }); }
    for (const x of [-1, 1]) for (const y of [0.2, 0.34]) { const r = rp(x * PI / 2, y) + 0.034; dodaj(tulow, new THREE.CapsuleGeometry(0.009, 0.09, 4, 8), M.skora, x * r, y, 0.0, PI / 2).scale.x = 0.5; dodaj(tulow, new THREE.TorusGeometry(0.012, 0.003, 6, 14), M.okucie, x * (r + 0.005), y, 0.03, 0, PI / 2); }
  }
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const r = st['ramie' + n], l = st['lokiec' + n], b = st['noga' + n], k = st['kolano' + n], s = st['stopa' + n], lok = K.promien('lokiec' + n);
    if (pl) {
      plat(r, 'ramie' + n, [[-0.235, 0.014], [-0.17, 0.016], [-0.09, 0.016]], M.stal, { brzegi: [0, 1] });
      for (let i = 0; i < 4; i++) { const q = staw(tulow, `naram${n}${i}`, z * W.bark[0], W.bark[1]); q.rotation.order = 'YXZ'; const w = 1.3 - i * 0.045, y = -i * 0.036; plyta(q, i ? [[-0.078 + y, 0.073 * w, 0.082 * w, 0, z * 0.006], [-0.05 + y, 0.077 * w, 0.085 * w, 0, z * 0.006], [-0.02 + y, 0.078 * w, 0.086 * w, 0, z * 0.005]] : [[-0.045, 0.08 * w, 0.088 * w, 0, z * 0.005], [0.01, 0.077 * w, 0.085 * w, 0, z * 0.002], [0.05, 0.058 * w, 0.066 * w, 0, -z * 0.008], [0.072, 0.03 * w, 0.036 * w, 0, -z * 0.018], [0.079, 0.002, 0.002, 0, -z * 0.022]], M.stal, { seg: 40, brzegi: [0], ...rd }); }
      plat(l, 'lokiec' + n, [[-0.05, 0.015], [-0.015, 0.02], [0.02, 0.021], [0.05, 0.016]], M.stal, { brzegi: [0, 1], f: (a) => 1 + 0.16 * gs(abs(a), PI, 0.4), ...rd }); dodaj(l, kula(0.05, 24, 18), M.stal, z * (lok(z * PI / 2, 0) + 0.018), 0, 0.005).scale.set(0.22, 1, 1.1);
      plat(l, 'lokiec' + n, [[-0.235, 0.012], [-0.15, 0.014], [-0.055, 0.013]], M.stal, { brzegi: [0, 1] }); plat(l, 'lokiec' + n, [[-0.262, 0.012], [-0.225, 0.02], [-0.185, 0.031]], M.stal, { brzegi: [1], ...rd });
    } else if (kolcza) { const q = staw(tulow, `naram${n}0`, z * W.bark[0], W.bark[1]); q.rotation.order = 'YXZ'; plyta(q, [[-0.085, 0.094, 0.1, 0, z * 0.006], [-0.03, 0.1, 0.108, 0, z * 0.003], [0.03, 0.082, 0.092, 0, -z * 0.006], [0.062, 0.045, 0.052, 0, -z * 0.02], [0.073, 0.002, 0.002, 0, -z * 0.026]], M.stal, { seg: 36 }); }
    if (!pl) { const g0 = naga ? 0.005 : 0.012; plat(l, 'lokiec' + n, [[-0.245, g0], [-0.16, g0 + 0.003], [-0.085, g0 + 0.004]], M.skora, { brzegi: [0, 1] }); for (const y of [-0.11, -0.165, -0.22]) plat(l, 'lokiec' + n, [[y - 0.006, g0 + 0.004], [y, g0 + 0.007], [y + 0.006, g0 + 0.004]], M.okucie, { seg: 24, brzegi: [] }); }
    // Nogi
    if (pl) {
      plat(b, 'noga' + n, [[-0.335, 0.014], [-0.22, 0.018], [-0.12, 0.018], [-0.09, 0.016]], M.stal, { brzegi: [0, 1], f: gran(0.05, 0.16), ...rd });
      const t = staw(cialo, 'taszka' + n, z * 0.105, -0.07); for (let i = 0; i < 3; i++) plyta(t, [[-0.088 - i * 0.055, 0.122 - i * 0.003, 0.142 - i * 0.002], [-0.05 - i * 0.055, 0.12 - i * 0.003, 0.14 - i * 0.002], [-0.02 - i * 0.055, 0.117 - i * 0.003, 0.137 - i * 0.002]], M.stal, { kat: [-0.95, 0.95], seg: 24, f: gran(0.05, 0.2), brzegi: [0], ...(i === 2 ? rd : {}) });
      plat(k, 'kolano' + n, [[-0.075, 0.014], [-0.03, 0.019], [0.02, 0.021], [0.07, 0.016]], M.stal, { brzegi: [0, 1], f: (a, y) => 1 + 0.15 * gs(a, 0, 0.32) * gs(y, 0, 0.045), ...rd }); dodaj(k, kula(0.055, 24, 18), M.stal, z * (K.promien('kolano' + n)(z * PI / 2, 0) + 0.02), 0, 0).scale.set(0.2, 1, 1.1);
      plat(k, 'kolano' + n, [[-0.445, 0.012], [-0.36, 0.014], [-0.2, 0.015], [-0.08, 0.013]], M.stal, { brzegi: [0, 1], f: gran(0.055, 0.17) });
    } else if (kolcza) plat(k, 'kolano' + n, [[-0.06, 0.022], [0, 0.026], [0.06, 0.022]], M.stal, { kat: [-1.35, 1.35], brzegi: [0, 1], f: (a, y) => 1 + 0.14 * gs(a, 0, 0.5) * gs(y, 0, 0.035) });
    if (!pl) { if (naga) szyj(K.wlosie(U, region({ ['kolano']: (x, y) => 0.02 - abs(y + 0.15) }), 500, 0.07, 0.0018, (n) => V(n.x * 0.6, -1, n.z * 0.6), 0.016), M.wlosy); for (const y of [-0.19, -0.27, -0.35]) plat(k, 'kolano' + n, [[y - 0.007, 0.014 + max(0, y + 0.34) * 0.08], [y, 0.019 + max(0, y + 0.34) * 0.08], [y + 0.007, 0.014 + max(0, y + 0.34) * 0.08]], M.znak, { seg: 28, brzegi: [] }); }
    if (pl) { dodaj(s, walec(0.0035, 0.0035, 0.05, 8), M.okucie, 0, -0.005, -0.085, PI / 2); dodaj(s, kula(0.013, 14, 8), M.okucie, 0, -0.005, -0.115).scale.x = 0.25; }
  }
  szata(pl ? M.stal : M.skora, { kolano: (x, y) => (pl ? -0.43 : -0.13) - y, stopa: 1 }, pl ? 0.012 : (k, x, y) => (k.startsWith('kolano') ? 0.011 + 0.014 * gladko((y + 0.34) / 0.15) : 0.011)); szata(M.czern, { stopa: (x, y) => -0.052 - y }, 0.016);
  // Rękawice: dłoń odsunięta o grubość skóry albo blachy
  if (!dlonie) { szata(pl ? M.rekawica : M.skora, { lokiec: (x, y) => -0.235 - y }, pl ? 0.0035 : 0.0025, C, 6); if (pl) for (const [n, z] of [['P', -1], ['L', 1]]) plyta(st['lokiec' + n], [[-0.345, 0.018, 0.05, 0.03, z * 0.018], [-0.3, 0.021, 0.05, 0.02, z * 0.016], [-0.262, 0.024, 0.042, 0.006, z * 0.008]], M.stal, { seg: 20, kat: z > 0 ? [0.5, 2.64] : [-2.64, -0.5], brzegi: [0, 1], ...rd }); }

  // ---- hełmy (własny układ: środek głowy na 0,13) ----
  const he = staw(gl, 'helm', 0, W.helm[0], W.helm[1]); he.scale.setScalar(W.helm[2]);
  if (o.helm === 'przylbica') {
    plyta(he, [[0.0, 0.094, 0.11, -0.012], [0.05, 0.1, 0.118, -0.013], [0.12, 0.104, 0.124, -0.012], [0.2, 0.097, 0.116, -0.018], [0.27, 0.066, 0.08, -0.03], [0.315, 0.026, 0.032, -0.042], [0.335, 0.001, 0.001, -0.046]], M.stal, { seg: 56, f: (a) => 1 + 0.05 * gs(a, 0, 0.1) + 0.05 * gs(abs(a), PI, 0.12), ...rd });
    const p = staw(he, 'przylbica', 0, 0.165, -0.01), dziob = (a, y) => 1 + 0.42 * gs(a, 0, 0.42) * gs(y, -0.055, 0.075); plyta(p, [[-0.15, 0.088, 0.1], [-0.1, 0.103, 0.12], [-0.05, 0.109, 0.128], [-0.008, 0.11, 0.13]], M.stal, { seg: 52, kat: [-1.5, 1.5], f: dziob, brzegi: [0, 1], ...rd }); plyta(p, [[0.012, 0.11, 0.13], [0.05, 0.107, 0.126]], M.stal, { seg: 52, kat: [-1.5, 1.5], f: dziob, brzegi: [0, 1], ...rd });
    dodaj(p, skorupa([[-0.012, 0.106, 0.127], [0.016, 0.106, 0.127]], { kat: [-1.3, 1.3] }), M.czern); for (const x of [-1, 1]) { dodaj(p, walec(0.018, 0.018, 0.01, 24), M.okucie, x * 0.112, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 9; i++) { const a = x * (0.32 + (i % 3) * 0.15), y = -0.045 - floor(i / 3) * 0.024, m = dziob(a, y); dodaj(p, kula(0.0042, 8, 6), M.czern, sin(a) * 0.111 * m, y, cos(a) * 0.131 * m); } }
    kosmyki(he, M.pioro, 520, (a, b) => { const k = a * 1.9, r = 0.15 * sin(min(1, a * 1.3) * PI * 0.72); return [V((b - 0.5) * 0.03, 0.325 + r * 0.9, -0.05 - a * 0.24), V((b - 0.5) * 1.5, 0.75 - k, -0.7)]; }, 0.085, 0.004);
  }
  if (o.helm === 'garnczkowy') {
    const op = { seg: 60, p: 2.35, ...rd }; plyta(he, [[-0.03, 0.106, 0.134, 0.004], [0.08, 0.114, 0.146, 0.004], [0.2, 0.11, 0.138], [0.265, 0.096, 0.118], [0.288, 0.07, 0.084], [0.296, 0.03, 0.036], [0.298, 0.001, 0.001]], M.stal, op);
    dodaj(he, skorupa([[-0.03, 0.111, 0.143, 0.004], [0.08, 0.119, 0.152, 0.004], [0.26, 0.103, 0.128]], { kat: [-0.09, 0.09], p: 2.35 }), M.okucie); dodaj(he, skorupa([[0.166, 0.1155, 0.1465, 0.003], [0.182, 0.115, 0.1455, 0.003]], { kat: [-1.5, 1.5], p: 2.35 }), M.okucie);
    for (const x of [-1, 1]) { const kk = x < 0 ? [-0.72, -0.14] : [0.14, 0.72]; dodaj(he, skorupa([[0.143, 0.1165, 0.1475, 0.004], [0.16, 0.1165, 0.1472, 0.004]], { kat: kk, p: 2.35 }), M.czern); dodaj(he, kula(0.0055, 8, 6), M.zar, x * 0.036, 0.1515, 0.15); for (let i = 0; i < 12; i++) dodaj(he, kula(0.004, 8, 6), M.czern, x * (0.03 + (i % 3) * 0.018), 0.02 + floor(i / 3) * 0.024, 0.146 - (i % 3) * 0.004); if (o.rogi) for (let i = 0; i < 36; i++) { const u = i / 36; dodaj(he, kula(0.022 * (1 - u * 0.92), 12, 10), M.stal, x * (0.105 + sin(u * 1.9) * 0.085), 0.215 + u * u * 0.17, -0.01); } }
  }
  if (o.korona) for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28; dodaj(he, skorupa([[0.237, 0.117, 0.143], [0.287, 0.113, 0.138]], { kat: [a - 0.3, a + 0.3], seg: 6 }), M.okucie); dodaj(he, new THREE.ConeGeometry(0.02, 0.11, 10), M.okucie, sin(a) * 0.115, 0.335, cos(a) * 0.14, 0, a).scale.z = 0.4; dodaj(he, kula(0.009, 12, 8), M.zar, sin(a) * 0.122, 0.268, cos(a) * 0.149); }
  const plaszczyk = (mat, dol, grub) => szata(mat, { tulow: (x, y, z) => y - dol - 0.012 * sin(atan2(x, z) * 9), ramie: (x, y) => y + 0.045 + (0.5 - dol) * 0.3, glowa: 1 }, grub), czepiec = (mat, a, b, grub) => szata(mat, { glowa: (x, y, z) => (z < 0.03 ? 0.03 : min(0.03, (hypot(x / a, (y - 0.07) / b) - 1) * 0.06)) }, (k, x, y, z) => grub(x, y, z) - max(0, abs(x) - 0.072) * 0.35, C); // otwór na twarz jest owalem
  if (o.helm === 'kapalin') {
    plaszczyk(M.kolczuga, 0.47, 0.024); czepiec(M.kolczuga, 0.056, 0.085, () => 0.013);
    plyta(he, [[0.158, 0.192, 0.21], [0.172, 0.155, 0.172], [0.19, 0.118, 0.135], [0.21, 0.104, 0.122], [0.25, 0.092, 0.108], [0.285, 0.062, 0.074], [0.303, 0.026, 0.032], [0.308, 0.001, 0.001]], M.stal, { seg: 56, f: (a, y) => 1 + (y > 0.2 ? 0.04 * gs(a, 0, 0.1) : 0) }); for (let i = 0; i < 12; i++) dodaj(he, kula(0.0055, 10, 8), M.okucie, sin(i * 0.5236) * 0.109, 0.205, cos(i * 0.5236) * 0.127);
  }
  if (o.helm === 'kaptur') { plaszczyk(M.tkanina, 0.4, (k, x, y, z) => 0.034 + 0.005 * sin(atan2(x, z) * 9 + y * 20)); czepiec(M.tkanina, 0.062, 0.096, (x, y, z) => 0.022 + 0.0015 * sin(y * 46 + z * 22) + 0.03 * gs(z, -0.06, 0.05) * gs(y, 0.16, 0.06)); }
  if (o.helm === 'nosal') { plyta(he, [[0.165, 0.097, 0.115], [0.22, 0.09, 0.106], [0.27, 0.06, 0.073, -0.006], [0.3, 0.026, 0.033, -0.011], [0.311, 0.002, 0.002, -0.012]], M.stal, { seg: 48, f: gran(0.05, 0.09), ...rd }); dodaj(he, skorupa([[0.08, 0.1, 0.128], [0.12, 0.1, 0.126], [0.17, 0.1, 0.119]], { kat: [-0.1, 0.1], seg: 8 }), M.okucie); dodaj(he, skorupa([[0.155, 0.1, 0.119], [0.168, 0.102, 0.121], [0.182, 0.099, 0.117]], { seg: 48 }), M.okucie); }
  if (o.maska) szata(M.czern, { glowa: (x, y, z) => min(0.072 - y + max(0, abs(x) - 0.02) * 0.1, z - 0.01, y + 0.045) }, 0.006, C);

  if (o.tarcza) {
    const k = new THREE.Shape(); k.moveTo(-0.25, 0.3); k.quadraticCurveTo(0, 0.35, 0.25, 0.3); k.quadraticCurveTo(0.27, -0.12, 0, -0.44); k.quadraticCurveTo(-0.27, -0.12, -0.25, 0.3);
    const wyg = (d, sk) => { const q = new THREE.ExtrudeGeometry(k, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 24 }); q.scale(sk, sk, 1); const a = q.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - a.getX(i) ** 2 * 1.1); q.computeVertexNormals(); return q; };
    const t = staw(st.lokiecL, 'tarcza', 0.118, -0.2, -0.05); t.quaternion.set(0.5, 0.5, 0.5, 0.5); if (o.tarcza > 1) t.scale.setScalar(o.tarcza); dodaj(t, wyg(0.012, 1), M.stal); dodaj(t, wyg(0.005, 0.95), M.tkanina, 0, 0, 0.0155); dodaj(t, wyg(0.004, 0.95), M.skora, 0, 0, -0.009); dodaj(t, pudlo(0.055, 0.56, 0.006), M.znak, 0, -0.03, 0.028); for (const x of [-1, 1]) dodaj(t, pudlo(0.17, 0.055, 0.006), M.znak, x * 0.095, 0.1, 0.018, 0, x * 0.2); dodaj(t, kula(0.042, 24, 16), M.okucie, 0, 0.1, 0.024).scale.z = 0.55; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28, x = sin(a) * 0.225, y = cos(a) > 0 ? cos(a) * 0.285 : cos(a) * 0.36; dodaj(t, kula(0.007, 10, 8), M.okucie, x * (y < -0.05 ? 1 + (y + 0.05) * 1.6 : 1), y, 0.018 - x * x); }
  }
  g.userData.miary = { przod: rp(0, 0) + (pl ? 0.05 : naga ? 0.03 : 0.034), tyl: rp(PI, 0) + (pl ? 0.05 : naga ? 0.03 : 0.034), plecy: rp(PI, 0.5) + 0.045, kark: 0.57 };
  zlacz(g, szyte, st); return g;
}

// ---------- tkanina (siatka punktów metodą Verleta, we współrzędnych świata) ----------
const OD = new THREE.Matrix4();
class Tkanina {
  constructor(scena, mat, kotwica, sz, dl, nx, ny, y, z, rozszerz) {
    Object.assign(this, { kotwica, nx, ny, n: (nx + 1) * (ny + 1), sz, dl }); this.p = []; this.s = []; this.lok = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i / nx - 0.5, v = j / ny; this.lok.push(V(u * sz * (1 + v * rozszerz), y - v * dl, z * (1 - (nx > 5 ? (u * 2) ** 2 * 0.45 : (u * 2) ** 2 * 0.12)))); }
    this.wiezy = []; const wz = (a, b) => this.wiezy.push([a, b, this.lok[a].distanceTo(this.lok[b])]), w = nx + 1; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = j * w + i; if (i < nx) wz(a, a + 1); if (j < ny) wz(a, a + w); if (i < nx && j < ny) { wz(a, a + w + 1); wz(a + 1, a + w); } if (j < ny - 1) wz(a, a + 2 * w); }
    this.geo = new THREE.PlaneGeometry(1, 1, nx, ny); this.siatka = new THREE.Mesh(this.geo, mat); this.siatka.castShadow = this.siatka.receiveShadow = true; this.siatka.frustumCulled = false; scena.add(this.siatka); this.reset();
  }
  reset() { this.p = this.lok.map((q) => q.clone().applyMatrix4(this.kotwica.matrixWorld)); this.s = this.p.map((q) => q.clone()); }
  krok(dt, kule, czas) {
    const { p, s, nx } = this, t = V(); t.copy(this.lok[0]).applyMatrix4(this.kotwica.matrixWorld); if (t.distanceToSquared(p[0]) > 2) this.reset();
    const h = min(dt, 1 / 40);
    for (let i = nx + 1; i < this.n; i++) { const q = p[i], o = s[i], vx = (q.x - o.x) * 0.93, vy = (q.y - o.y) * 0.93, vz = (q.z - o.z) * 0.93; o.copy(q); const w = sin(czas * 2.1 + q.x * 2 + q.y * 3) * 0.9 + 0.6; q.x += vx + w * h * h; q.y += vy - 9.8 * h * h; q.z += vz - w * 0.8 * h * h; }
    for (let it = 0; it < 5; it++) {
      for (let i = 0; i <= nx; i++) p[i].copy(this.lok[i]).applyMatrix4(this.kotwica.matrixWorld);
      for (const [a, b, d] of this.wiezy) { const A = p[a], B = p[b], dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z, l = sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, m = (l - d) / l, wa = a <= nx ? 0 : b <= nx ? 1 : 0.5, wb = b <= nx ? 0 : 1 - wa; A.x += dx * m * wa; A.y += dy * m * wa; A.z += dz * m * wa; B.x -= dx * m * wb; B.y -= dy * m * wb; B.z -= dz * m * wb; }
      for (let i = nx + 1; i < this.n; i++) { const q = p[i]; for (const k of kule) { const dx = q.x - k.x, dy = q.y - k.y, dz = q.z - k.z, l2 = dx * dx + dy * dy + dz * dz; if (l2 < k.r * k.r && l2 > 1e-8) { const m = k.r / sqrt(l2); q.set(k.x + dx * m, k.y + dy * m, k.z + dz * m); } } const dno = 0.02 + (q.y < 0.02 ? podloga(q) : 0); if (q.y < dno) q.y = dno; }
    }
    // Tkanina nie przechodzi na drugą stronę ciała ani nie zostaje na głowie po przewrocie.
    const M = this.kotwica.matrixWorld, I = OD.copy(M).invert(), y0 = this.lok[0].y, z0 = this.lok[0].z, zn = z0 < 0 ? -1 : 1;
    for (let i = nx + 1; i < this.n; i++) { t.copy(p[i]).applyMatrix4(I); if (t.y > y0 || t.z * zn < abs(z0) * 0.55) { t.y = min(t.y, y0); t.z = zn * max(t.z * zn, abs(z0) * 0.55); t.applyMatrix4(M); s[i].add(t).sub(p[i]); p[i].copy(t); } }
    const a = this.geo.attributes.position; p.forEach((q, i) => a.setXYZ(i, q.x, q.y, q.z)); a.needsUpdate = true; this.geo.computeVertexNormals();
  }
  usun() { this.siatka.removeFromParent(); this.geo.dispose(); }
}

// ---------- postać ----------
const szablony = new Map(), STAWY = ['cialo', 'tulow', 'glowa', 'ramieP', 'ramieL', 'lokiecP', 'lokiecL', 'dlonP', 'dlonL', 'nogaP', 'nogaL', 'kolanoP', 'kolanoL', 'stopaP', 'stopaL', 'tarcza', 'przylbica', 'taszkaP', 'taszkaL', 'kolczan'];
export function postac(scena, rodzaj, wys = 1.8) {
  const o = STROJE[rodzaj], krew = { value: 0 };
  if (!szablony.has(rodzaj)) { const M = materialy(o, { value: 0 }); for (const k in M) M[k].name = k; szablony.set(rodzaj, zbuduj(o, M)); }
  const wzor = szablony.get(rodzaj), g = wzor.clone(true), M = materialy(o, krew), Mt = materialy(o, krew), // Mt: tkaniny i tarcza; wspólny materiał z siatką na szkielecie zmuszałby three do zmiany shadera przy każdym rysowaniu
     szkielet = new THREE.Skeleton(kosciGrupy(g), wzor.userData.odwrotne), BEZ = new THREE.Matrix4(); g.traverse((q) => { if (q.isMesh) q.material = (q.isSkinnedMesh ? M : Mt)[q.material.name]; if (q.isSkinnedMesh) q.bind(szkielet, BEZ); }); g.scale.setScalar(wys / 1.85);
  const p = { grupa: g, scena, krew, M, szkielet, bron: null, typ: null, faza: los() * 6, chod: 0, czas: los() * 9, sprezyny: [], tkaniny: [], uciete: new Set(), gruby: o.gruby ?? 1, poz: V(), vx: 0, vz: 0, ax: 0, az: 0, ob: 0 };
  for (const n of STAWY) p[n] = g.getObjectByName(n) ?? null;
  const spr = (nazwa, k, c, sila, os = 'x', baza) => { const q = g.getObjectByName(nazwa); if (q) p.sprezyny.push({ q, k, c, sila, os, a: 0, v: 0, baza }); };
  for (let i = 0; i < 4; i++) { spr(`folda${i}`, 190 - i * 25, 9, 0.35 + i * 0.3); for (const n of ['P', 'L']) spr(`naram${n}${i}`, 260, 11, 0.8 + i * 0.35, 'z', { ramie: 'ramie' + n, ile: [0.22, 0.42, 0.62, 0.8][i] }); }
  for (const n of ['P', 'L']) spr('taszka' + n, 120, 7, 1.7, 'x', { noga: 'noga' + n }); spr('przylbica', 300, 9, 0.55); spr('kolczan', 150, 7, 0.9);
  // Zbiry dostają poobijaną tarczę ze skanu, rycerze i bossowie zachowują herby.
  if (p.tarcza && (o.matowa || rodzaj === 'tarczownik')) { const t = p.tarcza, mm = []; p.tarczaMat = mm; for (const n of ['tarcza', 'tarczaOkucie']) gdySkan(n, (q) => { if (n === 'tarcza') t.clear(); const k = dodaj(t, q.geo, zKrwia(q.mat.clone(), krew)); k.castShadow = k.receiveShadow = true; mm.push(k.material); }); }
  p.usun = () => { g.removeFromParent(); szkielet.dispose(); g.traverse((q) => { if (q.userData.rozcieta) q.geometry.dispose(); }); for (const t of p.tkaniny) t.usun(); for (const k in M) { M[k].dispose(); Mt[k].dispose(); } for (const q of p.tarczaMat ?? []) q.dispose(); p.bron?.traverse((q) => { if (q.isMesh && q.material.userData.wlasny) q.material.dispose(); }); };
  scena.add(g); g.updateMatrixWorld(true); const gr = o.gruby ?? 1;
  const mi = wzor.userData.miary, naga = o.zbroja === 'naga'; for (const z of [1, -1]) p.tkaniny.push(new Tkanina(scena, Mt.tkanina, p.cialo, naga ? 0.3 * gr : 0.25, naga ? 0.5 : 0.44, 4, 6, naga ? 0.05 : -0.01, z * (z > 0 ? mi.przod : mi.tyl), naga ? 0.2 : 0.25));
  if (o.plaszcz) p.tkaniny.push(new Tkanina(scena, Mt.tkanina, p.tulow, o.plaszcz[0] * 0.76 * gr, o.plaszcz[1] + 0.08, 9, 11, mi.kark, -mi.plecy, 0.75));
  return p;
}
export function trzymaj(p, typ) {
  if (p.typ === typ) return; p.bron?.removeFromParent(); p.typ = typ; p.bron = null; const dlon = typ === 'luk' ? 'dlonL' : 'dlonP';
  if (typ && typ !== 'piesc' && !p.uciete.has(dlon)) { p.bron = modelBroni(typ); p.krewBroni = { value: 0 }; p.bron.userData.naZmiane = () => p.bron.traverse((q) => { if (q.isMesh && !q.material.userData.wlasny) { q.material = zKrwia(q.material.clone(), p.krewBroni); q.material.userData.wlasny = true; } }); p[dlon].add(p.bron); p.bron.userData.naZmiane(); if (typ === 'luk') p.bron.rotation.x = PI / 2; }
  if (p.tarcza) p.tarcza.visible = typ !== 'luk';
}
// Gładka siatka ma wagi rozmyte na stawach, więc przed odcięciem dzielimy ją na dwie strony i wyrzucamy trójkąty między nimi.
function rozetnij(p, staw) {
  const od = new Set(); staw.traverse((q) => { const i = p.szkielet.bones.indexOf(q); if (i >= 0) od.add(i); });
  p.grupa.traverse((m) => {
    if (!m.isSkinnedMesh) return; const a = m.geometry.attributes, ix = a.skinIndex.array, w = a.skinWeight.array, n = ix.length / 4, str = new Uint8Array(n); let mieszane = false;
    for (let i = 0; i < n; i++) { let s = 0; for (let j = i * 4; j < i * 4 + 4; j++) if (w[j] && od.has(ix[j])) s += w[j]; str[i] = s > 127 ? 1 : 0; if (s > 0 && s < 255) mieszane = true; }
    const ind = m.geometry.index.array, zost = []; for (let i = 0; i < ind.length; i += 3) if (str[ind[i]] === str[ind[i + 1]] && str[ind[i]] === str[ind[i + 2]]) zost.push(ind[i], ind[i + 1], ind[i + 2]);
    if (!mieszane && zost.length === ind.length) return; const g = m.geometry.clone(), W = g.attributes.skinWeight.array; g.setIndex(new THREE.BufferAttribute(Uint32Array.from(zost), 1));
    for (let i = 0; i < n; i++) { let s = 0, naj = i * 4, r = 255; for (let j = i * 4; j < i * 4 + 4; j++) { if (od.has(ix[j]) !== !!str[i]) W[j] = 0; s += W[j]; if (W[j] > W[naj]) naj = j; } for (let j = i * 4; j < i * 4 + 4; j++) { W[j] = Math.floor((W[j] / s) * 255); r -= W[j]; } W[naj] += r; }
    if (m.userData.rozcieta) m.geometry.dispose(); m.geometry = g; m.userData.rozcieta = true;
  });
}
const ZALEZNE = { glowa: ['glowa'], ramieP: ['ramieP', 'lokiecP', 'dlonP'], ramieL: ['ramieL', 'lokiecL', 'dlonL'], lokiecP: ['lokiecP', 'dlonP'], lokiecL: ['lokiecL', 'dlonL'], kolanoP: ['kolanoP', 'stopaP'], kolanoL: ['kolanoL', 'stopaL'] };
// Odrywa część ciała; zwraca ją i miejsce rany, z którego ma tryskać krew.
export function odetnij(p, czesc) {
  if (!ZALEZNE[czesc] || p.uciete.has(czesc)) return null;
  const q = p[czesc], rodzic = q.parent, r = { glowa: 0.066, ramieP: 0.066, ramieL: 0.066, lokiecP: 0.05, lokiecL: 0.05, kolanoP: 0.064, kolanoL: 0.064 }[czesc], kik = (d) => { const k = new THREE.Group(); const m = dodaj(k, kula(r, 18, 10), KREW); m.scale.y = 0.35; for (let i = 0; i < 7; i++) dodaj(k, kula(r * 0.3, 8, 6), KREW, cos(i * 0.9) * r * 0.6, d * r * 0.25, sin(i * 0.9) * r * 0.6); dodaj(k, walec(r * 0.26, r * 0.26, 0.05, 10), KOSC, 0, d * 0.02, 0); return k; };
  rozetnij(p, q); const rana = kik(czesc === 'glowa' ? 1 : -1); rana.position.copy(q.position); if (czesc === 'glowa') rana.position.y += 0.02; rodzic.add(rana);
  p.scena.attach(q); const druga = kik(czesc === 'glowa' ? -1 : 1); if (czesc === 'glowa') druga.position.y = -0.03; q.add(druga);
  if (ZALEZNE[czesc].includes('dlonP') && p.typ !== 'luk' || ZALEZNE[czesc].includes('dlonL') && p.typ === 'luk') { p.bron?.removeFromParent(); p.bron = null; p.typ = null; }
  if (czesc.endsWith('L') && czesc !== 'kolanoL') { if (p.tarcza) p.tarcza = null; }
  for (const n of ZALEZNE[czesc]) { p.uciete.add(n); const pusty = new THREE.Group(); if (n === czesc) { pusty.position.copy(rana.position); rodzic.add(pusty); } p[n] = pusty; }
  if (czesc === 'glowa') p.sprezyny = p.sprezyny.filter((s) => s.q.name !== 'przylbica');
  p.krew.value = max(p.krew.value, 0.6); return { obiekt: q, rana };
}

const lerp = (a, b, t) => a + (b - a) * t, gladko = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); }, pom = V(), Q0 = new THREE.Quaternion(), QS = new THREE.Quaternion(), E0 = new THREE.Euler();
// a: { v, wstecz, rodzaj: null|'cios'|'rzut'|'luk'|'unik'|'ogluszony'|'trup', t: 0..1 przed trafieniem, 1..2 po, seria }
export function animuj(p, a, dt) {
  if (dt <= 0) return;
  p.czas += dt; p.wLuku = a.rodzaj === 'luk'; if (p.rag) { p.chod = 0; krokRagdolla(p, dt); if (p.rag.t < 7) pancerz(p, dt, p.tulow.rotation.y); return; }
  p.chod = lerp(p.chod, min(1, a.v / 4), min(1, dt * 10));
  const s = sin(p.faza), k = p.chod, odd = sin(p.czas * 1.9), wst = a.wstecz ? -1 : 1, bez = !p.typ;
  const c = { tx: 0.07 * k * wst + 0.03, ty: s * 0.13 * k, tz: cos(p.faza) * 0.025 * k, rPx: -0.32 + s * 0.42 * k + odd * 0.02, rPz: -0.16, rPy: 0, rLy: 0.1, lP: -0.95 + abs(s) * -0.15 * k, rLx: p.typ === 'luk' ? -0.5 : -0.42 - s * 0.3 * k + odd * 0.015, rLz: 0.17, lL: p.typ === 'luk' ? -0.5 : -0.8, dP: 0.25, gx: -0.02 };
  if (p.tarcza && p.typ !== 'luk') { c.rLy = -0.85; c.rLx = -0.3 - s * 0.12 * k + odd * 0.015; c.lL = -1.3; }
  if (bez || p.typ === 'piesc') { c.rPx = -0.55 + s * 0.4 * k; c.lP = -1.6; }
  if (p.uciete.has('lokiecP')) { c.rPx = -0.2 + sin(p.czas * 14) * 0.12; c.rLx = -1; c.rLy = -0.7; c.lL = -1.3; c.tx = 0.3; } if (p.uciete.has('lokiecL')) { c.rLx = -0.3 + sin(p.czas * 14) * 0.12; c.tx = 0.2; }
  const poziom = p.typ === 'wlocznia'; if (poziom) { c.rPx = -0.15 + s * 0.2 * k; c.lP = -1.35; }
  let przed = 0, po = 0; if (a.rodzaj) { przed = gladko(a.t); po = a.t > 1 ? gladko((a.t - 1) * 1.15) : 0; }
  // Postawa bojowa: broń w górze, bark z przodu, lekkie kołysanie.
  if (a.garda && !a.rodzaj) { const q = sin(p.czas * 2.7) * 0.05; c.tx += 0.13; c.ty -= 0.3 - q; c.rPx = (poziom ? -0.35 : -0.95) + q; c.rPy = -0.15; c.lP = poziom ? -1.45 : -1.3 - q; c.dP = 0.15; c.rLx = -0.75 + q; c.lL = -1.35; }
  let anim = null; if (a.rodzaj === 'cios' || a.anim === 'oszczep') anim = poza(p, a, c); else p.nrRuchu = null;
  if (a.rodzaj === 'blok') { c.rLx = -0.95; c.rLy = -0.72; c.rLz = 0.05; c.lL = -1.15; c.tx = 0.16; c.ty = -0.12; c.rPx = 0.1; c.lP = -1.5; c.gx = 0.02; if (!p.tarcza) { c.rPx = -1.25; c.rPy = 0.5; c.lP = -1.1; c.dP = 0.4; } }
  if (a.rodzaj === 'kop') { const q = gladko(a.t) * (1 - po); c.tx = -0.3 * q; c.rPz = -0.5; c.rLz = 0.4; }
  if (a.rodzaj === 'rzut' && !anim) { const r = gladko((a.t - 0.4) / 0.6); c.rPx = lerp(lerp(lerp(c.rPx, -3.1, przed), -1.1, r), -0.35, po); c.lP = lerp(-1.6, -0.2, r); c.ty = lerp(-0.7, 0.65, r) * (1 - po); c.tx = 0.35 * r * (1 - po); }
  if (a.rodzaj === 'luk') { const q = a.pochyl ?? 0; c.rLx = -PI / 2 - q; c.ty = -1.1 - 0.3 * gladko(a.t); c.tx = -0.03; c.gy = 1.02 + 0.25 * gladko(a.t); c.gx = -q; c.rPx = -1.2; c.lP = -1.6; } // ręce prowadzi dalej prowadzLuk
  if (a.rodzaj === 'ogluszony') { c.tx = -0.38; c.tz = 0.15; c.rPx = 0.4; c.rLx = 0.3; c.rPz = -0.7; c.rLz = 0.7; c.gx = -0.35; }
  if (a.rodzaj === 'lezy') { c.tx = -0.1; c.rPx = -0.4; c.rPz = -1.2; c.rLx = -0.2; c.rLz = 1.1; c.lP = -0.6; c.lL = -0.5; c.gx = 0.25; }
  if (a.rodzaj === 'trup') { c.tx = -0.12; c.tz = 0.12; c.rPx = -0.25; c.rPz = -1.15; c.rLx = 0.1; c.rLz = 0.95; c.lP = -0.5; c.lL = -0.35; c.gx = -0.3; c.dP = 0; }
  if (a.rodzaj === 'spada') { c.tx = 0.1; c.rPx = -2.1 + sin(p.czas * 17) * 0.5; c.rLx = -2.1 - sin(p.czas * 19) * 0.5; c.rPz = -0.7; c.rLz = 0.7; c.rLy = 0; c.lP = c.lL = -0.5; c.gx = 0.3; }
  if (a.rodzaj === 'kleczy') { c.tx = 0.55; c.rPx = -0.7; c.rLx = -0.9; c.rLy = 0; c.lP = -0.5; c.lL = -0.6; c.gx = 0.3; }
  if (a.rodzaj === 'wspina') { const q = sin(a.t * 15); c.tx = 0.12 + 0.35 * gladko((a.t - 0.65) / 0.3); c.rPx = -2.6 + q * 0.4; c.rLx = -2.6 - q * 0.4; c.rLy = 0; c.rPz = -0.2; c.rLz = 0.2; c.lP = -0.7 - q * 0.5; c.lL = -0.7 + q * 0.5; c.gx = -0.5; }
  if (a.rodzaj === 'skok') { c.tx = 0.18; c.rPz = -0.55; c.rLz = 0.5; c.rPx = -0.7; }
  if (poziom && a.rodzaj !== 'rzut' && anim !== 'prawo' && anim !== 'mlyn' && anim !== 'gora' && anim !== 'zeskok' && anim !== 'podrzut') c.dP = -(c.rPx + c.lP) - c.tx - 0.12;
  // W biegu tułów lekko w przód, ramiona pracują mocniej, a biodra skręcają w stronę ruchu.
  const bieg = p.bieg ?? 0; if (bieg && !a.rodzaj) { c.tx += 0.05 * bieg * wst; c.rPx += s * 0.22 * bieg; c.lP -= 0.3 * bieg; if (!p.tarcza) c.rLx -= s * 0.25 * bieg; }
  let skr = Math.atan2(p.sx ?? 0, p.sz ?? 0) - p.grupa.rotation.y; skr = Math.atan2(sin(skr), cos(skr)); if (abs(skr) > 1.75) skr -= Math.sign(skr) * PI;
  p.biodra = lerp(p.biodra ?? 0, p.wLuku ? -0.55 : max(-1, min(1, skr)) * bieg, min(1, dt * 9)); c.ty -= p.biodra;
  p.teraz = { ...c };
  // Trafienie wygina tułów zgodnie z kierunkiem ciosu, sprężyna go prostuje.
  const re = (p.reakcja ??= { x: 0, z: 0, vx: 0, vz: 0 }); if (p.pchniecie) { const r = p.pchniecie.kat - p.grupa.rotation.y; re.vx += cos(r) * p.pchniecie.moc; re.vz -= sin(r) * p.pchniecie.moc; p.pchniecie = null; }
  for (const o of ['x', 'z']) { re['v' + o] += (-160 * re[o] - 15 * re['v' + o]) * dt; re[o] = max(-0.7, min(0.7, re[o] + re['v' + o] * dt)); }
  c.tx += re.x; c.tz += re.z; c.gx -= re.x * 0.7;
  const w = min(1, dt * (anim ? 60 : a.rodzaj ? 24 : 12)), u = (o, os, v) => { o.rotation[os] = lerp(o.rotation[os], v, w); }, tyPrzed = p.tulow.rotation.y;
  u(p.tulow, 'x', c.tx + odd * 0.012); u(p.tulow, 'y', c.ty); u(p.tulow, 'z', c.tz); u(p.ramieP, 'x', c.rPx); u(p.ramieP, 'z', c.rPz); u(p.ramieP, 'y', c.rPy); u(p.lokiecP, 'x', c.lP); u(p.ramieL, 'x', c.rLx); u(p.ramieL, 'z', c.rLz); u(p.ramieL, 'y', c.rLy); u(p.lokiecL, 'x', c.lL); p.dlonP.rotation.y = p.dlonP.rotation.z = 0; u(p.dlonP, 'x', c.dP); u(p.glowa, 'y', c.gy ?? -c.ty * 0.75); u(p.glowa, 'x', c.gx - c.tx * 0.5);
  // Przy rzucie dłoń trzyma włócznię poziomo nad barkiem i cały czas celuje grotem przed siebie.
  if (anim === 'oszczep' && p.bron) {
    p.lokiecP.updateWorldMatrix(true, false); p.lokiecP.getWorldQuaternion(QS).invert(); E0.set(-0.12, p.grupa.rotation.y, 0, 'YXZ'); QS.multiply(Q0.setFromEuler(E0)); E0.order = 'XYZ'; p.dlonP.quaternion.slerp(QS, gladko(a.t / 0.35)); Q0.identity();
    p.bron.position.z = -0.35 * gladko(a.t / 0.4); // chwyt bliżej środka ciężkości
  }
  // Obrót całym ciałem w ciosie wirowym i miękkie kolana w walce.
  const mlyn = anim === 'mlyn', obr = mlyn ? gladko((a.t - 0.5) / (a.obrotow > 1 ? 1.25 : 0.95)) * PI * 2 * (a.obrotow ?? 1) : 0, cel = 0.944 - 0.022 * k * (1 - bieg) - 0.014 * bieg - (a.rodzaj === 'blok' ? 0.08 : 0) - (anim ? 0.065 + max(0, c.tx) * 0.1 : 0) - (p.obnizenie ?? 0) + odd * 0.003;
  p.wysBioder = lerp(p.wysBioder ?? cel, cel, min(1, dt * 16)); p.cialo.rotation.set(0, obr + p.biodra, 0); p.cialo.position.set(0, p.wysBioder + podskok(p), 0);
  if (a.rodzaj === 'unik') { p.cialo.rotation.x = a.t * PI * 2; p.cialo.position.y = p.wysBioder = 0.58; p.nogaP.rotation.set(-1.7, 0, 0); p.nogaL.rotation.set(-1.7, 0, 0); p.kolanoP.rotation.x = p.kolanoL.rotation.x = 1.9; p.stopy = null; p.slady = []; }
  else if (p.grupa.position.y > 0.05 || a.rodzaj === 'lezy' || a.rodzaj === 'spada' || a.rodzaj === 'wspina') { const lz = a.rodzaj === 'lezy'; for (const [n, q] of [['P', 0], ['L', 1]]) { const N = p['noga' + n].rotation; N.x = lerp(N.x, lz ? -0.35 - q * 0.3 : -0.55 - q * 0.45 - (a.rodzaj === 'wspina' ? sin(a.t * 15 + q * PI) * 0.45 : 0), min(1, dt * 9)); N.z = lerp(N.z, q ? 0.12 : -0.12, min(1, dt * 9)); p['kolano' + n].rotation.x = lerp(p['kolano' + n].rotation.x, 0.9 + q * 0.25, min(1, dt * 9)); p['stopa' + n].rotation.x = 0.35; } p.stopy = null; p.slady = []; }
  else stawiajStopy(p, a, dt);
  if (a.rodzaj === 'kop') { const q = gladko(a.t / 0.6) * (1 - po), v = gladko((a.t - 0.45) / 0.5); p.nogaP.rotation.x = -1.45 * q; p.kolanoP.rotation.x = lerp(1.5, 0.1, v) * q; p.stopaP.rotation.x = -0.3; }
  if (p.typ === 'luk' && p.bron) prowadzLuk(p, a, dt, napnijLuk);
  pancerz(p, dt, tyPrzed);
}
function pancerz(p, dt, tyPrzed) {
  const k = p.chod;
  // Sprężyny pancerza: płyty spóźniają się za ciałem, podskakują przy krokach i dzwonią po ciosach.
  const G = p.grupa, vx = (G.position.x - p.poz.x) / dt, vz = (G.position.z - p.poz.z) / dt; p.poz.copy(G.position); const ax = max(-60, min(60, (vx - p.vx) / dt)), az = max(-60, min(60, (vz - p.vz) / dt)); p.vx = vx; p.vz = vz; const wg = min(1, dt * 14); p.sx = lerp(p.sx ?? 0, vx, wg); p.sz = lerp(p.sz ?? 0, vz, wg); // wygładzone: fizyka i obraz mają różne klatki
 
  const kk = G.rotation.y, przod = ax * sin(kk) + az * cos(kk), bok = ax * cos(kk) - az * sin(kk), krokA = cos(p.faza * 2) * 26 * k, skret = max(-40, min(40, (p.tulow.rotation.y - tyPrzed) / dt)) * 3, uderzenie = p.szarpniecie ?? 0; p.szarpniecie = 0;
  for (const q of p.sprezyny) {
    const n = max(1, Math.ceil(dt * 90)), h = dt / n, F = q.sila * ((q.os === 'x' ? przod * 0.35 + skret * 0.3 : bok * 0.3 + skret * 0.4) + krokA * 0.55); q.v += uderzenie * q.sila; for (let i = 0; i < n; i++) { q.v += (-q.k * q.a - q.c * q.v + F) * h; q.a += q.v * h; } q.a = max(-0.32, min(0.32, q.a));
    if (q.baza?.ramie) { QS.copy(p[q.baza.ramie].quaternion); q.q.quaternion.copy(Q0).slerp(QS, q.baza.ile); E0.set(0, 0, q.a * (q.baza.ramie.endsWith('P') ? -1 : 1) * 0.8); q.q.quaternion.multiply(QS.setFromEuler(E0)); }
    else if (q.baza?.noga) q.q.rotation.x = min(0.12, p[q.baza.noga].rotation.x * 0.86) - max(0, abs(q.a)) * 0.6; else q.q.rotation[q.os] = (q.q.name === 'przylbica' ? -abs(q.a) : q.q.name === 'kolczan' ? 0.15 + q.a : q.a * 0.6);
  }
  G.updateMatrixWorld(true);
  const sk = G.scale.x, gr = sk, kule = []; const kl = (o, y, z, r) => { pom.set(0, y, z).applyMatrix4(o.matrixWorld); kule.push({ x: pom.x, y: pom.y, z: pom.z, r: r * gr * p.gruby }); };
  kl(p.tulow, 0.42, 0, 0.19); kl(p.tulow, 0.2, 0, 0.17); kl(p.cialo, -0.02, 0, 0.175); kl(p.cialo, -0.14, 0, 0.19); for (const n of ['P', 'L']) { kl(p['noga' + n], -0.14, 0, 0.125); kl(p['noga' + n], -0.3, 0, 0.105); kl(p['kolano' + n], -0.02, 0, 0.095); kl(p['kolano' + n], -0.2, 0, 0.085); }
  for (const t of p.tkaniny) t.krok(dt, kule, p.czas);
}
