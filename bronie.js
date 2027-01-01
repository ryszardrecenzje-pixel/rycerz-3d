// Broń i wspólne narzędzia do budowania modeli.
import * as THREE from 'three';
import { gdySkan } from './skany.js';
import { scal } from './postac.js';
const { PI, sin, cos, floor } = Math;
export const los = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(4242);

// ---------- tekstury ----------
export function tekstura(w, h, rysuj, px = 1, py = 1, kolor = true) {
  const p = document.createElement('canvas'); p.width = w; p.height = h; rysuj(p.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(px, py); t.anisotropy = 8;
  if (kolor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const plamy = (c, w, h, ile, r, kolory, a) => { for (let i = 0; i < ile; i++) { c.globalAlpha = a * los(); c.fillStyle = kolory[i % kolory.length]; c.beginPath(); c.ellipse(los() * w, los() * h, r * (0.3 + los()), r * (0.2 + los() * 0.7), los() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; };
export const mur = (wypukly) => (c, w, h) => {
  c.fillStyle = wypukly ? '#222' : '#4b453d'; c.fillRect(0, 0, w, h); const n = 8, wy = h / n;
  for (let y = 0; y < n; y++) for (let x = -1; x < 5; x++) {
    const sz = w / 4, x0 = x * sz + (y % 2) * sz * 0.5, v = 95 + floor(los() * 45);
    c.fillStyle = wypukly ? `rgb(${v + 80},${v + 80},${v + 80})` : `rgb(${v + 28},${v + 18},${v + 2})`; c.beginPath(); c.roundRect(x0 + 3, y * wy + 3, sz - 6, wy - 6, 7); c.fill();
  }
  plamy(c, w, h, 900, 5, ['#000', '#fff', '#3a3226'], 0.13);
};
export const piasek = (c, w, h) => { c.fillStyle = '#b3935f'; c.fillRect(0, 0, w, h); plamy(c, w, h, 260, 60, ['#8d6f42', '#c9ab76', '#a5834f'], 0.35); plamy(c, w, h, 9000, 1.6, ['#5f4a2c', '#e2c896', '#8a6c41'], 0.6); };
const drewno = (c, w, h) => { c.fillStyle = '#6b4727'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.globalAlpha = 0.25; c.strokeStyle = i % 2 ? '#3c2613' : '#8d6338'; c.beginPath(); const x = los() * w; c.moveTo(x, 0); c.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.6, x + 3, h); c.stroke(); } c.globalAlpha = 1; for (let x = 0; x < w; x += w / 4) { c.fillStyle = '#1d1209'; c.fillRect(x, 0, 3, h); } };

export const st = (o) => new THREE.MeshStandardMaterial(o);
export const DREWNO = st({ map: tekstura(256, 256, drewno), roughness: 0.85 }), SKORA = st({ color: '#5a3a22', roughness: 0.8 }), STAL = st({ color: '#cdd3da', metalness: 0.95, roughness: 0.24 }), ZELAZO = st({ color: '#5b5e63', metalness: 0.85, roughness: 0.5 }), ZLOTO = st({ color: '#d8a843', metalness: 0.95, roughness: 0.3 }), CZERN = st({ color: '#0a0908', roughness: 1 });
gdySkan('kij', (q) => { for (const t of [q.kolor, q.normalne, q.arm]) t.repeat.set(0.3, 1); DREWNO.color.set('#fff').multiplyScalar(2.6); Object.assign(DREWNO, { map: q.kolor, normalMap: q.normalne, roughnessMap: q.arm, roughness: 1, needsUpdate: true }); });
export const DREWNO_JEDNOLITE = st({ color: '#6b4727', roughness: 0.9 });
export const kamien = (px, py) => st({ map: tekstura(512, 512, mur(false), px, py), bumpMap: tekstura(512, 512, mur(true), px, py, false), bumpScale: 2.5, roughness: 0.95 });

export function dodaj(rodzic, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; rodzic.add(m); return m;
}
export const grupa = (rodzic, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); rodzic?.add(g); return g; };
export const walec = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), kula = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b), pudlo = (x, y, z) => new THREE.BoxGeometry(x, y, z), tok = (pkt, n = 20) => new THREE.LatheGeometry(pkt.map(([x, y]) => new THREE.Vector2(x, y)), n);

// ---------- broń: chwyt w punkcie 0, ostrze wzdłuż +z ----------
// Model ze skanu, a dopóki się nie pobierze (albo gdy go nie ma), broń złożona z prostych brył.
export function modelBroni(typ) {
  let g = null;
  gdySkan(typ, (q) => {
    const gotowy = g; if (g) g.clear(); else g = new THREE.Group();
    dodaj(g, q.geo, q.mat); if (typ === 'beczka') znakBeczki(g, 0.428); gotowy?.userData.naZmiane?.();
  });
  return (g ??= zWzoru(typ));
}
// Broń z wielu brył składamy raz, łączymy w jedną siatkę na materiał i dalej tylko klonujemy. Łuk ma ruchomą cięciwę, więc powstaje za każdym razem.
const szablony = new Map();
function zWzoru(typ) {
  if (typ === 'luk') return wzorBroni(typ);
  if (!szablony.has(typ)) { const g = wzorBroni(typ); scal(g); szablony.set(typ, g); }
  return szablony.get(typ).clone(true);
}
function znakBeczki(g, r) { dodaj(g, new THREE.CylinderGeometry(r, r, 0.15, 32, 1, true), st({ color: '#8f1a10', roughness: 0.8 }), 0, 0.5); dodaj(g, walec(0.012, 0.012, 0.22, 6), SKORA, 0.08, 1.05, 0, 0, 0, -0.5); }
function wzorBroni(typ) {
  const g = new THREE.Group();
  if (typ === 'miecz') {
    const k = new THREE.Shape(); k.moveTo(-0.032, 0); k.lineTo(-0.026, 0.82); k.lineTo(0, 0.95); k.lineTo(0.026, 0.82); k.lineTo(0.032, 0);
    const o = new THREE.ExtrudeGeometry(k, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.006, bevelSegments: 1 }); o.rotateX(PI / 2);
    dodaj(g, o, STAL, 0, 0, 0.1); dodaj(g, pudlo(0.008, 0.022, 0.6), ZELAZO, 0, -0.002, 0.42);
    dodaj(g, pudlo(0.26, 0.035, 0.035), ZLOTO, 0, 0, 0.09); for (const x of [-0.13, 0.13]) dodaj(g, kula(0.026), ZLOTO, x, 0, 0.09);
    dodaj(g, walec(0.017, 0.019, 0.2), SKORA, 0, 0, -0.01, PI / 2); dodaj(g, kula(0.035), ZLOTO, 0, 0, -0.13);
  }
  if (typ === 'maczuga') {
    dodaj(g, walec(0.024, 0.02, 0.72), DREWNO, 0, 0, 0.26, PI / 2); dodaj(g, walec(0.028, 0.028, 0.18), SKORA, 0, 0, -0.01, PI / 2); dodaj(g, kula(0.032), ZELAZO, 0, 0, -0.11);
    const gl = grupa(g, 0, 0, 0.68); dodaj(gl, kula(0.1), ZELAZO);
    for (let i = 0; i < 14; i++) { const v = new THREE.Vector3().setFromSphericalCoords(0.12, Math.acos(1 - (2 * (i + 0.5)) / 14), i * 2.4), c = dodaj(gl, new THREE.ConeGeometry(0.022, 0.085, 6), STAL, v.x, v.y, v.z); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); }
  }
  if (typ === 'wlocznia') {
    // Jesionowe drzewce zwężone ku końcom, kuta tuleja z nitami i wąsami, liściasty grot o przekroju rombu.
    dodaj(g, walec(0.0165, 0.021, 1.35, 14), DREWNO, 0, 0, 0.725, PI / 2); dodaj(g, walec(0.021, 0.0165, 0.75, 14), DREWNO, 0, 0, -0.325, PI / 2);
    dodaj(g, walec(0.0245, 0.0245, 0.34), SKORA, 0, 0, 0, PI / 2); for (let i = 0; i < 9; i++) dodaj(g, new THREE.TorusGeometry(0.0245, 0.0035, 5, 14), SKORA, 0, 0, -0.16 + i * 0.04, 0.25);
    dodaj(g, walec(0.013, 0.025, 0.24, 14), ZELAZO, 0, 0, 1.42, PI / 2); for (const z of [1.31, 1.345]) dodaj(g, new THREE.TorusGeometry(0.024, 0.005, 6, 16), ZELAZO, 0, 0, z);
    for (const y of [-1, 1]) { dodaj(g, pudlo(0.011, 0.004, 0.3), ZELAZO, 0, y * 0.0205, 1.17); for (const z of [1.06, 1.16, 1.26]) dodaj(g, kula(0.006, 6, 5), STAL, 0, y * 0.023, z); }
    dodaj(g, pudlo(0.13, 0.014, 0.022), ZELAZO, 0, 0, 1.49); dodaj(g, new THREE.ConeGeometry(0.0175, 0.14, 10), ZELAZO, 0, 0, -0.76, -PI / 2);
    const o = tok([[0.013, 0], [0.02, 0.05], [0.05, 0.13], [0.046, 0.2], [0.028, 0.32], [0, 0.44]], 4); o.scale(1, 1, 0.24); o.rotateX(PI / 2); const ost = o.toNonIndexed(); ost.computeVertexNormals(); dodaj(g, ost, STAL, 0, 0, 1.5);
  }
  if (typ === 'topor') {
    dodaj(g, walec(0.022, 0.024, 1.15, 10), DREWNO, 0, 0, 0.36, PI / 2); dodaj(g, walec(0.027, 0.027, 0.3), SKORA, 0, 0, 0, PI / 2); dodaj(g, kula(0.032), ZELAZO, 0, 0, -0.22); dodaj(g, pudlo(0.05, 0.07, 0.15), ZELAZO, 0, 0, 0.8);
    const k = new THREE.Shape(); k.moveTo(0, -0.05); k.quadraticCurveTo(0.12, -0.06, 0.24, -0.2); k.quadraticCurveTo(0.33, 0, 0.24, 0.2); k.quadraticCurveTo(0.12, 0.06, 0, 0.05); const o = new THREE.ExtrudeGeometry(k, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 14 }); o.rotateY(PI / 2); o.rotateX(PI / 2); o.rotateY(0); o.rotateZ(-PI / 2); 
    const q = new THREE.Mesh(o, STAL); q.castShadow = true; const h = grupa(g, 0, -0.02, 0.8); o.computeBoundingBox(); h.add(q); g.userData.ostrze = h; dodaj(g, new THREE.ConeGeometry(0.03, 0.15, 6), STAL, 0, 0.1, 0.8);
  }
  if (typ === 'beczka') {
    const w = tok([[0, 0], [0.33, 0], [0.4, 0.25], [0.42, 0.5], [0.4, 0.75], [0.33, 1], [0.3, 0.97], [0, 0.97]], 24); dodaj(g, w, DREWNO); for (const [y, r] of [[0.14, 0.372], [0.36, 0.415], [0.64, 0.415], [0.86, 0.372]]) dodaj(g, new THREE.TorusGeometry(r, 0.018, 6, 28), ZELAZO, 0, y, 0, PI / 2);
    znakBeczki(g, 0.424);
  }
  if (typ === 'luk') {
    const kr = new THREE.CatmullRomCurve3([[0, 0.68, -0.13], [0, 0.6, -0.12], [0, 0.32, 0.03], [0, 0, 0.06], [0, -0.32, 0.03], [0, -0.6, -0.12], [0, -0.68, -0.13]].map((p) => new THREE.Vector3(...p)));
    // Ramiona cieńsze ku końcom; drugi kształt to łuk w pełni napięty.
    const ram = new THREE.TubeGeometry(kr, 40, 0.019, 9), a = ram.attributes.position, sr = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { kr.getPointAt(Math.floor(i / 10) / 40, sr); const q = 1.15 - 0.55 * Math.abs(sr.y) / 0.68; a.setXYZ(i, a.getX(i) * q * 1.25, sr.y + (a.getY(i) - sr.y) * q, sr.z + (a.getZ(i) - sr.z) * q); } ram.computeVertexNormals();
    const gi = a.clone(); for (let i = 0; i < gi.count; i++) { const [y, z] = ugnij(gi.getY(i), gi.getZ(i), 1); gi.setY(i, y); gi.setZ(i, z); } ram.morphAttributes.position = [gi];
    const u = g.userData; u.ramiona = dodaj(g, ram, DREWNO); dodaj(g, walec(0.027, 0.027, 0.15), SKORA, 0, 0, 0.055); for (const y of [-0.085, 0.085]) dodaj(g, new THREE.TorusGeometry(0.026, 0.005, 6, 14), ZLOTO, 0, y, 0.05, PI / 2);
    u.cieciwa = [1, -1].map(() => dodaj(g, walec(0.0028, 0.0028, 1, 5), LEN)); u.strzala = modelBroni('strzala'); g.add(u.strzala); napnijLuk(g, 0, null);
  }
  if (typ === 'strzala') { dodaj(g, walec(0.008, 0.008, 0.78, 6), DREWNO, 0, 0, 0.26, PI / 2); dodaj(g, new THREE.ConeGeometry(0.02, 0.07, 6), STAL, 0, 0, 0.68, PI / 2); for (const r of [0, 2.09, 4.19]) dodaj(g, pudlo(0.003, 0.05, 0.12), PIORA, sin(r) * 0.025, cos(r) * 0.025, -0.07, 0, 0, -r); }
  if (typ === 'strzaly') for (let i = 0; i < 5; i++) { const a = modelBroni('strzala'); a.position.set((i - 2) * 0.05, 0, (i % 2) * 0.05); a.rotation.y = (i - 2) * 0.06; g.add(a); }
  if (typ === 'mikstura') { dodaj(g, tok([[0, 0], [0.11, 0.01], [0.13, 0.09], [0.09, 0.18], [0.035, 0.22], [0.035, 0.3], [0.045, 0.31]]), st({ color: '#d61f2c', emissive: '#7a0a10', roughness: 0.12, metalness: 0.1 })); dodaj(g, walec(0.03, 0.03, 0.06), DREWNO, 0, 0.33); }
  return g;
}
// Ugięcie ramion łuku: 0 w spoczynku, 1 przy pełnym naciągu.
const ugnij = (y, z, n) => { const q = (Math.abs(y) / 0.68) ** 1.7 * n; return [y * (1 - 0.13 * q), z - 0.17 * q]; };
// nok: miejsce końca strzały (bez niej null); wolna: 1, gdy strzała jest jeszcze w dłoni, a nie na cięciwie.
export function napnijLuk(g, n, nok, wolna = 0) {
  const u = g.userData, [ky, kz] = ugnij(0.665, -0.13, n), sz = nok && !wolna ? nok.z : -0.13 - 0.58 * n, dz = sz - kz, l = Math.hypot(ky, dz); u.ramiona.morphTargetInfluences[0] = n;
  u.cieciwa.forEach((c, i) => { const s = i ? -1 : 1; c.position.set(0, (s * ky) / 2, (kz + sz) / 2); c.scale.y = l; c.rotation.x = Math.atan2(-s * dz, ky); });
  u.strzala.visible = !!nok; if (nok) { u.strzala.position.set(nok.x + 0.012 * (1 - wolna), nok.y, nok.z + 0.12 * (1 - wolna)); u.strzala.rotation.set(-1.1 * wolna, 0, 0); }
}
const LEN = st({ color: '#e9dec2', roughness: 0.9 });
const PIORA = st({ color: '#e8e2d2', roughness: 0.9 });

