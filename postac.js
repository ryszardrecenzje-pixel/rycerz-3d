// Realistyczne postacie: bryły o ludzkich proporcjach, płyty pancerza na sprężynach, tkaniny liczone fizycznie,
// krew na materiałach i odcinane części ciała.
import * as THREE from 'three';
import { modelBroni, napnijLuk } from './bronie.js';
import { MOKRO } from './grafika.js';
import { gdySkan } from './skany.js';
import { poza, stawiajStopy, podskok, krokRagdolla, podloga, prowadzLuk } from './ruch.js';
const { PI, sin, cos, min, max, abs, floor, exp, sqrt } = Math;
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
  skora: faktura(256, szumT(130, 2600, 5, 0.4), 2, 2), cera: faktura(256, szumT(128, 5000, 1.6, 0.35), 3, 3), plusk: faktura(256, (c, n) => { c.clearRect(0, 0, n, n); c.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { const k = los() * 6.28, d = los() ** 1.6 * n * 0.42, r = (1 - d / n / 0.5) * n * 0.13 * los() + 2; c.beginPath(); c.ellipse(n / 2 + cos(k) * d, n / 2 + sin(k) * d, r * 1.5, r * 0.8, k, 0, 7); c.fill(); } }, 1, 1),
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
    cialo: PBR({ vertexColors: true, bumpMap: T.cera, bumpScale: 0.35, roughness: 0.62 }), wlosy: PBR({ color: o.wlosy ?? '#2e1c10', roughness: 0.85 }), czern: PBR({ color: '#050505', roughness: 1 }), pioro: PBR({ color: o.pioro ?? '#8c1518', roughness: 0.95 }), teczowka: PBR({ color: '#3d2a18', roughness: 0.1 }), oko: PBR({ color: '#c9c1b2', roughness: 0.15 }), zar: PBR({ color: '#ff2a10', emissive: '#ff2a10', emissiveIntensity: 2.5 }),
  };
  // Zbiry noszą zardzewiałe żelazo ze skanu, rycerze czystą stal; skóra ma prawdziwe zmarszczki.
  if (o.matowa) gdySkan('metal', (q) => { m.stal.color.lerp(new THREE.Color('#fff'), 0.3); Object.assign(m.stal, { map: q.kolor, normalMap: q.normalne, roughnessMap: q.arm, metalnessMap: q.arm, bumpMap: null, roughness: 1, metalness: 1, needsUpdate: true }); });
  gdySkan('skora', (q) => Object.assign(m.skora, { normalMap: q.normalne, roughnessMap: q.arm, bumpMap: null, roughness: 1, needsUpdate: true }));
  gdySkan('len', (q) => { for (const t of [q.normalne, q.arm]) t.repeat.set(2, 2); Object.assign(m.tkanina, { normalMap: q.normalne, roughnessMap: q.arm, bumpMap: null, roughness: 1, needsUpdate: true }); });
  for (const k in m) zKrwia(m[k], krew); return m;
}

// ---------- bryły ----------
// Skóra z przekrojów: pierścienie [y, rx, rz, cz, cx] od dołu do góry; kat: zakres kąta (0 = przód), f: rzeźbienie.
function skorupa(pier, { seg = 28, kat = [-PI, PI], p = 2, f = null } = {}) {
  const gest = 3, w = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), r5 = pier.map((q) => [...q, 0, 0, 0].slice(0, 5));
  for (let i = 0; i < r5.length - 1; i++) for (let j = 0; j < gest; j++) w.push(r5[i].map((_, k) => cr((r5[i - 1] ?? r5[i])[k], r5[i][k], r5[i + 1][k], (r5[i + 2] ?? r5[i + 1])[k], j / gest))); w.push(r5.at(-1));
  const poz = [], uv = [], ind = [], calosc = kat[1] - kat[0] > 6.28;
  w.forEach(([y, rx, rz, cz, cx], j) => { for (let i = 0; i <= seg; i++) { const a = kat[0] + ((kat[1] - kat[0]) * i) / seg, s = sin(a), c = cos(a), m = (p === 2 ? 1 : (abs(s) ** p + abs(c) ** p) ** (-1 / p)) * (f ? f(a, y) : 1); poz.push(cx + s * rx * m, y, cz + c * rz * m); uv.push(i / seg, j / (w.length - 1)); } });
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
function glowa(gruby) {
  const g = new THREE.SphereGeometry(1, 60, 48), a = g.attributes.position, k = [], b = [0.62, 0.36, 0.25];
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i), y = a.getY(i), z = a.getZ(i), ax = abs(x), przod = z > 0 ? min(1, z * 2.2) : 0, szcz = y < 0 ? 1 - 0.3 * (-y) ** 1.4 / gruby : 1;
    const nt = (0.24 - y) / 0.48, nos = nt > 0 && nt < 1.12 ? nt ** 0.8 * (nt > 1 ? (1.12 - nt) / 0.12 : 1) : 0;
    let dz = 0.031 * nos * gs(x, 0, 0.1 + 0.07 * nt) + 0.011 * gs(y, 0.27, 0.09) * gs(ax, 0.26, 0.3) - 0.019 * gs(ax, 0.36, 0.16) * gs(y, 0.12, 0.11) + 0.008 * gs(ax, 0.5, 0.18) * gs(y, -0.12, 0.16) + 0.013 * gs(x, 0, 0.24) * gs(y, -0.8, 0.14);
    dz += 0.008 * gs(x, 0, 0.23) * (gs(y, -0.43, 0.045) + 1.1 * gs(y, -0.54, 0.05)) - 0.007 * gs(x, 0, 0.27) * gs(y, -0.485, 0.02) + 0.006 * gs(ax, 0.13, 0.05) * gs(y, -0.2, 0.06);
    a.setXYZ(i, x * 0.076 * szcz * (gruby > 1 && y < 0 ? 1.08 : 1), y * 0.118, (z * (z > 0 ? 0.088 : 0.1) + dz * przod) + (y < -0.4 ? 0.006 : 0));
    const usta = przod * gs(x, 0, 0.22) * gs(y, -0.485, 0.075), oczod = przod * gs(ax, 0.36, 0.17) * gs(y, 0.12, 0.1), pol = przod * gs(ax, 0.45, 0.2) * gs(y, -0.15, 0.2), zar = przod * gs(y, -0.62, 0.26) * (1 - usta), sz = 1 - 0.42 * oczod - 0.32 * zar - 0.6 * przod * gs(x, 0, 0.23) * gs(y, -0.485, 0.012);
    k.push(b[0] * sz * (1 + 0.1 * pol) * (1 - 0.12 * usta), b[1] * sz * (1 - 0.12 * pol) * (1 - 0.4 * usta), b[2] * sz * (1 - 0.1 * pol) * (1 - 0.35 * usta));
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3)); g.computeVertexNormals(); return g;
}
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
function rzucaCien(mat) { return !['okucie', 'oko', 'teczowka', 'czern', 'znak', 'zar', 'cialo'].includes(mat.name) || !!mat.userData.glowny; }

// Cała postać na wspólnym szkielecie: stawy są kośćmi, a każdy materiał to jedna siatka, więc karta ma kilka razy mniej wywołań.
const kosciGrupy = (g) => { const k = []; g.traverse((q) => { if (!q.isMesh) k.push(q); }); return k; }, ZASIEG = new THREE.Sphere(V(0, 1, 0), 3.2);
function zlacz(g) {
  const t = g.getObjectByName('tarcza'); if (t) scal(t); // tarcza zostaje osobno: bywa chowana i podmieniana na skan
  g.updateMatrixWorld(true); const kosci = kosciGrupy(g), nr = new Map(kosci.map((k, i) => [k, i])), wg = new Map(), siatki = [];
  g.traverse((q) => { if (q.isMesh && q.parent !== t) siatki.push(q); });
  for (const m of siatki) { if (!wg.has(m.material)) wg.set(m.material, []); wg.get(m.material).push({ g: m.geometry, m: m.matrixWorld, k: nr.get(m.parent) }); }
  for (const m of siatki) m.removeFromParent();
  for (const [mat, l] of wg) {
    const geo = scalGeo(l), n = geo.attributes.position.count, ix = new Uint8Array(n * 4), wag = new Uint8Array(n * 4); let i = 0;
    for (const q of l) for (let j = q.g.attributes.position.count; j--; i++) { ix[i * 4] = q.k; wag[i * 4] = 255; }
    geo.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(wag, 4, true));
    const m = new THREE.SkinnedMesh(geo, mat); m.castShadow = rzucaCien(mat); m.receiveShadow = true; m.boundingSphere = ZASIEG; g.add(m);
  }
  g.userData.odwrotne = kosci.map((k) => k.matrixWorld.clone().invert());
}

// ---------- stroje ----------
export const STROJE = {
  rycerz:  { stal: '#8f969f', okucie: '#c0913a', tkanina: '#173a7a', znak: '#c99a3c', zbroja: 'plytowa', helm: 'przylbica', pioro: '#a3161a', tarcza: true, plaszcz: [0.56, 1.12] },
  towarzysz: { stal: '#8f969f', okucie: '#b9bdc4', tkanina: '#1f5a2c', znak: '#d8d2c0', zbroja: 'plytowa', helm: 'przylbica', pioro: '#d9a520', tarcza: true, plaszcz: [0.56, 1.12] },
  piechur: { stal: '#77756f', matowa: true, okucie: '#5d5a55', tkanina: '#6e1f1a', znak: '#c8b48a', zbroja: 'kolcza', helm: 'kapalin', tarcza: true },
  lucznik: { tkanina: '#34482a', znak: '#1e2a18', zbroja: 'skorzana', helm: 'kaptur', wlosy: '#5a3a1e', pikowana: '#6f6246' },
  osilek:  { stal: '#5f5b57', matowa: true, okucie: '#3f3b38', tkanina: '#4d3520', znak: '#2a1a10', zbroja: 'naga', helm: 'nosal', gruby: 1.24, wlosy: '#3b1f0f' },
  czarny:  { stal: '#2b2c31', okucie: '#7d1a1c', tkanina: '#3a0a10', znak: '#a01c22', zbroja: 'plytowa', helm: 'garnczkowy', pioro: '#1a0c0e', tarcza: true, gruby: 1.08, plaszcz: [0.62, 1.12], rogi: true },
  tarczownik: { stal: '#6d7176', okucie: '#8a7440', tkanina: '#2c3440', znak: '#a8915a', zbroja: 'kolcza', helm: 'garnczkowy', tarcza: 1.28, gruby: 1.06 },
  wlocznik: { stal: '#7c7467', matowa: true, okucie: '#6b5a3a', tkanina: '#5a4a16', znak: '#c9b070', zbroja: 'skorzana', helm: 'kapalin', wlosy: '#6b4a22', bezKolczana: true },
  berserk: { stal: '#4d4a48', matowa: true, okucie: '#2f2c2a', tkanina: '#3b1712', znak: '#7a1a12', zbroja: 'naga', helm: 'brak', gruby: 1.04, wlosy: '#7a2f12' },
  kat:     { stal: '#35312f', matowa: true, okucie: '#5a1512', tkanina: '#120d0d', znak: '#5a1512', zbroja: 'naga', helm: 'kaptur', gruby: 1.3, wlosy: '#0d0a09', maska: true },
  krol:    { stal: '#4a4038', okucie: '#e08a24', tkanina: '#3b0d06', znak: '#ff9a2a', zbroja: 'plytowa', helm: 'garnczkowy', korona: true, tarcza: true, gruby: 1.1, plaszcz: [0.68, 1.16] },
};

function zbuduj(o, M) {
  const g = new THREE.Group(), gr = o.gruby ?? 1, pl = o.zbroja === 'plytowa', naga = o.zbroja === 'naga', B = (l, k = gr) => l.map(([y, a, b, ...r]) => [y, a * k, b * k, ...r]);
  const cialo = staw(g, 'cialo', 0, 0.95), tulow = staw(cialo, 'tulow'), rd = { okucie: M.okucie }, pod = naga ? M.cialo : o.zbroja === 'skorzana' ? M.pikowana : M.kolczuga;
  // Tułów
  const miesnie = naga ? (a, y) => 1 + 0.09 * gs(abs(a), 0.5, 0.33) * gs(y, 0.36, 0.07) - 0.05 * gs(a, 0, 0.09) * (y > 0.02 ? 1 : 0) + 0.022 * gs(abs(a), 0.24, 0.16) * cos(y * 78) * (y < 0.27 ? 1 : 0) + 0.05 * gs(abs(a), 2.5, 0.4) * gs(y, 0.36, 0.12) : null;
  dodaj(tulow, skorupa(B([[-0.06, 0.15, 0.115], [0.08, 0.142, 0.108], [0.24, 0.178, 0.125], [0.38, 0.196, 0.125], [0.47, 0.176, 0.098], [0.52, 0.112, 0.076], [0.58, 0.06, 0.062], [0.66, 0.056, 0.06]]), { seg: 48, f: miesnie }), pod);
  dodaj(cialo, skorupa(B([[-0.22, 0.178, 0.165], [-0.1, 0.168, 0.14], [0.04, 0.147, 0.115]]), { f: (a, y) => 1 + 0.025 * sin(a * 11) * max(0, -y * 5) }), naga ? M.skora : pod);
  if (pl) {
    const gran = (a) => 1 + 0.085 * gs(a, 0, 0.2);
    plyta(tulow, B([[0.065, 0.15, 0.116], [0.13, 0.156, 0.128, 0.006], [0.25, 0.19, 0.153, 0.01], [0.35, 0.2, 0.15, 0.008], [0.43, 0.192, 0.126], [0.485, 0.15, 0.102]]), M.stal, { seg: 48, f: gran, brzegi: [1], ...rd });
    plyta(tulow, B([[0.475, 0.112, 0.105, 0.006], [0.52, 0.088, 0.09, 0.005], [0.57, 0.08, 0.085, 0.003]]), M.stal, { brzegi: [0, 1], ...rd });
    for (let i = 0; i < 4; i++) { const f = staw(tulow, `folda${i}`, 0, 0.075 - i * 0.043, 0); plyta(f, B([[-0.055, 0.166 + i * 0.012, 0.134 + i * 0.011], [0.004, 0.153 + i * 0.012, 0.121 + i * 0.011]]), M.stal, { f: gran, seg: 36 }); }
    for (const x of [-1, 1]) for (const [y, z] of [[0.18, 0.02], [0.3, 0.015]]) { dodaj(tulow, pudlo(0.012, 0.022, 0.11), M.skora, x * (0.165 + y * 0.12) * gr, y, z); dodaj(tulow, pudlo(0.014, 0.03, 0.02), M.okucie, x * (0.167 + y * 0.12) * gr, y, z + 0.03); }
  } else if (o.zbroja === 'kolcza') plyta(tulow, B([[-0.05, 0.158, 0.124], [0.1, 0.152, 0.12], [0.25, 0.186, 0.138], [0.38, 0.198, 0.134], [0.475, 0.178, 0.106]]), M.tkanina, { seg: 40, f: (a, y) => 1 + 0.018 * sin(a * 9 + y * 12) });
  else if (o.zbroja === 'skorzana') { plyta(tulow, B([[-0.05, 0.16, 0.126], [0.1, 0.153, 0.122], [0.25, 0.187, 0.139], [0.38, 0.193, 0.134], [0.45, 0.165, 0.112]]), M.skora, { seg: 40 }); for (let i = 0; i < 6; i++) dodaj(tulow, pudlo(0.05, 0.007, 0.007), M.znak, 0, 0.1 + i * 0.055, 0.128 + i * 0.003, 0, 0, i % 2 ? 0.5 : -0.5); dodaj(tulow, new THREE.TorusGeometry(0.21, 0.014, 6, 40), M.skora, 0, 0.24, 0, 0.25, 0.1, 0.65).scale.z = 1.6; if (!o.bezKolczana) { const k = staw(tulow, 'kolczan', -0.09, 0.3, -0.18); k.rotation.set(0.15, 0, 0.4); dodaj(k, walec(0.05, 0.04, 0.46), M.skora); for (let i = 0; i < 9; i++) { const x = (los() - 0.5) * 0.06, z = (los() - 0.5) * 0.06; dodaj(k, walec(0.004, 0.004, 0.2, 5), M.wlosy, x, 0.27, z); for (const q of [0, 2.1, 4.2]) dodaj(k, pudlo(0.002, 0.07, 0.024), M.oko, x, 0.32, z, 0, q); } } }
  else { for (const z of [-1, 1]) dodaj(tulow, new THREE.TorusGeometry(0.25, 0.018, 6, 40), M.skora, 0, 0.22, 0, 0.15 * z, 0, z * 0.68).scale.set(0.98, 1.05, 2.4); kosmyki(tulow, M.wlosy, 1700, (a, b) => { const k = a * 6.28, r = 0.13 + b * 0.13; return [V(sin(k) * r * gr * 1.15, 0.53 - b * 0.09, cos(k) * r * 0.75 * gr), V(sin(k) + los() * 0.5, 0.1 - b * 1.4, cos(k) + los() * 0.5)]; }, 0.07, 0.0035); }
  // Pas z klamrą, sakwą i sztyletem
  dodaj(tulow, skorupa(B([[-0.022, 0.172, 0.142], [0.022, 0.166, 0.136]]), { seg: 36 }), M.skora, 0, pl ? -0.055 : 0.02); dodaj(tulow, new THREE.TorusGeometry(0.022, 0.005, 6, 16), M.okucie, 0, pl ? -0.055 : 0.02, 0.153 * gr);
  dodaj(cialo, kula(0.05), M.skora, 0.15 * gr, -0.07, 0.075).scale.set(0.7, 1, 0.8); dodaj(cialo, walec(0.016, 0.007, 0.24), M.skora, -0.175 * gr, -0.13, 0.04, 0.2); dodaj(cialo, walec(0.012, 0.012, 0.09), M.wlosy, -0.175 * gr, 0.03, 0.005, 0.2); dodaj(cialo, pudlo(0.02, 0.012, 0.075), M.okucie, -0.175 * gr, -0.015, 0.015, 0.2);

  // Głowa
  const gl = staw(tulow, 'glowa', 0, 0.6), tw = dodaj(gl, glowa(gr), M.cialo, 0, 0.13, 0.012); tw.name = 'twarz'; dodaj(gl, skorupa(B([[-0.08, 0.06, 0.062], [0, 0.053, 0.058, -0.004], [0.07, 0.053, 0.06, -0.008]])), M.cialo);
  if (o.helm !== 'przylbica' && o.helm !== 'garnczkowy') {
    for (const x of [-1, 1]) { dodaj(gl, kula(0.0118), M.oko, x * 0.0275, 0.143, 0.0775); dodaj(gl, kula(0.0055, 12, 8), M.teczowka, x * 0.0272, 0.143, 0.085); dodaj(gl, kula(0.0028, 8, 6), M.czern, x * 0.0272, 0.143, 0.0886); for (const [y, h] of [[0.1495, 0.72], [0.1355, 0.6]]) dodaj(gl, kula(0.0142, 16, 10), M.cialo, x * 0.0275, y, 0.0768).scale.set(1.15, h, 1); dodaj(gl, kula(0.02), M.cialo, x * 0.077, 0.135, 0).scale.set(0.35, 1.2, 0.8); }
    kosmyki(gl, M.wlosy, 90, (a, b) => { const x = (a < 0.5 ? -1 : 1) * (0.012 + b * 0.034); return [V(x, 0.164 - abs(x) * 0.1, 0.099 - abs(x) * 0.35), V(x * 25, 0.25, 0.3)]; }, 0.014, 0.0016);
    if (o.helm === 'kaptur') kosmyki(gl, M.wlosy, 420, (a, b) => { const k = (a - 0.5) * 3.2, y = 0.19 + b * 0.05; return [V(sin(k) * 0.07, y, 0.008 + cos(k) * (0.096 - b * 0.03)), V(sin(k) * 1.4, -0.7 - los(), 0.45)]; }, 0.045, 0.003);
    if (o.helm === 'nosal' || o.helm === 'brak') kosmyki(gl, M.wlosy, 620, (a, b) => { const k = (a - 0.5) * 3, q = b * 0.075; return [V(sin(k) * (0.066 - q * 0.25), 0.088 - q, 0.012 + cos(k) * (0.082 - q * 0.2)), V(sin(k) * 0.35, -1, 0.35 * cos(k))]; }, 0.085, 0.0034); else kosmyki(gl, M.wlosy, 260, (a, b) => { const k = (a - 0.5) * 2.6; return [V(sin(k) * 0.063, 0.082 - b * 0.055, 0.012 + cos(k) * 0.08), V(sin(k), -1.4, cos(k))]; }, 0.013, 0.0014);
  }
  if (o.helm === 'przylbica') {
    dodaj(gl, skorupa([[-0.14, 0.2, 0.17], [-0.07, 0.158, 0.142], [0.02, 0.104, 0.112], [0.08, 0.098, 0.108]], { seg: 36, f: (a, y) => 1 + 0.02 * sin(a * 13) * (y < 0 ? 1 : 0) }), M.kolczuga);
    plyta(gl, [[0.02, 0.098, 0.115, -0.014], [0.12, 0.104, 0.124, -0.012], [0.2, 0.097, 0.116, -0.018], [0.27, 0.066, 0.08, -0.03], [0.315, 0.026, 0.032, -0.042], [0.335, 0.001, 0.001, -0.046]], M.stal, { seg: 40, f: (a) => 1 + 0.05 * gs(a, 0, 0.1) + 0.05 * gs(abs(a), PI, 0.12), ...rd });
    const p = staw(gl, 'przylbica', 0, 0.165, -0.01), dziob = (a, y) => 1 + 0.42 * gs(a, 0, 0.42) * gs(y, -0.055, 0.075); plyta(p, [[-0.15, 0.088, 0.1], [-0.1, 0.103, 0.12], [-0.05, 0.109, 0.128], [-0.008, 0.11, 0.13]], M.stal, { seg: 44, kat: [-1.5, 1.5], f: dziob, brzegi: [0, 1], ...rd }); plyta(p, [[0.012, 0.11, 0.13], [0.05, 0.107, 0.126]], M.stal, { seg: 40, kat: [-1.5, 1.5], f: dziob, brzegi: [0, 1], ...rd });
    dodaj(p, skorupa([[-0.012, 0.106, 0.127], [0.016, 0.106, 0.127]], { kat: [-1.3, 1.3] }), M.czern); for (const x of [-1, 1]) { dodaj(p, walec(0.018, 0.018, 0.01), M.okucie, x * 0.112, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 9; i++) { const a = x * (0.32 + (i % 3) * 0.15), y = -0.045 - floor(i / 3) * 0.024, m = dziob(a, y); dodaj(p, kula(0.0042, 6, 5), M.czern, sin(a) * 0.111 * m, y, cos(a) * 0.131 * m); } }
    kosmyki(gl, M.pioro, 520, (a, b) => { const k = a * 1.9, r = 0.15 * sin(min(1, a * 1.3) * PI * 0.72); return [V((b - 0.5) * 0.03, 0.325 + r * 0.9, -0.05 - a * 0.24), V((b - 0.5) * 1.5, 0.75 - k, -0.7)]; }, 0.085, 0.004);
  }
  if (o.helm === 'garnczkowy') {
    const op = { seg: 48, p: 2.5, ...rd }; plyta(gl, [[-0.06, 0.106, 0.134, 0.004], [0.08, 0.114, 0.146, 0.004], [0.2, 0.11, 0.138], [0.275, 0.092, 0.112], [0.292, 0.05, 0.06], [0.295, 0.001, 0.001]], M.stal, op); dodaj(gl, skorupa([[-0.14, 0.19, 0.165], [-0.05, 0.115, 0.125], [0.02, 0.1, 0.11]]), M.kolczuga);
    dodaj(gl, skorupa([[-0.05, 0.111, 0.143, 0.004], [0.08, 0.119, 0.152, 0.004], [0.26, 0.103, 0.128]], { kat: [-0.09, 0.09], p: 2.5 }), M.okucie); dodaj(gl, skorupa([[0.166, 0.1155, 0.1465, 0.003], [0.182, 0.115, 0.1455, 0.003]], { kat: [-1.5, 1.5], p: 2.5 }), M.okucie);
    for (const x of [-1, 1]) { const kk = x < 0 ? [-0.72, -0.14] : [0.14, 0.72]; dodaj(gl, skorupa([[0.143, 0.1165, 0.1475, 0.004], [0.16, 0.1165, 0.1472, 0.004]], { kat: kk, p: 2.5 }), M.czern); dodaj(gl, kula(0.0055, 8, 6), M.zar, x * 0.036, 0.1515, 0.15); for (let i = 0; i < 12; i++) dodaj(gl, kula(0.004, 6, 5), M.czern, x * (0.03 + (i % 3) * 0.018), 0.02 + floor(i / 3) * 0.024, 0.146 - (i % 3) * 0.004); if (o.rogi) for (let i = 0; i < 36; i++) { const u = i / 36; dodaj(gl, kula(0.022 * (1 - u * 0.92), 10, 8), M.stal, x * (0.105 + sin(u * 1.9) * 0.085), 0.215 + u * u * 0.17, -0.01); } }
  }
  if (o.korona) for (let i = 0; i < 11; i++) { const a = (i / 11) * 6.28; dodaj(gl, pudlo(0.05, 0.05, 0.01), M.okucie, sin(a) * 0.112, 0.262, cos(a) * 0.138, 0, a); dodaj(gl, new THREE.ConeGeometry(0.02, 0.11, 4), M.okucie, sin(a) * 0.115, 0.335, cos(a) * 0.14, 0, a); dodaj(gl, kula(0.009, 8, 6), M.zar, sin(a) * 0.122, 0.268, cos(a) * 0.149); }
  if (o.maska) dodaj(gl, skorupa([[0.02, 0.079, 0.09, 0.014], [0.11, 0.084, 0.108, 0.014], [0.128, 0.083, 0.108, 0.014]], { kat: [-1.3, 1.3], seg: 24, f: (a, y) => 1 + 0.2 * gs(a, 0, 0.16) * gs(y, 0.09, 0.05) }), M.czern);
  if (o.helm === 'brak') { kosmyki(gl, M.wlosy, 900, (a, b) => { const k = 0.9 + a * 4.5, t = b * 1.5; return [V(sin(k) * 0.079 * sin(0.25 + t), 0.13 + cos(0.25 + t) * 0.12, cos(k) * 0.1 * sin(0.25 + t)), V(sin(k) * 0.6, 0.35 - b * 1.5, cos(k) * 0.6 - 0.3)]; }, 0.075, 0.0034); for (const [x, r] of [[-0.03, 0.2], [0.028, -0.15]]) dodaj(gl, pudlo(0.012, 0.13, 0.004), M.pioro, x, 0.14, 0.096, -0.12, 0, r); }
  if (o.helm === 'kapalin') { dodaj(gl, skorupa([[-0.14, 0.185, 0.155], [-0.05, 0.11, 0.115], [0.04, 0.09, 0.105, 0.004], [0.13, 0.088, 0.108], [0.22, 0.06, 0.075]], { kat: [0.72, 2 * PI - 0.72], seg: 36 }), M.kolczuga); plyta(gl, [[0.158, 0.188, 0.205], [0.182, 0.128, 0.145], [0.2, 0.104, 0.122], [0.25, 0.09, 0.105], [0.29, 0.05, 0.06], [0.302, 0.001, 0.001]], M.stal, { seg: 40, f: (a, y) => 1 + (y > 0.2 ? 0.04 * gs(a, 0, 0.1) : 0) }); for (let i = 0; i < 12; i++) dodaj(gl, kula(0.0055, 6, 5), M.okucie, sin(i * 0.5236) * 0.108, 0.2, cos(i * 0.5236) * 0.126); dodaj(gl, skorupa([[0.02, 0.084, 0.02, 0.02], [0.17, 0.087, 0.02, 0.02]], { kat: [1.2, 1.9] }), M.skora); }
  if (o.helm === 'kaptur') { dodaj(gl, skorupa([[-0.13, 0.205, 0.165], [-0.04, 0.12, 0.118], [0.05, 0.095, 0.108], [0.15, 0.1, 0.12, -0.006], [0.23, 0.082, 0.102, -0.014], [0.275, 0.03, 0.05, -0.04], [0.282, 0.002, 0.004, -0.05]], { kat: [0.62, 2 * PI - 0.62], seg: 40, f: (a, y) => 1 + 0.02 * sin(a * 8 + y * 40) }), M.tkanina); dodaj(gl, skorupa([[-0.14, 0.208, 0.168], [-0.05, 0.13, 0.126]], { f: (a) => 1 + 0.03 * sin(a * 9) }), M.tkanina); }
  if (o.helm === 'nosal') { plyta(gl, [[0.165, 0.09, 0.108], [0.22, 0.083, 0.1], [0.275, 0.048, 0.06, -0.008], [0.31, 0.002, 0.002, -0.012]], M.stal, { seg: 36, f: (a) => 1 + 0.05 * gs(a, 0, 0.09), ...rd }); dodaj(gl, pudlo(0.02, 0.085, 0.009), M.okucie, 0, 0.142, 0.121, -0.06); dodaj(gl, skorupa([[0.158, 0.093, 0.112], [0.182, 0.092, 0.11]]), M.okucie); kosmyki(gl, M.wlosy, 260, (a, b) => { const k = 1.5 + a * 3.3; return [V(sin(k) * 0.075, 0.15 - b * 0.1, cos(k) * 0.09), V(sin(k) * 0.3, -1, cos(k) * 0.3)]; }, 0.1, 0.004); }

  // Ręce; prawa po stronie -x
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const x = z * 0.215 * gr, r = staw(tulow, 'ramie' + n, x, 0.425); r.rotation.order = 'YXZ'; const rek = naga ? M.cialo : pl || o.zbroja === 'kolcza' ? M.kolczuga : M.tkanina;
    dodaj(r, skorupa(B([[-0.3, 0.042, 0.045], [-0.2, naga ? 0.056 : 0.051, naga ? 0.062 : 0.055, naga ? 0.008 : 0], [-0.12, 0.054, 0.058], [-0.04, naga ? 0.068 : 0.06, naga ? 0.07 : 0.064], [0.03, 0.058, 0.064], [0.065, 0.02, 0.025]])), rek);
    if (pl) {
      plyta(r, B([[-0.25, 0.053, 0.056], [-0.18, 0.06, 0.064], [-0.1, 0.062, 0.067]]), M.stal, { brzegi: [0, 1] });
      for (let i = 0; i < 4; i++) { const q = staw(tulow, `naram${n}${i}`, x, 0.425); q.rotation.order = 'YXZ'; const w = 1.3 - i * 0.055, y = -i * 0.036; plyta(q, i ? B([[-0.075 + y, 0.072 * w, 0.078 * w, 0, z * 0.004], [-0.022 + y, 0.077 * w, 0.082 * w, 0, z * 0.004]]) : B([[-0.045, 0.079 * w, 0.085 * w, 0, z * 0.004], [0.015, 0.076 * w, 0.082 * w], [0.062, 0.05 * w, 0.056 * w, 0, -z * 0.014], [0.08, 0.002, 0.002, 0, -z * 0.022]]), M.stal, { brzegi: [0], ...rd }); }
    } else if (o.zbroja === 'kolcza') { const q = staw(tulow, `naram${n}0`, x, 0.425); q.rotation.order = 'YXZ'; plyta(q, B([[-0.09, 0.086, 0.09], [0, 0.082, 0.088], [0.05, 0.052, 0.06, 0, -z * 0.012], [0.072, 0.002, 0.002, 0, -z * 0.02]]), M.stal, {}); }
    const l = staw(r, 'lokiec' + n, 0, -0.29); dodaj(l, skorupa(B([[-0.265, 0.027, 0.032], [-0.2, 0.033, 0.036], [-0.09, naga ? 0.049 : 0.043, 0.047], [0, 0.042, 0.045], [0.03, 0.03, 0.03]])), naga ? M.cialo : rek);
    if (pl) { plyta(l, B([[-0.045, 0.05, 0.056], [0, 0.057, 0.066, -0.006], [0.045, 0.05, 0.056]]), M.stal, { brzegi: [0, 1], f: (a) => 1 + 0.12 * gs(abs(a), PI, 0.35), ...rd }); dodaj(l, kula(0.05), M.stal, z * 0.052 * gr, 0, 0.012).scale.set(0.24, 1.05, 1.2); plyta(l, B([[-0.24, 0.036, 0.04], [-0.17, 0.045, 0.048], [-0.08, 0.052, 0.055], [-0.045, 0.049, 0.053]]), M.stal, { brzegi: [0, 1] }); plyta(l, B([[-0.262, 0.038, 0.041], [-0.2, 0.052, 0.056], [-0.17, 0.059, 0.063]]), M.stal, { brzegi: [1], ...rd }); }
    else { plyta(l, B([[-0.235, 0.036, 0.04], [-0.15, 0.044, 0.047], [-0.07, 0.05, 0.053]]), M.skora, { brzegi: [0, 1] }); for (const y of [-0.1, -0.15, -0.2]) dodaj(l, new THREE.TorusGeometry(0.046 * gr, 0.005, 5, 18), M.okucie, 0, y, 0, PI / 2).scale.y = 1.05; }
    // Dłoń: grzbiet, zaciśnięte palce i kciuk wokół rękojeści (oś z)
    const h = pl ? M.stal : naga ? M.cialo : M.skora; dodaj(l, kula(0.04), h, z * 0.014, -0.292, 0.018).scale.set(0.55 * gr, 1.05, 1.05); for (let i = 0; i < 4; i++) { dodaj(l, new THREE.TorusGeometry(0.0255, 0.0105, 7, 12, 4.4), h, 0, -0.312, -0.012 + i * 0.0205, 0, 0, z > 0 ? -1.2 : 1.2 + PI - 4.4 + PI * 0); if (pl) dodaj(l, pudlo(0.022, 0.016, 0.018), M.okucie, z * 0.024, -0.292, -0.012 + i * 0.0205); } dodaj(l, new THREE.CapsuleGeometry(0.0115, 0.03, 4, 8), h, -z * 0.016, -0.286, 0.05, 0.7, 0, z * 0.9);
    staw(l, 'dlon' + n, 0, -0.312, 0.018);
  }
  if (o.tarcza) {
    const k = new THREE.Shape(); k.moveTo(-0.25, 0.3); k.quadraticCurveTo(0, 0.35, 0.25, 0.3); k.quadraticCurveTo(0.27, -0.12, 0, -0.44); k.quadraticCurveTo(-0.27, -0.12, -0.25, 0.3);
    const wyg = (d, sk) => { const q = new THREE.ExtrudeGeometry(k, { depth: d, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 24 }); q.scale(sk, sk, 1); const a = q.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, a.getZ(i) - a.getX(i) ** 2 * 1.1); q.computeVertexNormals(); return q; };
    const t = staw(g.getObjectByName('lokiecL'), 'tarcza', 0.115, -0.18, -0.06); t.quaternion.set(0.5, 0.5, 0.5, 0.5); if (o.tarcza > 1) t.scale.setScalar(o.tarcza); dodaj(t, wyg(0.012, 1), M.stal); dodaj(t, wyg(0.005, 0.95), M.tkanina, 0, 0, 0.0155); dodaj(t, wyg(0.004, 0.95), M.skora, 0, 0, -0.009); dodaj(t, pudlo(0.055, 0.56, 0.006), M.znak, 0, -0.03, 0.028); for (const x of [-1, 1]) dodaj(t, pudlo(0.17, 0.055, 0.006), M.znak, x * 0.095, 0.1, 0.018, 0, x * 0.2); dodaj(t, kula(0.042), M.okucie, 0, 0.1, 0.024).scale.z = 0.55; for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.28, x = sin(a) * 0.225, y = cos(a) > 0 ? cos(a) * 0.285 : cos(a) * 0.36; dodaj(t, kula(0.007, 6, 5), M.okucie, x * (y < -0.05 ? 1 + (y + 0.05) * 1.6 : 1), y, 0.018 - x * x); }
  }
  // Nogi
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const b = staw(cialo, 'noga' + n, z * 0.092 * gr, -0.04), sp = o.zbroja === 'kolcza' ? M.pikowana : pl ? M.kolczuga : M.tkanina; dodaj(b, skorupa(B([[-0.44, 0.05, 0.054], [-0.36, 0.056, 0.062], [-0.2, 0.076, 0.083, 0.004], [-0.06, 0.088, 0.096], [0.04, 0.07, 0.08]]), { f: (a, y) => 1 + (pl ? 0 : 0.03 * sin(a * 5 + y * 30)) }), sp);
    const k = staw(b, 'kolano' + n, 0, -0.43); dodaj(k, skorupa(B([[-0.42, 0.036, 0.042, -0.004], [-0.3, 0.043, 0.049, -0.01], [-0.15, 0.056, 0.064, -0.016], [-0.04, 0.05, 0.056, -0.002], [0.03, 0.046, 0.052, 0.002]])), pl ? M.kolczuga : sp);
    if (pl) {
      plyta(b, B([[-0.37, 0.06, 0.068, 0.004], [-0.24, 0.079, 0.088, 0.007], [-0.1, 0.092, 0.101, 0.006], [-0.05, 0.093, 0.102, 0.004]]), M.stal, { brzegi: [0, 1], f: (a) => 1 + 0.05 * gs(a, 0, 0.18), ...rd });
      const t = staw(cialo, 'taszka' + n, z * 0.1 * gr, -0.09); for (let i = 0; i < 3; i++) plyta(t, B([[-0.085 - i * 0.055, 0.106 - i * 0.004, 0.124 - i * 0.003], [-0.02 - i * 0.055, 0.103 - i * 0.004, 0.121 - i * 0.003]]), M.stal, { kat: [-0.95, 0.95], seg: 18, f: (a) => 1 + 0.05 * gs(a, 0, 0.2), brzegi: [0], ...(i === 2 ? rd : {}) });
      plyta(k, B([[-0.07, 0.055, 0.062, 0.004], [-0.02, 0.062, 0.076, 0.008], [0.02, 0.063, 0.078, 0.008], [0.07, 0.057, 0.066, 0.004]]), M.stal, { brzegi: [0, 1], f: (a, y) => 1 + 0.13 * gs(a, 0, 0.3) * gs(y, 0, 0.05), ...rd }); dodaj(k, kula(0.055), M.stal, z * 0.058 * gr, 0, 0).scale.set(0.2, 1, 1.15);
      plyta(k, B([[-0.41, 0.046, 0.053, 0.002], [-0.3, 0.05, 0.056, -0.006], [-0.16, 0.064, 0.073, -0.013], [-0.075, 0.058, 0.064, -0.002]]), M.stal, { brzegi: [0, 1], f: (a) => 1 + 0.06 * gs(a, 0, 0.18) });
    } else { plyta(k, B([[-0.42, 0.046, 0.053, 0], [-0.3, 0.049, 0.055, -0.007], [-0.15, 0.062, 0.071, -0.014], [-0.09, 0.062, 0.069, -0.008]]), M.skora, { brzegi: [1] }); if (naga) { kosmyki(k, M.wlosy, 170, (a, c) => [V(sin(a * 6.28) * 0.066 * gr, -0.09 - c * 0.05, cos(a * 6.28) * 0.074 * gr), V(sin(a * 6.28), -1.3, cos(a * 6.28))], 0.06, 0.005); } else for (const y of [-0.16, -0.24, -0.32]) dodaj(k, new THREE.TorusGeometry(0.061 * gr, 0.005, 5, 20), M.znak, 0, y, -0.01, PI / 2 + 0.15); if (o.zbroja === 'kolcza') plyta(k, B([[-0.05, 0.056, 0.064, 0.006], [0.05, 0.057, 0.066, 0.006]]), M.stal, { kat: [-1.3, 1.3], brzegi: [0, 1], f: (a, y) => 1 + 0.12 * gs(a, 0, 0.5) * gs(y, 0, 0.04) }); }
    const s = staw(k, 'stopa' + n, 0, -0.435, 0), bt = pl ? M.stal : M.skora; const so = dodaj(s, skorupa(B([[-0.07, 0.018, 0.02], [-0.055, 0.035, 0.04], [0, 0.042, 0.05], [0.07, 0.046, 0.04], [0.13, 0.042, 0.028, 0.008], [0.175, 0.024, 0.017, 0.014], [0.19, 0.002, 0.002, 0.016]]), { seg: 24, f: pl ? (a, y) => 1 + 0.05 * (((y + 1) * 34) % 1) : null }), bt); so.rotation.x = PI / 2; so.position.y = 0.005; dodaj(s, pudlo(0.075 * gr, 0.012, 0.2), M.czern, 0, -0.037, 0.045); if (pl) { dodaj(s, walec(0.004, 0.004, 0.06, 6), M.okucie, 0, 0.01, -0.09, PI / 2); dodaj(s, kula(0.012, 8, 4), M.okucie, 0, 0.01, -0.12).scale.x = 0.25; }
  }
  zlacz(g); return g;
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
  if (!szablony.has(rodzaj)) { const M = materialy(o, { value: 0 }); for (const k in M) M[k].name = k; M.cialo.userData.glowny = o.zbroja === 'naga'; szablony.set(rodzaj, zbuduj(o, M)); }
  const wzor = szablony.get(rodzaj), g = wzor.clone(true), M = materialy(o, krew), szkielet = new THREE.Skeleton(kosciGrupy(g), wzor.userData.odwrotne), BEZ = new THREE.Matrix4(); g.traverse((q) => { if (q.isMesh) q.material = M[q.material.name]; if (q.isSkinnedMesh) q.bind(szkielet, BEZ); }); g.scale.setScalar(wys / 1.85);
  const p = { grupa: g, scena, krew, M, bron: null, typ: null, faza: los() * 6, chod: 0, czas: los() * 9, sprezyny: [], tkaniny: [], uciete: new Set(), gruby: o.gruby ?? 1, poz: V(), vx: 0, vz: 0, ax: 0, az: 0, ob: 0 };
  for (const n of STAWY) p[n] = g.getObjectByName(n) ?? null;
  const spr = (nazwa, k, c, sila, os = 'x', baza) => { const q = g.getObjectByName(nazwa); if (q) p.sprezyny.push({ q, k, c, sila, os, a: 0, v: 0, baza }); };
  for (let i = 0; i < 4; i++) { spr(`folda${i}`, 190 - i * 25, 9, 0.35 + i * 0.3); for (const n of ['P', 'L']) spr(`naram${n}${i}`, 260, 11, 0.8 + i * 0.35, 'z', { ramie: 'ramie' + n, ile: [0.22, 0.42, 0.62, 0.8][i] }); }
  for (const n of ['P', 'L']) spr('taszka' + n, 120, 7, 1.7, 'x', { noga: 'noga' + n }); spr('przylbica', 300, 9, 0.55); spr('kolczan', 150, 7, 0.9);
  // Zbiry dostają poobijaną tarczę ze skanu, rycerze i bossowie zachowują herby.
  if (p.tarcza && (o.matowa || rodzaj === 'tarczownik')) { const t = p.tarcza, mm = []; p.tarczaMat = mm; for (const n of ['tarcza', 'tarczaOkucie']) gdySkan(n, (q) => { if (n === 'tarcza') t.clear(); const k = dodaj(t, q.geo, zKrwia(q.mat.clone(), krew)); k.castShadow = k.receiveShadow = true; mm.push(k.material); }); }
  p.usun = () => { g.removeFromParent(); szkielet.dispose(); for (const t of p.tkaniny) t.usun(); for (const k in M) M[k].dispose(); for (const q of p.tarczaMat ?? []) q.dispose(); p.bron?.traverse((q) => { if (q.isMesh && q.material.userData.wlasny) q.material.dispose(); }); };
  scena.add(g); g.updateMatrixWorld(true); const gr = o.gruby ?? 1;
  if (o.zbroja !== 'naga') for (const z of [1, -1]) p.tkaniny.push(new Tkanina(scena, M.tkanina, p.cialo, 0.25 * gr, 0.44, 4, 6, -0.03, z * (o.zbroja === 'plytowa' ? 0.175 : 0.158) * gr, 0.25)); else for (const z of [1, -1]) p.tkaniny.push(new Tkanina(scena, M.tkanina, p.cialo, 0.3 * gr, 0.5, 4, 6, -0.01, z * 0.15 * gr, 0.2));
  if (o.plaszcz) p.tkaniny.push(new Tkanina(scena, M.tkanina, p.tulow, o.plaszcz[0] * 0.76 * gr, o.plaszcz[1], 9, 11, 0.47, -0.19 * gr, 0.75));
  return p;
}
export function trzymaj(p, typ) {
  if (p.typ === typ) return; p.bron?.removeFromParent(); p.typ = typ; p.bron = null; const dlon = typ === 'luk' ? 'dlonL' : 'dlonP';
  if (typ && typ !== 'piesc' && !p.uciete.has(dlon)) { p.bron = modelBroni(typ); p.krewBroni = { value: 0 }; p.bron.userData.naZmiane = () => p.bron.traverse((q) => { if (q.isMesh && !q.material.userData.wlasny) { q.material = zKrwia(q.material.clone(), p.krewBroni); q.material.userData.wlasny = true; } }); p[dlon].add(p.bron); p.bron.userData.naZmiane(); if (typ === 'luk') p.bron.rotation.x = PI / 2; }
  if (p.tarcza) p.tarcza.visible = typ !== 'luk';
}
const ZALEZNE = { glowa: ['glowa'], ramieP: ['ramieP', 'lokiecP', 'dlonP'], ramieL: ['ramieL', 'lokiecL', 'dlonL'], lokiecP: ['lokiecP', 'dlonP'], lokiecL: ['lokiecL', 'dlonL'], kolanoP: ['kolanoP', 'stopaP'], kolanoL: ['kolanoL', 'stopaL'] };
// Odrywa część ciała; zwraca ją i miejsce rany, z którego ma tryskać krew.
export function odetnij(p, czesc) {
  if (!ZALEZNE[czesc] || p.uciete.has(czesc)) return null;
  const q = p[czesc], rodzic = q.parent, r = { glowa: 0.055, ramieP: 0.055, ramieL: 0.055, lokiecP: 0.043, lokiecL: 0.043, kolanoP: 0.052, kolanoL: 0.052 }[czesc], kik = (d) => { const k = new THREE.Group(); const m = dodaj(k, kula(r, 18, 10), KREW); m.scale.y = 0.35; for (let i = 0; i < 7; i++) dodaj(k, kula(r * 0.3, 8, 6), KREW, cos(i * 0.9) * r * 0.6, d * r * 0.25, sin(i * 0.9) * r * 0.6); dodaj(k, walec(r * 0.26, r * 0.26, 0.05, 10), KOSC, 0, d * 0.02, 0); return k; };
  const rana = kik(czesc === 'glowa' ? 1 : -1); rana.position.copy(q.position); if (czesc === 'glowa') rana.position.y += 0.02; rodzic.add(rana);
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
  const c = { tx: 0.07 * k * wst + 0.03, ty: s * 0.13 * k, tz: cos(p.faza) * 0.025 * k, rPx: -0.32 + s * 0.42 * k + odd * 0.02, rPz: -0.16, rPy: 0, rLy: 0.1, lP: -0.95 + abs(s) * -0.15 * k, rLx: p.typ === 'luk' ? -0.5 : -0.42 - s * 0.3 * k + odd * 0.015, rLz: 0.17, lL: p.typ === 'luk' ? -0.5 : -1.2, dP: 0.25, gx: -0.02 };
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
  p.biodra = lerp(p.biodra ?? 0, p.wLuku ? -0.55 : max(-1, min(1, skr)) * 0.75 * bieg, min(1, dt * 9)); c.ty -= p.biodra;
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
  const mlyn = anim === 'mlyn', obr = mlyn ? gladko((a.t - 0.5) / (a.obrotow > 1 ? 1.25 : 0.95)) * PI * 2 * (a.obrotow ?? 1) : 0, cel = 0.95 - 0.06 * k * (1 - bieg) - 0.017 * bieg - (a.rodzaj === 'blok' ? 0.08 : 0) - (anim ? 0.065 + max(0, c.tx) * 0.1 : 0) - (p.obnizenie ?? 0) + odd * 0.003;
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
  kl(p.tulow, 0.36, 0, 0.19); kl(p.tulow, 0.16, 0, 0.17); kl(p.cialo, -0.05, 0, 0.175); kl(p.cialo, -0.17, 0, 0.195); for (const n of ['P', 'L']) { kl(p['noga' + n], -0.14, 0, 0.125); kl(p['noga' + n], -0.3, 0, 0.105); kl(p['kolano' + n], -0.02, 0, 0.095); kl(p['kolano' + n], -0.2, 0, 0.085); }
  for (const t of p.tkaniny) t.krok(dt, kule, p.czas);
}
