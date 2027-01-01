// Wygląd przeszkód i pułapek z planu w swiat.js.
import * as THREE from 'three';
import { PRZESZKODY, PULAPKI, wychylenie } from './swiat.js';
import { PULAPKA } from './dane.js';
import { los, st, tekstura, dodaj, grupa, walec, pudlo, ZELAZO, CZERN, STAL } from './bronie.js';
import { material } from './grafika.js';
import { macierz, blok, wiele } from './arena.js';
import { scalGeo } from './postac.js';
const { PI, sin, cos, hypot } = Math;

// Głaz: kula z szumem i kanciastymi ścianami.
function glaz(r, h) {
  const g = new THREE.IcosahedronGeometry(1, 5), a = g.attributes.position, u = g.attributes.uv, f = los() * 9, v = new THREE.Vector3(), plask = Array.from({ length: 9 }, () => [new THREE.Vector3(los() - 0.5, los() - 0.4, los() - 0.5).normalize(), 0.72 + los() * 0.2]);
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); let m = 1; for (const [n, d] of plask) { const q = v.dot(n); if (q > d) m = Math.min(m, d / q); } m *= 1 + 0.035 * sin(v.x * 7 + f) * cos(v.z * 6 - f) + 0.02 * sin(v.y * 15 + v.x * 11 + f); v.multiplyScalar(m); a.setXYZ(i, v.x * r * 1.08, v.y * h * 0.62 + h * 0.36, v.z * r * 1.08); u.setXY(i, (Math.atan2(v.x, v.z) / PI) * r, v.y * h * 0.6); }
  // Ściany bryły nie dzielą wierzchołków, więc normalne uśredniamy po położeniu.
  g.computeVertexNormals(); const N = g.attributes.normal, sumy = new Map(), klucz = (i) => `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
  for (let i = 0; i < a.count; i++) { const k = klucz(i); if (!sumy.has(k)) sumy.set(k, new THREE.Vector3()); sumy.get(k).add(v.fromBufferAttribute(N, i)); } for (let i = 0; i < a.count; i++) { v.copy(sumy.get(klucz(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function drzewo(m) {
  const cz = [], galaz = (p, kier, dl, gr, n) => { const q = p.clone().addScaledVector(kier, dl), o = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), kier); cz.push({ g: walec(gr * 0.66, gr, dl * 1.04, 8), m: new THREE.Matrix4().compose(p.clone().add(q).multiplyScalar(0.5), o, new THREE.Vector3(1, 1, 1)) }); if (n > 0) for (let i = 0; i < (n > 2 ? 2 : 3); i++) galaz(q, kier.clone().add(new THREE.Vector3(los() - 0.5, 0.1 + los() * 0.3, los() - 0.5).multiplyScalar(1.5)).normalize(), dl * (0.55 + los() * 0.25), gr * 0.62, n - 1); };
  galaz(new THREE.Vector3(0, -0.1, 0), new THREE.Vector3((los() - 0.5) * 0.2, 1, (los() - 0.5) * 0.2).normalize(), 2.1, 0.27, 4); return scalGeo(cz);
}

export function postawDzielnice(scena, { piasek, murB, deski, OG }) {
  const skala = material(piasek, 0.7, 0.7, { skan: 'piasek', barwa: [0.74, 0.76, 0.8] }), kora = st({ color: '#3d3026', roughness: 1 }), D = THREE.DoubleSide;
  const plotno = ['#8f2f24', '#2f4a6b', '#5d6338'].map((k) => st({ side: D, roughness: 0.95, map: tekstura(512, 256, (c) => { c.fillStyle = '#c9b48a'; c.fillRect(0, 0, 512, 256); c.fillStyle = k; for (let i = 0; i < 8; i++) c.fillRect(i * 64, 0, 32, 256); for (let i = 0; i < 5000; i++) { c.fillStyle = i % 2 ? '#0001' : '#fff1'; c.fillRect(los() * 512, los() * 256, 2, 7); } const g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0.6, '#2a1c0c00'); g.addColorStop(1, '#2a1c0cb0'); c.fillStyle = g; c.fillRect(0, 0, 512, 256); }) }));
  const gruz = []; let nn = 0;
  for (const p of PRZESZKODY) {
    if (p.typ === 'filar' || p.typ === 'slup') continue;
    const g = grupa(scena, p.x, 0, p.z); g.rotation.y = p.kat ?? los() * 6;
    if (p.typ === 'mur') { // każdy odcinek muru kończy się poszarpaną koroną
      const n = Math.max(2, Math.round(p.a / 0.45)), sz = (p.a * 2) / n; for (let i = 0; i < n; i++) { const h = p.h * (p.h > 1.5 ? 0.78 + 0.3 * Math.abs(sin(i * 1.9 + p.x)) : 0.9 + los() * 0.15); const q = dodaj(g, blok(sz + 0.02, h, p.b * 2 * (0.94 + los() * 0.1)), murB, -p.a + (i + 0.5) * sz, h / 2, 0); const u = q.geometry.attributes.uv; for (let j = 0; j < u.count; j++) u.setX(j, u.getX(j) + i * sz * 0.5); }
      dodaj(g, blok(p.a * 2 + 0.16, 0.24, p.b * 2 + 0.2), murB, 0, 0.12, 0); for (let i = 0; i < p.a * 5; i++) gruz.push([p.x + cos(p.kat) * (los() - 0.5) * p.a * 2.2 + (los() - 0.5) * 2.4, p.z - sin(p.kat) * (los() - 0.5) * p.a * 2.2 + (los() - 0.5) * 2.4]);
    } else if (p.typ === 'kolumna') { const w = (a, b, h) => { const q = walec(a, b, h, 20), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.5, u.getY(i) * h * 0.5); return q; }; dodaj(g, w(0.36, 0.4, p.h), murB, 0, p.h / 2, 0); dodaj(g, w(0.3, 0.38, 0.3), murB, 0.05, p.h + 0.05, 0, 0.28, 0, 0.2); dodaj(g, w(0.5, 0.56, 0.3), murB, 0, 0.15, 0); for (let i = 0; i < 6; i++) gruz.push([p.x + (los() - 0.5) * 2.2, p.z + (los() - 0.5) * 2.2]); }
    else if (p.typ === 'namiot') { const m = plotno[nn++ % 3]; g.lookAt(0, 0, 0); dodaj(g, new THREE.CylinderGeometry(0.12, p.r * 1.02, 1.5, 16, 4, true), m, 0, 1.95, 0); dodaj(g, new THREE.CylinderGeometry(p.r * 1.02, p.r * 0.94, 1.22, 16, 2, true), m, 0, 0.61, 0); dodaj(g, walec(0.04, 0.05, 3.4, 8), deski, 0, 1.7, 0); dodaj(g, new THREE.SphereGeometry(0.09, 10, 8), STAL, 0, 3.42, 0); dodaj(g, new THREE.CylinderGeometry(p.r * 1.035, p.r * 0.955, 1.16, 6, 1, true, -0.24, 0.48), CZERN, 0, 0.58, 0); for (let i = 0; i < 10; i++) { const k = i * 0.628 + 0.3; dodaj(g, walec(0.012, 0.012, 1, 4), deski, sin(k) * (p.r + 0.3), 0.55, cos(k) * (p.r + 0.3), -cos(k) * 0.6, 0, sin(k) * 0.6); } }
    else if (p.typ === 'woz') { dodaj(g, pudlo(p.a * 2, 0.1, p.b * 1.6), deski, 0, 0.72, 0); for (const z of [-1, 1]) for (let i = 0; i < 3; i++) dodaj(g, pudlo(p.a * 2, 0.17, 0.05), deski, 0, 0.9 + i * 0.2, z * p.b * 0.82); for (const x of [-1, 1]) dodaj(g, pudlo(0.05, 0.56, p.b * 1.6), deski, x * p.a * 0.98, 1.05, 0); for (const x of [-0.85, 0.85]) for (const z of [-1, 1]) { const k = grupa(g, x, 0.48, z * (p.b + 0.06)); dodaj(k, new THREE.TorusGeometry(0.45, 0.045, 8, 26), deski); dodaj(k, new THREE.TorusGeometry(0.49, 0.014, 6, 26), ZELAZO); dodaj(k, walec(0.09, 0.09, 0.2, 10), deski, 0, 0, 0, PI / 2); for (let i = 0; i < 5; i++) dodaj(k, pudlo(0.05, 0.9, 0.04), deski, 0, 0, 0, 0, 0, i * 0.628); } for (const z of [-0.35, 0.35]) dodaj(g, walec(0.04, 0.05, 1.5, 8), deski, p.a + 0.6, 0.45, z, 0, 0, 1.25); dodaj(g, new THREE.SphereGeometry(0.62, 14, 8, 0, 7, 0, PI / 2), st({ color: '#a58645', roughness: 1 }), -0.3, 0.85, 0).scale.set(1.7, 0.9, 1); }
    else if (p.typ === 'skrzynia') { dodaj(g, pudlo(p.a * 1.9, p.h * 0.96, p.b * 1.9), deski, 0, p.h / 2, 0); for (const y of [0.05, p.h - 0.05]) for (const z of [-1, 1]) { dodaj(g, pudlo(p.a * 2, 0.1, 0.06), deski, 0, y, z * p.b * 0.97); dodaj(g, pudlo(0.06, 0.1, p.b * 2), deski, z * p.a * 0.97, y, 0); } for (const x of [-1, 1]) for (const z of [-1, 1]) dodaj(g, pudlo(0.1, p.h, 0.1), ZELAZO, x * p.a * 0.95, p.h / 2, z * p.b * 0.95); }
    else if (p.typ === 'zasieka') { dodaj(g, walec(0.11, 0.12, p.a * 2, 10), deski, 0, 0.55, 0, 0, 0, PI / 2); for (let i = 0; i < 9; i++) for (const z of [-1, 1]) { const k = grupa(g, -p.a + 0.2 + i * ((p.a * 2 - 0.4) / 8), 0.55, 0); k.rotation.x = z * (0.85 + los() * 0.1); dodaj(k, walec(0.045, 0.05, 1.5, 7), deski, 0, 0.05, 0); dodaj(k, new THREE.ConeGeometry(0.046, 0.26, 7), deski, 0, 0.93, 0); } }
    else if (p.typ === 'ognisko') { for (let i = 0; i < 9; i++) dodaj(g, glaz(0.15, 0.2), skala, sin(i * 0.7) * 0.55, 0, cos(i * 0.7) * 0.55); for (let i = 0; i < 5; i++) dodaj(g, walec(0.05, 0.06, 0.8, 7), kora, 0, 0.16, 0, 1.25, i * 1.26, 0); OG.push([p.x, 0.25, p.z, 1.2]); }
    else if (p.typ === 'piec') { dodaj(g, blok(p.a * 2, p.h * 0.72, p.b * 2), murB, 0, p.h * 0.36, 0); dodaj(g, blok(p.a * 2.15, 0.25, p.b * 2.15), murB, 0, p.h * 0.74, 0); dodaj(g, blok(1.5, 3.4, 1.5), murB, -0.3, p.h * 0.72 + 1.6, -0.3); dodaj(g, blok(1.75, 0.25, 1.75), murB, -0.3, p.h * 0.72 + 3.35, -0.3); dodaj(g, pudlo(1.5, 0.95, 0.06), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 0.75, 0.12) }), 0, 0.85, p.b + 0.01); for (let i = -3; i <= 3; i++) dodaj(g, pudlo(0.05, 1, 0.05), ZELAZO, i * 0.22, 0.85, p.b + 0.06); dodaj(g, pudlo(0.5, 0.32, 0.28), ZELAZO, 1.5, 0.75, p.b + 0.6); dodaj(g, walec(0.22, 0.26, 0.6, 12), kora, 1.5, 0.3, p.b + 0.6); OG.push([p.x + sin(p.kat) * (p.b + 0.12), 0.5, p.z + cos(p.kat) * (p.b + 0.12), 0.9]); }
    else if (p.typ === 'glazCiosany') { dodaj(g, blok(p.a * 2, p.h * 0.55, p.b * 2), murB, 0, p.h * 0.275, 0); dodaj(g, blok(p.a * 1.5, p.h * 0.45, p.b * 1.8), murB, 0.15, p.h * 0.775, 0, 0, 0.12); }
    else if (p.typ === 'glaz') { dodaj(g, glaz(p.r, p.h), skala); for (let i = 0; i < 4; i++) { const k = los() * 6, q = 0.14 + los() * 0.22; dodaj(g, glaz(q, q * 1.3), skala, sin(k) * (p.r + 0.25), 0, cos(k) * (p.r + 0.25)); } }
    else if (p.typ === 'drzewo') dodaj(g, drzewo(), kora);
  }
  wiele(scena, new THREE.IcosahedronGeometry(0.16, 1), murB, gruz.map(([x, z]) => { const q = 0.4 + los() ** 2 * 1.3; return macierz(x, 0.03, z, los() * 6, q, q * 0.7, q * 1.2, los()); }));

  // ---------- pułapki ----------
  const ruch = [], plama = st({ color: '#15130c', roughness: 0.16, metalness: 0.1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, alphaMap: tekstura(256, 256, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 256, 256); c.filter = 'blur(7px)'; c.fillStyle = '#eee'; for (let i = 0; i < 40; i++) { const k = i * 0.157; c.beginPath(); c.ellipse(128 + sin(k) * 62, 128 + cos(k) * 62, 34 + los() * 16, 30 + los() * 16, k, 0, 7); c.fill(); } c.beginPath(); c.arc(128, 128, 75, 0, 7); c.fill(); }, 1, 1, false) });
  const kolec = new THREE.ConeGeometry(0.045, 0.85, 8), ostrza = scalGeo(Array.from({ length: 36 }, (_, i) => ({ g: kolec, m: macierz(((i % 6) - 2.5) * 0.42, 0, (Math.floor(i / 6) - 2.5) * 0.42) }))), dziury = scalGeo(Array.from({ length: 36 }, (_, i) => ({ g: new THREE.CircleGeometry(0.075, 10), m: macierz(((i % 6) - 2.5) * 0.42, 0.085, (Math.floor(i / 6) - 2.5) * 0.42, 0, 1, 1, 1, -PI / 2) })));
  PULAPKI.forEach((p, nr) => {
    const g = grupa(scena, p.x, 0, p.z); g.rotation.y = p.kat ?? 0;
    if (p.typ === 'kolce') {
      dodaj(g, pudlo(2.72, 0.07, 2.72), ZELAZO, 0, 0.045, 0); for (const k of [0, 1, 2, 3]) dodaj(g, pudlo(2.9, 0.13, 0.16), deski, sin(k * PI / 2) * 1.38, 0.065, cos(k * PI / 2) * 1.38, 0, k * PI / 2, 0); dodaj(g, dziury, CZERN);
      const o = new THREE.Mesh(ostrza, STAL); o.castShadow = true; o.position.set(p.x, -0.5, p.z); o.userData.ruchoma = true; scena.add(o);
      ruch.push((q, dt) => { const cel = q.stan === 2 ? 0.48 : q.stan === 1 ? -0.3 + sin(q.t * 70) * 0.015 : -0.5; o.position.y += (cel - o.position.y) * Math.min(1, dt * (q.stan === 2 ? 38 : 7)); });
    } else if (p.typ === 'ogien') {
      dodaj(g, new THREE.TorusGeometry(p.r, 0.09, 8, 36), ZELAZO, 0, 0.05, 0, PI / 2); for (let i = -3; i <= 3; i++) { const d = 2 * Math.sqrt(p.r ** 2 - (i * 0.32) ** 2); dodaj(g, pudlo(0.07, 0.06, d), ZELAZO, i * 0.32, 0.06, 0); } dodaj(g, pudlo(p.r * 2, 0.05, 0.08), ZELAZO, 0, 0.05, 0);
      const zar = new THREE.MeshBasicMaterial({ color: '#000' }), m = dodaj(g, new THREE.CircleGeometry(p.r, 32), zar, 0, 0.02, 0, -PI / 2); m.castShadow = false; const od = OG.length; for (let i = 0; i < 4; i++) OG.push([p.x + sin(i * 1.57) * 0.5, 0.05, p.z + cos(i * 1.57) * 0.5, 0.001]); let moc = 0;
      ruch.push((q, dt, t, plomien) => { const cel = q.stan === 2 ? 1 : q.stan === 1 ? 0.12 : 0; if (cel === 0 && moc < 0.002) return; moc += (cel - moc) * Math.min(1, dt * 11); zar.color.setRGB(0.06 + moc * 5, moc * 1.3, moc * 0.2); for (let i = 0; i < 4; i++) plomien(od + i, Math.max(0.001, moc * (2.3 + sin(t * 9 + i * 2) * 0.35))); });
    } else if (p.typ === 'wahadlo') {
      const W = PULAPKA.wahadlo, H = 3.6; for (const x of [-2.5, 2.5]) { dodaj(g, walec(0.15, 0.19, 4.1, 10), deski, x, 2.05, 0); dodaj(g, pudlo(0.5, 0.25, 0.5), murB, x, 0.12, 0); dodaj(g, walec(0.07, 0.07, 1.4, 8), deski, x * 0.82, 3.5, 0, 0, 0, x > 0 ? 0.8 : -0.8); } dodaj(g, pudlo(5.6, 0.26, 0.28), deski, 0, 4, 0);
      const o = new THREE.Group(); o.position.set(p.x, H + 0.3, p.z); o.rotation.y = p.kat; const w = grupa(o), L = W.ramie + 0.3, ks = new THREE.Shape(); ks.moveTo(-0.28, 0.3); ks.quadraticCurveTo(-0.5, -0.1, -0.82, -0.02); ks.quadraticCurveTo(-0.45, -0.72, 0, -0.74); ks.quadraticCurveTo(0.45, -0.72, 0.82, -0.02); ks.quadraticCurveTo(0.5, -0.1, 0.28, 0.3);
      dodaj(w, walec(0.045, 0.045, L, 8), ZELAZO, 0, -L / 2, 0); dodaj(w, walec(0.13, 0.13, 0.5, 12), ZELAZO, 0, 0, 0, PI / 2); dodaj(w, new THREE.ExtrudeGeometry(ks, { depth: 0.03, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.035, bevelSegments: 2, curveSegments: 16 }), STAL, 0, -L + 0.1, -0.015); o.traverse((q) => { q.castShadow = true; q.userData.ruchoma = true; }); scena.add(o);
      ruch.push((q, dt, t, pl, czas) => { w.rotation.z = wychylenie(p, czas); });
    } else { const m = dodaj(g, new THREE.PlaneGeometry(p.r * 2.5, p.r * 2.5), plama, 0, 0.02, 0, -PI / 2); m.castShadow = false; ruch.push(() => {}); for (let i = 0; i < 9; i++) { const k = los() * 6.28, r = p.r * (0.8 + los() * 0.3); for (let j = 0; j < 7; j++) dodaj(g, walec(0.004, 0.011, 0.5 + los() * 0.5, 4), kora, sin(k) * r + (los() - 0.5) * 0.2, 0.28, cos(k) * r + (los() - 0.5) * 0.2, (los() - 0.5) * 0.35, 0, (los() - 0.5) * 0.35); } }
  });
  return (s, dt, t, plomien) => ruch.forEach((f, i) => f(s.pulapki[i], dt, t, plomien, s.czas));
}
