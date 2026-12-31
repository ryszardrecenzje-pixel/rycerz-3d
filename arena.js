// Arena, publiczność i zamek w tle.
import * as THREE from 'three';
import { ARENA, FILARY, BRAMY } from './dane.js';
import { los, st, tekstura, piasek, kamien, dodaj, grupa, walec, kula, pudlo, DREWNO, ZELAZO, CZERN } from './bronie.js';
const { PI, sin, cos, max, floor } = Math;

// ---------- arena ----------
export function zbudujArene(scena) {
  const ruchome = { ognie: [], flagi: [] };
  const z = dodaj(scena, new THREE.CircleGeometry(ARENA + 1, 72), st({ map: tekstura(1024, 1024, piasek, 5, 5), bumpMap: tekstura(512, 512, piasek, 9, 9, false), bumpScale: 1.2, roughness: 1 }), 0, 0, 0, -PI / 2); z.castShadow = false;
  const trawa = dodaj(scena, new THREE.CircleGeometry(260, 48), st({ color: '#5a6b38', roughness: 1 }), 0, -0.06, 0, -PI / 2); trawa.castShadow = false;
  const m1 = kamien(22, 1.5), m2 = kamien(1.5, 3); m1.side = THREE.DoubleSide;
  dodaj(scena, walec(ARENA + 0.4, ARENA + 0.4, 3.4, 96, 1).clone(), m1, 0, 1.7).geometry = new THREE.CylinderGeometry(ARENA + 0.4, ARENA + 0.4, 3.4, 96, 1, true);
  dodaj(scena, new THREE.TorusGeometry(ARENA + 0.55, 0.28, 6, 96), kamien(40, 1), 0, 3.45, 0, PI / 2);
  // Trybuny i publiczność
  const lawy = kamien(26, 1); lawy.side = THREE.DoubleSide; for (let i = 0; i < 5; i++) { const r = ARENA + 1.2 + i * 1.5, y = 3.3 + i * 0.95; const p = dodaj(scena, new THREE.RingGeometry(r - 0.6, r + 1, 72), lawy, 0, y, 0, -PI / 2); p.castShadow = false; dodaj(scena, new THREE.CylinderGeometry(r + 0.95, r + 0.95, 0.95, 72, 1, true), lawy, 0, y + 0.47).castShadow = false; }
  const ILE = 620, tlum = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 0.5, 3, 8), st({ roughness: 1 }), ILE), glowy = new THREE.InstancedMesh(kula(0.15, 8, 6), st({ color: '#c99772', roughness: 0.9 }), ILE), mac = new THREE.Matrix4(), kol = new THREE.Color(), miejsca = [];
  for (let i = 0; i < ILE; i++) { const rz = i % 5, k = los() * PI * 2, r = ARENA + 1.25 + rz * 1.5; miejsca.push([sin(k) * r, 3.75 + rz * 0.95, cos(k) * r, los() * 6]); tlum.setColorAt(i, kol.set(['#7a2a22', '#2f4a7a', '#8a6a34', '#4c5a34', '#6a5a4a', '#8f8470', '#53304f'][floor(los() * 7)]).multiplyScalar(0.6 + los() * 0.5)); }
  tlum.frustumCulled = glowy.frustumCulled = false; scena.add(tlum, glowy);
  ruchome.tlum = (t, zapal) => { miejsca.forEach(([x, y, q, f], i) => { const h = max(0, sin(t * (3 + zapal * 6) + f)) * (0.04 + zapal * 0.4); mac.makeTranslation(x, y + h, q); tlum.setMatrixAt(i, mac); mac.makeTranslation(x, y + h + 0.6, q); glowy.setMatrixAt(i, mac); }); tlum.instanceMatrix.needsUpdate = glowy.instanceMatrix.needsUpdate = true; };
  // Filary z pochodniami
  for (const f of FILARY) {
    const k = dodaj(scena, walec(f.r * 0.88, f.r * 0.94, 5, 20), m2, f.x, 2.5, f.z); k.receiveShadow = true; dodaj(scena, walec(f.r * 1.12, f.r * 1.2, 0.4, 20), m2, f.x, 0.2, f.z); dodaj(scena, walec(f.r * 1.2, f.r * 0.95, 0.45, 20), m2, f.x, 5.1, f.z);
    const d = Math.hypot(f.x, f.z), n = [-f.x / d, -f.z / d], x = f.x + n[0] * 1.15, q = f.z + n[1] * 1.15; dodaj(scena, walec(0.05, 0.03, 0.7), DREWNO, x, 2.5, q); dodaj(scena, walec(0.1, 0.06, 0.15), ZELAZO, x, 2.85, q); ogien(scena, ruchome, x, 3.05, q);
  }
  // Bramy z kratą, wieże i chorągwie
  for (const b of BRAMY) {
    const g = grupa(scena, b.x * 1.045, 0, b.z * 1.045); g.lookAt(0, 0, 0); for (const x of [-2, 2]) { dodaj(g, pudlo(0.9, 4.6, 1.3), m2, x, 2.3, 0); dodaj(g, walec(0.75, 0.75, 7, 16), m2, x * 1.25, 3.5, -1); dodaj(g, new THREE.ConeGeometry(1.05, 1.7, 16), st({ color: '#7a2a22', roughness: 0.9 }), x * 1.25, 7.8, -1); }
    dodaj(g, pudlo(4.9, 0.9, 1.3), m2, 0, 4.3, 0); dodaj(g, pudlo(3.1, 3.9, 0.1), CZERN, 0, 1.9, -0.35);
    for (let i = -3; i <= 3; i++) dodaj(g, walec(0.05, 0.05, 1.4, 8), ZELAZO, i * 0.46, 3.2, 0.1); for (let i = 0; i < 3; i++) dodaj(g, walec(0.04, 0.04, 3, 8), ZELAZO, 0, 2.7 + i * 0.5, 0.1, 0, 0, PI / 2);
  }
  for (let i = 0; i < 12; i++) {
    const k = ((i + 0.5) * PI) / 6, g = grupa(scena, sin(k) * (ARENA + 0.1), 3.5, cos(k) * (ARENA + 0.1)); g.lookAt(0, 3.5, 0); dodaj(g, walec(0.05, 0.05, 3, 8), DREWNO, 0, 1.3, 0);
    const mat = st({ side: THREE.DoubleSide, roughness: 0.9, map: tekstura(128, 256, (c) => { const [a, b] = [['#1f4a94', '#e0b860'], ['#8f1f1a', '#efe4c8'], ['#2f5a34', '#e0b860']][i % 3]; c.fillStyle = a; c.fillRect(0, 0, 128, 256); c.fillStyle = b; c.fillRect(52, 20, 24, 190); c.fillRect(20, 70, 88, 24); c.fillRect(0, 236, 128, 20); c.strokeStyle = b; c.lineWidth = 8; c.strokeRect(4, 4, 120, 248); }) });
    const f = dodaj(g, new THREE.PlaneGeometry(1.15, 2.3, 6, 10), mat, 0, -0.15, 0.32); dodaj(g, walec(0.035, 0.035, 1.35, 8), DREWNO, 0, 1.02, 0.3, 0, 0, PI / 2); ruchome.flagi.push([f, i]);
  }
  // Zamek i wzgórza w tle
  const zam = grupa(scena, 40, -1, -105), kz = kamien(4, 4); for (const [x, q, r, h] of [[-24, 0, 5, 30], [24, 0, 5, 30], [-12, -16, 6, 40], [14, -14, 6, 46], [0, 6, 4, 24]]) { dodaj(zam, walec(r, r * 1.08, h, 18), kz, x, h / 2, q); dodaj(zam, new THREE.ConeGeometry(r * 1.3, r * 2.4, 18), st({ color: '#5a2c2a', roughness: 1 }), x, h + r * 1.2, q); } dodaj(zam, pudlo(50, 17, 4), kz, 0, 8.5, 0); dodaj(zam, pudlo(26, 28, 16), kz, 0, 14, -12); for (let i = -8; i <= 8; i++) dodaj(zam, pudlo(1.6, 2, 4.2), kz, i * 3, 18, 0);
  for (let i = 0; i < 16; i++) { const k = (i / 16) * PI * 2 + 0.2, r = 170 + los() * 50; dodaj(scena, kula(1, 20, 10), st({ color: ['#4d6136', '#5d6d40', '#6a7a56'][i % 3], roughness: 1 }), sin(k) * r, -8, cos(k) * r).scale.set(50 + los() * 30, 20 + los() * 26, 40); }
  return ruchome;
}
function ogien(scena, ruchome, x, y, z) {
  const g = grupa(scena, x, y, z); for (const [r, h, k] of [[0.13, 0.5, '#ff5a10'], [0.09, 0.36, '#ffb020'], [0.05, 0.22, '#fff0b0']]) { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), new THREE.MeshBasicMaterial({ color: k, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); m.position.y = h / 2 - 0.05; g.add(m); }
  const l = new THREE.PointLight('#ff8a3a', 14, 9, 1.8); l.position.y = 0.3; g.add(l); ruchome.ognie.push([g, l, los() * 9]);
}
