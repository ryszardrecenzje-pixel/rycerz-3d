// Arena: mur z łukami, trybuny z tłumem, arkady, ognie, chorągwie, zamek i góry w tle.
import * as THREE from 'three';
import { ARENA, FILARY, BRAMY } from './dane.js';
import { los, st, tekstura, dodaj, grupa, walec, kula, pudlo, ZELAZO, CZERN } from './bronie.js';
import { upiecz, material, SZUM_GLSL } from './grafika.js';
import { gdySkan } from './skany.js';
import { scalGeo } from './postac.js';
import { postawDzielnice } from './dekoracje.js';
import { ZAPADNIE, zapadniaW } from './swiat.js';
const { PI, sin, cos, floor, hypot } = Math, CZAS = { value: 0 }, ZAPAL = { value: 0 }, OGNIE = { value: 1 };
export const macierz = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));
export function wiele(scena, geo, mat, macierze, cien = true) { const m = new THREE.InstancedMesh(geo, mat, macierze.length); macierze.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = cien; m.receiveShadow = true; m.frustumCulled = false; scena.add(m); return m; }
// Pudełko z UV w metrach, żeby cegły miały wszędzie tę samą wielkość.
export function blok(x, y, z, m = 0.5) { const g = pudlo(x, y, z), u = g.attributes.uv, n = g.attributes.normal; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? z : x) * m, u.getY(i) * (Math.abs(n.getY(i)) > 0.5 ? z : y) * m); return g; }
const obrec = (r, h, n = 128) => new THREE.CylinderGeometry(r, r, h, n, 1, true);

export function zbudujArene(scena, rysownik) {
  const ROZ = ARENA / 22; // tekstury dobrano dla promienia 22 m
  const T = Object.fromEntries([['piasek', 2.1], ['mur', 1.6], ['drewno', 1.1], ['dachowka', 1.5]].map(([n, q]) => [n, upiecz(rysownik, n, 2048, q)])), ruchome = { swiatla: [] };
  const D = THREE.DoubleSide, piasek = material(T.piasek, 11 * ROZ, 11 * ROZ, { grunt: true, doly: ZAPADNIE, skan: 'piasek', barwa: [1.35, 1.12, 0.86] }), mur = (x, y, o) => material(T.mur, x, y, { skan: 'mur', barwa: [1.3, 1.38, 1.45], ...o }), murB = mur(1, 1), deski = material(T.drewno, 1, 1, { skan: 'drewno', barwa: [0.95, 0.74, 0.55] }), dach = material(T.dachowka, 14, 2, { side: D, skan: 'dachowka' });
  const bezCienia = (m) => { m.castShadow = false; return m; };
  bezCienia(dodaj(scena, new THREE.CircleGeometry(ARENA + 0.6, 96), piasek, 0, 0, 0, -PI / 2));
  bezCienia(dodaj(scena, new THREE.RingGeometry(ARENA + 14, 900, 64, 1), st({ color: '#4d5a30', roughness: 1 }), 0, -0.4, 0, -PI / 2));
  // Mur areny: cokół, łuki między pilastrami, gzyms
  const N = Math.round(12 * ROZ) * 4, R = ARENA + 0.45, wBramie = (k) => BRAMY.some((b) => Math.abs(Math.atan2(sin(k - Math.atan2(b.x, b.z)), cos(k - Math.atan2(b.x, b.z)))) < 0.13 / ROZ);
  dodaj(scena, obrec(R + 0.25, 3.5), mur(36 * ROZ, 1.75, { side: D }), 0, 1.75);
  const luk = new THREE.Shape(); luk.moveTo(-1.45, 0); luk.lineTo(-1.45, 3.05); luk.lineTo(1.45, 3.05); luk.lineTo(1.45, 0); luk.lineTo(0.95, 0); luk.lineTo(0.95, 1.7); luk.absarc(0, 1.7, 0.95, 0, PI, false); luk.lineTo(-0.95, 0);
  const gLuk = new THREE.ExtrudeGeometry(luk, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 16 }), uw = gLuk.attributes.uv; for (let i = 0; i < uw.count; i++) uw.setXY(i, uw.getX(i) * 0.5, uw.getY(i) * 0.5);
  const kat = (i) => (i / N) * PI * 2 + PI / N, naMurze = (r, y = 0, f = () => true) => Array.from({ length: N }, (_, i) => kat(i)).filter((k) => !wBramie(k) && f(k)).map((k) => macierz(sin(k) * r, y, cos(k) * r, k + PI));
  wiele(scena, gLuk, murB, naMurze(R + 0.2)); wiele(scena, blok(0.42, 3.3, 0.42), murB, Array.from({ length: N }, (_, i) => (i / N) * PI * 2).filter((k) => !wBramie(k)).map((k) => macierz(sin(k) * (R + 0.05), 1.65, cos(k) * (R + 0.05), k)));
  wiele(scena, blok(3.02, 0.34, 0.7), murB, Array.from({ length: N }, (_, i) => { const k = kat(i); return macierz(sin(k) * (R + 0.15), 3.32, cos(k) * (R + 0.15), k); })); wiele(scena, blok(1.1, 0.55, 0.42), murB, Array.from({ length: N * 2 }, (_, i) => { const k = (i / N / 2) * PI * 2; return macierz(sin(k) * (R + 0.25), 3.72, cos(k) * (R + 0.25), k); }));
  // Trybuny
  const RZ = 7, stopnie = mur(48 * ROZ, 0.5, { side: D }), siedz = mur(70, 1, { side: D });
  for (let i = 0; i < RZ; i++) { const r = ARENA + 1.3 + i * 1.35, y = 3.3 + i * 0.82; const p = bezCienia(dodaj(scena, new THREE.RingGeometry(r - 0.5, r + 0.9, 128), siedz, 0, y, 0, -PI / 2)); const uv = p.geometry.attributes.uv, ps = p.geometry.attributes.position; for (let j = 0; j < uv.count; j++) uv.setXY(j, ps.getX(j) / 70 * 0.5, ps.getY(j) * 0.5); bezCienia(dodaj(scena, obrec(r + 0.88, 0.82), stopnie, 0, y + 0.41)); }
  const widownia = tlum(scena, RZ);
  // Arkady i dach nad trybunami
  const rA = ARENA + 1.3 + RZ * 1.35 + 0.5, yA = 3.3 + RZ * 0.82; bezCienia(dodaj(scena, new THREE.RingGeometry(rA - 1, rA + 4, 96), siedz, 0, yA, 0, -PI / 2)); bezCienia(dodaj(scena, obrec(rA + 3.4, 6), mur(70 * ROZ, 3, { side: D }), 0, yA + 3));
  const A = Math.round((rA * PI * 2) / 3.4); const kol = scalGeo([{ g: walec(0.27, 0.32, 3.4, 16), m: macierz(0, 1.9, 0) }, { g: blok(0.85, 0.22, 0.85), m: macierz(0, 0.11, 0) }, { g: blok(0.85, 0.25, 0.85), m: macierz(0, 3.7, 0) }]);
  wiele(scena, kol, murB, Array.from({ length: A }, (_, i) => { const k = (i / A) * PI * 2; return macierz(sin(k) * rA, yA, cos(k) * rA, k); }), false); wiele(scena, blok(3.62, 0.7, 0.75), murB, Array.from({ length: A }, (_, i) => { const k = ((i + 0.5) / A) * PI * 2; return macierz(sin(k) * rA, yA + 4.15, cos(k) * rA, k); }), false);
  bezCienia(dodaj(scena, new THREE.CylinderGeometry(rA + 4.2, rA - 0.9, 2.5, 96, 1, true), dach, 0, yA + 5.6));
  // Filary z pochodniami
  const OG = []; const wm = (a, b, h) => { const g = walec(a, b, h, 28), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * h * 0.5); return g; }; // kamień w stałej skali
  const filar = scalGeo([{ g: wm(0.84, 0.9, 5.2), m: macierz(0, 2.9, 0) }, { g: wm(1.02, 1.12, 0.34), m: macierz(0, 0.17, 0) }, { g: wm(0.92, 1.02, 0.22), m: macierz(0, 0.45, 0) }, { g: wm(1.05, 0.86, 0.3), m: macierz(0, 5.4, 0) }, { g: blok(2.15, 0.3, 2.15), m: macierz(0, 5.68, 0) }]);
  wiele(scena, filar, murB, FILARY.map((f) => macierz(f.x, 0, f.z, los() * 3)));
  for (const f of FILARY) { const d = hypot(f.x, f.z), n = [-f.x / d, -f.z / d], x = f.x + n[0] * 1.12, q = f.z + n[1] * 1.12, g = grupa(scena, x, 2.6, q); dodaj(g, walec(0.045, 0.03, 0.75), deski); dodaj(g, walec(0.1, 0.05, 0.16), ZELAZO, 0, 0.38); dodaj(g, new THREE.TorusGeometry(0.09, 0.014, 6, 14), ZELAZO, 0, 0.42, 0, PI / 2); OG.push([x, 3.02, q, 0.85]); swiatlo(scena, ruchome, x + n[0] * 0.2, 3.3, q + n[1] * 0.2, 26, 13); for (let i = 0; i < 2; i++) dodaj(scena, kula(0.1 + los() * 0.14, 7, 5), murB, f.x + (los() - 0.5) * 2.8, 0.04, f.z + (los() - 0.5) * 2.8); }
  // Bramy: wieże, krata, kosze z ogniem
  const stozek = material(T.dachowka, 5, 3, { skan: 'dachowka' });
  const BR = (ARENA + 0.05) / (ARENA - 1);
  for (const b of BRAMY) {
    const g = grupa(scena, b.x * BR, 0, b.z * BR); g.lookAt(0, 0, 0);
    for (const x of [-2.1, 2.1]) { dodaj(g, blok(0.95, 5, 1.5), murB, x, 2.5, 0); dodaj(g, walec(1.05, 1.18, 10, 24), mur(4, 5), x * 1.35, 5, -1.3); dodaj(g, walec(1.3, 1.08, 0.6, 24), mur(4, 0.4), x * 1.35, 10.1, -1.3); dodaj(g, new THREE.ConeGeometry(1.55, 3.2, 24), stozek, x * 1.35, 12, -1.3); for (let i = 0; i < 8; i++) dodaj(g, blok(0.34, 0.5, 0.26), murB, x * 1.35 + sin(i * 0.785) * 1.18, 10.6, -1.3 + cos(i * 0.785) * 1.18, 0, i * 0.785); for (const y of [4, 7]) dodaj(g, pudlo(0.16, 0.75, 0.1), CZERN, x * 1.35, y, -0.16); }
    dodaj(g, blok(5.2, 1.1, 1.5), murB, 0, 4.7, 0); for (let i = 0; i < 9; i++) { const a = (i / 8) * PI; dodaj(g, blok(0.5, 0.72, 0.5), murB, cos(a) * 1.72, 2.5 + sin(a) * 1.62, 0.62, 0, 0, a - PI / 2); } dodaj(g, pudlo(3.2, 4.4, 0.1), CZERN, 0, 2.1, -0.85); gdySkan('drzwi', (q) => dodaj(g, q.geo, q.mat, 0, 0, -0.6));
    for (let i = -3; i <= 3; i++) { dodaj(g, walec(0.045, 0.045, 1.9, 8), ZELAZO, i * 0.46, 3.35, 0.1); dodaj(g, new THREE.ConeGeometry(0.07, 0.2, 6), ZELAZO, i * 0.46, 2.32, 0.1, PI); } for (let i = 0; i < 3; i++) dodaj(g, pudlo(3, 0.09, 0.06), ZELAZO, 0, 2.75 + i * 0.55, 0.1);
    for (const x of [-3.35, 3.35]) { const k = grupa(g, x, 0, 0.75); for (let i = 0; i < 3; i++) dodaj(k, walec(0.03, 0.03, 1.35, 6), ZELAZO, sin(i * 2.09) * 0.24, 0.62, cos(i * 2.09) * 0.24, cos(i * 2.09) * -0.25, 0, sin(i * 2.09) * 0.25); dodaj(k, new THREE.CylinderGeometry(0.36, 0.2, 0.28, 12, 1, true), st({ color: '#3a3b3f', metalness: 0.9, roughness: 0.55, side: D }), 0, 1.3); for (let i = 0; i < 5; i++) dodaj(k, walec(0.045, 0.045, 0.5, 6), deski, (los() - 0.5) * 0.25, 1.38, (los() - 0.5) * 0.25, los() * 3, 0, 1.3); k.updateWorldMatrix(true, false); const v = new THREE.Vector3(0, 1.42, 0).applyMatrix4(k.matrixWorld); OG.push([v.x, v.y, v.z, 1.35]); }
  }
  for (let i = 0; i < 24; i++) { const k = ((i + 0.5) / 24) * PI * 2; OG.push([sin(k) * (rA - 0.6), yA + 2.3, cos(k) * (rA - 0.6), 0.9]); }
  const pulapki = postawDzielnice(scena, { piasek: T.piasek, murB, deski, OG, cegla: T.mur }), ogG = ogien(scena, OG), plomien = (i, q) => { ogG.setW(i, q); ogG.needsUpdate = true; }; ruchome.pulapki = (s, dt, t) => { pulapki(s, dt, t, plomien); widownia(s.gracz.x, s.gracz.z); }; ruchome.zrodla = OG;
  // Chorągwie falujące w shaderze
  const herby = [['#173a86', '#e0b04c'], ['#8a1712', '#eadfc4'], ['#1f4a2c', '#d9a83e']].map(([a, b], n) => { const m = st({ side: D, roughness: 0.92, map: tekstura(256, 512, (c) => { c.fillStyle = a; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 7000; i++) { c.fillStyle = i % 2 ? '#0002' : '#fff1'; c.fillRect(los() * 256, los() * 512, 1, 8); } c.fillStyle = c.strokeStyle = b; c.lineWidth = 10; c.strokeRect(10, 10, 236, 492); c.save(); c.translate(128, 215); if (n === 0) { c.fillRect(-14, -140, 28, 280); c.fillRect(-80, -60, 160, 28); } else if (n === 1) { for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, -20); c.quadraticCurveTo(44, -70, 0, -120); c.quadraticCurveTo(-44, -70, 0, -20); c.fill(); } } else { c.beginPath(); c.moveTo(-85, 60); c.lineTo(-95, -60); c.lineTo(-45, -10); c.lineTo(0, -90); c.lineTo(45, -10); c.lineTo(95, -60); c.lineTo(85, 60); c.fill(); } c.restore(); }) }); falowanie(m); return m; });
  for (let i = 0; i < 40; i++) { const k = ((i + 0.5) * PI) / 20; if (wBramie(k)) continue; const g = grupa(scena, sin(k) * (R - 0.02), 3.35, cos(k) * (R - 0.02)); g.lookAt(0, 3.35, 0); bezCienia(dodaj(g, new THREE.PlaneGeometry(1.05, 2.3, 8, 16), herby[i % 3], 0, -1.2, 0.36)); dodaj(g, walec(0.03, 0.03, 1.3, 8), deski, 0, -0.05, 0.36, 0, 0, PI / 2); }
  for (const b of BRAMY) for (const x of [-1, 1]) { const k = Math.atan2(b.x, b.z) + x * 0.125 / ROZ, g = grupa(scena, sin(k) * (R + 1.6), 12.8, cos(k) * (R + 1.6)); dodaj(g, walec(0.04, 0.05, 3, 6), deski); const f = dodaj(g, new THREE.PlaneGeometry(2.4, 1, 14, 6), herby[1], 1.2, 0.9, 0); f.castShadow = false; }
  // Drobiazgi pod murem: stojaki, beczułki, siano, kamienie, trawa
  for (let i = 0; i < 18; i++) { const k = i * 0.349 + 0.17; if (wBramie(k)) continue; const g = grupa(scena, sin(k) * (ARENA - 0.25), 0, cos(k) * (ARENA - 0.25)); g.lookAt(0, 0, 0); if (i % 2) { for (const x of [-0.7, 0.7]) dodaj(g, pudlo(0.08, 1.2, 0.08), deski, x, 0.6, 0); for (const y of [0.45, 1.05]) dodaj(g, pudlo(1.55, 0.07, 0.07), deski, 0, y, 0.03); for (let j = 0; j < 4; j++) { dodaj(g, walec(0.017, 0.017, 2.1, 6), deski, -0.5 + j * 0.33, 1.02, 0.12, -0.09); dodaj(g, new THREE.ConeGeometry(0.035, 0.24, 6), ZELAZO, -0.5 + j * 0.33, 2.16, 0.02, -0.09); } } else { dodaj(g, walec(0.34, 0.34, 0.9, 16), deski, -0.4, 0.45, 0); for (const y of [0.18, 0.72]) dodaj(g, new THREE.TorusGeometry(0.345, 0.018, 6, 24), ZELAZO, -0.4, y, 0, PI / 2); dodaj(g, pudlo(0.75, 0.6, 0.55), deski, 0.5, 0.3, 0, 0, 0.3); } }
  const roz = (n, r0, r1) => Array.from({ length: n }, () => { const k = los() * PI * 2, r = r0 + (r1 - r0) * los() ** 0.6; return [sin(k) * r, cos(k) * r]; }).filter(([x, z]) => !zapadniaW(x, z, 0.2));
  wiele(scena, new THREE.IcosahedronGeometry(0.06, 1), murB, roz(1000, 3, ARENA - 0.1).map(([x, z]) => { const q = 0.25 + los() ** 3 * 2.2; return macierz(x, 0.005, z, los() * 6, q, q * 0.6, q * 1.3); }));
  const zdzb = new THREE.PlaneGeometry(0.018, 0.3, 1, 3).translate(0, 0.14, 0), kepa = scalGeo(Array.from({ length: 11 }, () => ({ g: zdzb, m: macierz((los() - 0.5) * 0.14, 0, (los() - 0.5) * 0.14, los() * 6, 1, 0.5 + los() * 0.9, 1, (los() - 0.5) * 0.9) }))), tr = st({ color: '#8c8043', roughness: 1, side: D }); falowanie(tr, 0.05); wiele(scena, kepa, tr, roz(620, ARENA - 9, ARENA - 0.1).map(([x, z]) => macierz(x, 0, z, los() * 6, 1.1, 0.7 + los(), 1.1)), false);
  wiele(scena, pudlo(0.006, 0.004, 0.2), st({ color: '#b99a55', roughness: 1 }), roz(1800, 2, ARENA - 0.1).map(([x, z]) => macierz(x, 0.006, z, los() * 6, 1, 1, 0.5 + los())), false);
  // Zamek, góry i las w oddali
  const zam = grupa(scena, 62, 0, -165), kz = mur(7, 9); for (const [x, q, r, h] of [[-34, 0, 7, 44], [34, 0, 7, 44], [-17, -22, 8, 60], [20, -20, 9, 74], [0, 8, 5, 34]]) { bezCienia(dodaj(zam, walec(r, r * 1.08, h, 24), kz, x, h / 2, q)); bezCienia(dodaj(zam, walec(r * 1.18, r, 3, 24), kz, x, h, q)); bezCienia(dodaj(zam, new THREE.ConeGeometry(r * 1.3, r * 2.8, 24), stozek, x, h + 1.5 + r * 1.4, q)); } bezCienia(dodaj(zam, blok(70, 26, 6, 0.12), murB, 0, 13, 0)); bezCienia(dodaj(zam, blok(38, 42, 24, 0.12), murB, 0, 21, -18)); for (let i = -11; i <= 11; i++) bezCienia(dodaj(zam, blok(2, 3, 6.4, 0.2), murB, i * 3.1, 27, 0));
  for (const [r, h, kl, sk] of [[330, 85, '#3d4a3a', 5], [560, 210, '#59606e', 9]]) { const g = new THREE.CylinderGeometry(r, r * 1.1, 1, 256, 10, true), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const k = Math.atan2(a.getX(i), a.getZ(i)), t = a.getY(i) + 0.5; let w = 0, am = 1; for (let o = 0; o < 6; o++) { w += Math.abs(sin(k * sk * 1.7 ** o * 1 + o * 1.7) * cos(k * (sk + 2) * 1.6 ** o + o)) * am; am *= 0.52; } const nr = r * (1.35 - 0.35 * (1 - t)) + sin(k * 40 + t * 9) * 7 * t; a.setXYZ(i, sin(k) * nr, t * h * (0.28 + w * 0.5) - 6, cos(k) * nr); } g.computeVertexNormals(); bezCienia(dodaj(scena, g, st({ color: kl, roughness: 1, side: D, flatShading: h > 100 }))); }

  scalNieruchome(scena);
  ruchome.krok = (t, zapal, moc) => { CZAS.value = t; ZAPAL.value += (zapal - ZAPAL.value) * 0.06; OGNIE.value = moc; for (const [l, f, i] of ruchome.swiatla) l.intensity = i * moc * (0.9 + sin(t * 11 + f) * 0.09 + sin(t * 23 + f * 2) * 0.07 + sin(t * 5 + f) * 0.06); };
  for (const n of ['mur', 'drewno', 'dachowka']) gdySkan(n, () => T[n].zwolnij()); // po podmianie wzór tylko zajmuje pamięć karty
  ruchome.deski = deski; return ruchome;
}
// Nieruchome siatki o tym samym materiale stają się jedną: mniej pracy dla procesora i karty.
function scalNieruchome(scena) {
  scena.updateMatrixWorld(true); const wg = new Map();
  scena.traverse((m) => { if (!m.isMesh || m.isInstancedMesh || m.userData.ruchoma || m.material.isShaderMaterial || m.material.userData.falujaca) return; const k = m.material.uuid + m.castShadow; if (!wg.has(k)) wg.set(k, []); wg.get(k).push(m); });
  for (const l of wg.values()) { if (l.length < 2) continue; const m = new THREE.Mesh(scalGeo(l.map((q) => ({ g: q.geometry, m: q.matrixWorld }))), l[0].material); m.castShadow = l[0].castShadow; m.receiveShadow = true; for (const q of l) q.removeFromParent(); scena.add(m); }
}
function swiatlo(scena, ruchome, x, y, z, moc, zasieg) { const l = new THREE.PointLight('#ff9d58', moc, zasieg, 1.7); l.position.set(x, y, z); scena.add(l); ruchome.swiatla.push([l, los() * 9, moc]); }
function falowanie(m, sila = 0.16) { m.userData.falujaca = true;
  m.onBeforeCompile = (s) => { s.uniforms.czas = CZAS; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float czas;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vec4 ko = modelMatrix * vec4(1.,2.,3.,1.);
    #ifdef USE_INSTANCING
      ko.xz += instanceMatrix[3].xz; float od = position.y;
    #else
      float od = 1. - uv.y;
    #endif
    transformed.z += (sin(czas * 2.3 + od * 5. + ko.x + ko.z * 1.7) + sin(czas * 3.9 + uv.x * 4. + od * 8. + ko.x) * .4) * ${sila.toFixed(3)} * od;`); }; m.customProgramCacheKey = () => 'fala' + sila;
}
// Płomienie: jedna siatka tablic zwróconych do kamery, kształt liczony z szumu.
function ogien(scena, zrodla) {
  const g = new THREE.InstancedBufferGeometry(); g.index = null; const p = new THREE.PlaneGeometry(1, 1); g.setIndex(p.index); g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); g.setAttribute('gdzie', new THREE.InstancedBufferAttribute(new Float32Array(zrodla.flat()), 4)); g.instanceCount = zrodla.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { czas: CZAS, moc: OGNIE }, vertexShader: 'attribute vec4 gdzie; varying vec2 u; varying float f; void main(){ u = uv; f = gdzie.x * 3.1 + gdzie.z; vec3 r = vec3(viewMatrix[0][0], 0., viewMatrix[2][0]); vec3 q = gdzie.xyz + normalize(r) * position.x * gdzie.w * .95 + vec3(0., (position.y + .42) * gdzie.w * 1.35, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }',
    fragmentShader: `precision highp float; varying vec2 u; varying float f; uniform float czas, moc; ${SZUM_GLSL} void main(){ vec2 p = u; float n = fbm(vec2(p.x * 2.6 + f, p.y * 2.1 - czas * 1.9 + f)) - .5; p.x += n * .5 * p.y; float x = abs(p.x - .5) * 2., w = mix(.44, .02, pow(p.y, .8)) * smoothstep(0., .13, p.y); float a = smoothstep(w, w * .15, x + (fbm(vec2(p.x * 5., p.y * 4. - czas * 2.8) + f) - .42) * .38) * smoothstep(1., .5, p.y); vec3 c = mix(vec3(2.6,.42,.05), vec3(5.5,2.9,.85), smoothstep(.25, .95, a) * (1.15 - p.y)); gl_FragColor = vec4(c * a * (1.5 + moc * .5) + vec3(1.,.36,.09) * .16 * moc * smoothstep(.5, 0., length((u - vec2(.5,.4)))), a); }` })); m.frustumCulled = false; m.renderOrder = 3; scena.add(m); return g.attributes.gdzie;
}
// Tłum: sylwetki siedzące na ławach, w zapale wstają i wyrzucają ręce. Wszystko w shaderze.
function tlum(scena, rzedy) {
  // f: gęstość siatki. Dalekie sylwetki mają ułamek trójkątów.
  const sylwetka = (f) => { const S = (n) => Math.max(3, Math.round(n * f)), cz = [], d = (g, rola, m) => { const n = g.attributes.position.count; cz.push({ g, m, rola, n }); };
  d(new THREE.CapsuleGeometry(0.17, 0.26, f < 1 ? 1 : 2, S(7)), 0, macierz(0, 0.38, 0, 0, 1.12, 1, 0.78)); d(new THREE.CapsuleGeometry(0.1, 0.25, f < 1 ? 1 : 2, S(6)), 0, macierz(0, 0.56, 0, 0, 1, 1, 0.9, 0, PI / 2)); d(walec(0.05, 0.06, 0.12, S(5)), 1, macierz(0, 0.72, 0)); d(kula(0.098, S(8), S(6)), 1, macierz(0, 0.85, 0.01, 0, 0.88, 1.15, 1)); if (f === 1) d(kula(0.022, 5, 4), 1, macierz(0, 0.84, 0.11)); d(new THREE.SphereGeometry(0.108, S(8), S(5), 0, 7, 0, 1.75), 2, macierz(0, 0.87, -0.012, 0, 0.95, 1.12, 1.02, -0.35));
  for (const x of [-1, 1]) { d(new THREE.CapsuleGeometry(0.075, 0.3, 1, S(5)), 3, macierz(x * 0.1, 0.12, 0.2, 0, 1, 1, 1, PI / 2)); d(new THREE.CapsuleGeometry(0.055, 0.3, 1, S(4)), 3, macierz(x * 0.1, -0.1, 0.38)); d(new THREE.CapsuleGeometry(0.052, 0.22, 1, S(5)), 4 + (x > 0), macierz(x * 0.24, 0.44, 0.02)); d(new THREE.CapsuleGeometry(0.04, 0.2, 1, S(5)), 4 + (x > 0), macierz(x * 0.23, 0.26, 0.12, 0, 1, 1, 1, -1)); d(kula(0.045, S(5), S(4)), 6 + (x > 0), macierz(x * 0.23, 0.21, 0.24)); }
  const wzor = scalGeo(cz.map(({ g: q, m }) => ({ g: q, m }))), rola = []; for (const c of cz) for (let i = 0; i < c.n; i++) rola.push(c.rola); wzor.setAttribute('rola', new THREE.Float32BufferAttribute(rola, 1)); return wzor; }, bliska = sylwetka(1), daleka = sylwetka(0.55), lod = [];
  const BK = (ARENA + 0.7) / (ARENA - 1), wszyscy = []; for (let r = 0; r < rzedy; r++) { const R = ARENA + 1.35 + r * 1.35, n = floor((R * PI * 2) / 0.7); for (let i = 0; i < n; i++) if (los() < 0.86) { const k = ((i + (los() - 0.5) * 0.35) / n) * PI * 2; if (r < 3 && BRAMY.some((b) => hypot(b.x * BK - sin(k) * R, b.z * BK - cos(k) * R) < 3.6)) continue; wszyscy.push([sin(k) * R, 3.72 + r * 0.82, cos(k) * R, k + PI + (los() - 0.5) * 0.4, 0.92 + los() * 0.2]); } }
  // Widownia w 16 wycinkach: karta rysuje tylko te, na które patrzy kamera.
  const mat = st({ roughness: 0.95 }), wycinki = Map.groupBy(wszyscy, ([x, , z]) => floor((Math.atan2(x, z) / PI + 1) * 7.999));
  for (const l of wycinki.values()) {
    const g = bliska.clone(), m = wiele(scena, g, mat, l.map(([x, y, z, k, q]) => macierz(x, y, z, k, q, q, q)), false), kol = new THREE.Color(), dod = new Float32Array(l.length * 3); l.forEach((_, i) => { m.setColorAt(i, kol.set(['#7a2018', '#24427a', '#94702f', '#3f5230', '#5f4d3a', '#8b8069', '#4b274a', '#2c2a2e', '#a08b5e', '#64331a'][floor(los() * 10)]).multiplyScalar(0.55 + los() * 0.6)); dod.set([los() * 6.28, los(), los()], i * 3); }); g.setAttribute('dod', new THREE.InstancedBufferAttribute(dod, 3)); m.frustumCulled = true;
    const gd = daleka.clone(); gd.setAttribute('dod', g.attributes.dod); const md = new THREE.InstancedMesh(gd, mat, l.length); Object.assign(md, { instanceMatrix: m.instanceMatrix, instanceColor: m.instanceColor, receiveShadow: true, visible: false }); scena.add(md);
    const sr = l.reduce((q, [x, , z]) => [q[0] + x / l.length, q[1] + z / l.length], [0, 0]); lod.push((x, z) => { md.visible = !(m.visible = hypot(x - sr[0], z - sr[1]) < 27); });
  }
  mat.onBeforeCompile = (s) => { s.uniforms.czas = CZAS; s.uniforms.zapal = ZAPAL;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rola; attribute vec3 dod; uniform float czas, zapal; varying float vRola; varying vec3 vDod; mat2 ob(float a){ return mat2(cos(a), sin(a), -sin(a), cos(a)); }')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vRola = rola; vDod = dod; float t = czas * (2.6 + dod.y * 2.) + dod.x, ch = smoothstep(dod.z * .75, dod.z * .75 + .25, zapal + .05 * step(.94, dod.y)), wst = ch * (.8 + .2 * sin(t * 2.6));
        if (rola > 3.5) { float bk = mod(rola, 2.) > .5 ? 1. : -1.; vec3 os = vec3(bk * .22, .58, 0.); vec3 q = transformed - os; q.yz = ob(-(.1 * sin(t * .5) + ch * (2.35 + .45 * sin(t * 3.1 + bk)))) * q.yz; q.xy = ob(bk * -.22 * ch) * q.xy; transformed = q + os; }
        if (rola > 2.5 && rola < 3.5) { transformed.yz = mix(transformed.yz, vec2(transformed.y - max(0., transformed.z - .05) * .9 - .02, transformed.z * .35), wst); }
        transformed.x += sin(t * .45 + dod.y * 9.) * .035 * max(0., transformed.y); transformed.y += wst * .3 + abs(sin(t * 2.4)) * ch * .12;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRola; varying vec3 vDod;').replace('#include <color_fragment>', `vec3 sk = mix(vec3(.55,.31,.2), vec3(.3,.16,.09), vDod.z * vDod.z), wl = mix(vec3(.05,.03,.02), vec3(.3,.17,.07), vDod.y * vDod.y), ub = vColor.rgb;
        diffuseColor.rgb = vRola < .5 ? ub : vRola < 1.5 ? sk : vRola < 2.5 ? (vDod.x > 4.2 ? ub * .7 : wl) : vRola < 3.5 ? ub * .45 : vRola < 5.5 ? ub * .9 : sk;`); };
  return (x, z) => lod.forEach((f) => f(x, z));
}
