// Modele budowane w kodzie: rycerze z ruchomymi stawami, broń i arena.
import * as THREE from 'three';
import { ARENA, FILARY, BRAMY } from './dane.js';
const { PI, sin, cos, min, max, abs, floor } = Math;
const los = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(4242);

// ---------- tekstury ----------
function tekstura(w, h, rysuj, px = 1, py = 1, kolor = true) {
  const p = document.createElement('canvas'); p.width = w; p.height = h; rysuj(p.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(p); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(px, py); t.anisotropy = 8;
  if (kolor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const plamy = (c, w, h, ile, r, kolory, a) => { for (let i = 0; i < ile; i++) { c.globalAlpha = a * los(); c.fillStyle = kolory[i % kolory.length]; c.beginPath(); c.ellipse(los() * w, los() * h, r * (0.3 + los()), r * (0.2 + los() * 0.7), los() * 3, 0, 7); c.fill(); } c.globalAlpha = 1; };
const mur = (wypukly) => (c, w, h) => {
  c.fillStyle = wypukly ? '#222' : '#4b453d'; c.fillRect(0, 0, w, h); const n = 8, wy = h / n;
  for (let y = 0; y < n; y++) for (let x = -1; x < 5; x++) {
    const sz = w / 4, x0 = x * sz + (y % 2) * sz * 0.5, v = 95 + floor(los() * 45);
    c.fillStyle = wypukly ? `rgb(${v + 80},${v + 80},${v + 80})` : `rgb(${v + 28},${v + 18},${v + 2})`; c.beginPath(); c.roundRect(x0 + 3, y * wy + 3, sz - 6, wy - 6, 7); c.fill();
  }
  plamy(c, w, h, 900, 5, ['#000', '#fff', '#3a3226'], 0.13);
};
const piasek = (c, w, h) => { c.fillStyle = '#b3935f'; c.fillRect(0, 0, w, h); plamy(c, w, h, 260, 60, ['#8d6f42', '#c9ab76', '#a5834f'], 0.35); plamy(c, w, h, 9000, 1.6, ['#5f4a2c', '#e2c896', '#8a6c41'], 0.6); };
const drewno = (c, w, h) => { c.fillStyle = '#6b4727'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.globalAlpha = 0.25; c.strokeStyle = i % 2 ? '#3c2613' : '#8d6338'; c.beginPath(); const x = los() * w; c.moveTo(x, 0); c.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.6, x + 3, h); c.stroke(); } c.globalAlpha = 1; for (let x = 0; x < w; x += w / 4) { c.fillStyle = '#1d1209'; c.fillRect(x, 0, 3, h); } };

const st = (o) => new THREE.MeshStandardMaterial(o);
const DREWNO = st({ map: tekstura(256, 256, drewno), roughness: 0.85 }), SKORA = st({ color: '#5a3a22', roughness: 0.8 }), STAL = st({ color: '#cdd3da', metalness: 0.95, roughness: 0.24 }), ZELAZO = st({ color: '#5b5e63', metalness: 0.85, roughness: 0.5 }), ZLOTO = st({ color: '#d8a843', metalness: 0.95, roughness: 0.3 }), CZERN = st({ color: '#0a0908', roughness: 1 });
const DREWNO_JEDNOLITE = st({ color: '#6b4727', roughness: 0.9 });
const kamien = (px, py) => st({ map: tekstura(512, 512, mur(false), px, py), bumpMap: tekstura(512, 512, mur(true), px, py, false), bumpScale: 2.5, roughness: 0.95 });

function dodaj(rodzic, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; rodzic.add(m); return m;
}
const grupa = (rodzic, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); rodzic?.add(g); return g; };
const walec = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), kula = (r, a = 18, b = 12) => new THREE.SphereGeometry(r, a, b), pudlo = (x, y, z) => new THREE.BoxGeometry(x, y, z), tok = (pkt, n = 20) => new THREE.LatheGeometry(pkt.map(([x, y]) => new THREE.Vector2(x, y)), n);

// ---------- broń: chwyt w punkcie 0, ostrze wzdłuż +z ----------
export function modelBroni(typ) {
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
  if (typ === 'luk') {
    const kr = new THREE.CatmullRomCurve3([[0, 0.68, -0.13], [0, 0.6, -0.12], [0, 0.32, 0.03], [0, 0, 0.06], [0, -0.32, 0.03], [0, -0.6, -0.12], [0, -0.68, -0.13]].map((p) => new THREE.Vector3(...p)));
    dodaj(g, new THREE.TubeGeometry(kr, 28, 0.017, 7), DREWNO); dodaj(g, walec(0.025, 0.025, 0.14), SKORA, 0, 0, 0.055);
    g.userData.cieciwa = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.66, -0.13), new THREE.Vector3(0, 0, -0.13), new THREE.Vector3(0, -0.66, -0.13)]), new THREE.LineBasicMaterial({ color: '#eee3c8' })); g.add(g.userData.cieciwa);
    g.userData.strzala = modelBroni('strzala'); g.userData.strzala.visible = false; g.add(g.userData.strzala);
  }
  if (typ === 'strzala') { dodaj(g, walec(0.008, 0.008, 0.78, 6), DREWNO, 0, 0, 0.26, PI / 2); dodaj(g, new THREE.ConeGeometry(0.02, 0.07, 6), STAL, 0, 0, 0.68, PI / 2); for (const r of [0, 2.09, 4.19]) dodaj(g, pudlo(0.003, 0.05, 0.12), PIORA, sin(r) * 0.025, cos(r) * 0.025, -0.07, 0, 0, -r); }
  if (typ === 'strzaly') for (let i = 0; i < 5; i++) { const a = modelBroni('strzala'); a.position.set((i - 2) * 0.05, 0, (i % 2) * 0.05); a.rotation.y = (i - 2) * 0.06; g.add(a); }
  if (typ === 'mikstura') { dodaj(g, tok([[0, 0], [0.11, 0.01], [0.13, 0.09], [0.09, 0.18], [0.035, 0.22], [0.035, 0.3], [0.045, 0.31]]), st({ color: '#d61f2c', emissive: '#7a0a10', roughness: 0.12, metalness: 0.1 })); dodaj(g, walec(0.03, 0.03, 0.06), DREWNO, 0, 0.33); }
  return g;
}
const PIORA = st({ color: '#e8e2d2', roughness: 0.9 });

// ---------- postać ----------
export const STROJE = {
  rycerz:  { stal: '#c6ccd4', tkanina: '#1f4a94', znak: '#e0b860', helm: 'garnczkowy', pioro: '#c22a2a', tarcza: true },
  piechur: { stal: '#8b8780', tkanina: '#7a2a22', znak: '#2a1512', helm: 'kapalin', tarcza: true },
  lucznik: { stal: null, tkanina: '#3f5a2e', znak: '#22301a', helm: 'kaptur' },
  osilek:  { stal: '#6d625a', tkanina: '#6a4a2a', znak: '#33241a', helm: 'rogaty', gruby: 1.3 },
  czarny:  { stal: '#25262b', tkanina: '#4a0f16', znak: '#b0202a', helm: 'garnczkowy', pioro: '#8c0f18', tarcza: true, oczy: '#ff3a20', gruby: 1.12 },
};
export function postac(rodzaj, wys = 1.8) {
  const o = STROJE[rodzaj], g = new THREE.Group(), gr = o.gruby ?? 1;
  const zbroja = o.stal ? st({ color: o.stal, metalness: 0.9, roughness: 0.34 }) : st({ color: '#6b4a2c', roughness: 0.85 }), kolczuga = st({ color: '#4d4f54', metalness: 0.6, roughness: 0.7 }), tkanina = st({ color: o.tkanina, roughness: 0.92, side: THREE.DoubleSide }), znak = st({ color: o.znak, roughness: 0.8, side: THREE.DoubleSide }), twarz = st({ color: '#c99772', roughness: 0.75 });
  const cialo = grupa(g, 0, 0.95), tulow = grupa(cialo), c = { cialo, tulow };
  // Tułów: kolczuga, napierśnik, tunika ze znakiem i pas
  dodaj(tulow, tok([[0.001, -0.08], [0.18, -0.08], [0.17, 0.05], [0.19, 0.2], [0.23, 0.36], [0.21, 0.48], [0.1, 0.55], [0.06, 0.6]]), kolczuga).scale.set(gr, 1, 0.72 * gr);
  dodaj(tulow, tok([[0.17, 0.08], [0.205, 0.2], [0.245, 0.35], [0.225, 0.47], [0.11, 0.54]]), zbroja).scale.set(gr, 1, 0.77 * gr);
  dodaj(tulow, tok([[0.185, 0.02], [0.212, 0.18], [0.236, 0.3]], 20), tkanina).scale.set(gr * 1.01, 1, 0.8 * gr);
  dodaj(tulow, pudlo(0.045, 0.22, 0.012), znak, 0, 0.19, 0.182 * gr, -0.1); dodaj(tulow, pudlo(0.14, 0.045, 0.012), znak, 0, 0.215, 0.186 * gr, -0.1);
  dodaj(tulow, new THREE.TorusGeometry(0.186, 0.022, 8, 24), SKORA, 0, 0.02, 0, PI / 2).scale.set(gr, 0.75 * gr, 1); dodaj(tulow, pudlo(0.06, 0.05, 0.02), ZLOTO, 0, 0.02, 0.15 * gr);
  // Poły tuniki
  c.przod = grupa(tulow, 0, 0, 0.13 * gr); dodaj(c.przod, new THREE.PlaneGeometry(0.27 * gr, 0.46), tkanina, 0, -0.22, 0.012);
  c.tyl = grupa(tulow, 0, 0, -0.13 * gr); dodaj(c.tyl, new THREE.PlaneGeometry(0.3 * gr, 0.5), tkanina, 0, -0.24, -0.012);
  if (o.pioro) { c.plaszcz = grupa(tulow, 0, 0.5, -0.205 * gr); const p = new THREE.PlaneGeometry(0.52 * gr, 1.1, 8, 8), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const y = (0.55 - a.getY(i)) / 1.1; a.setX(i, a.getX(i) * (0.72 + y * 0.6)); a.setZ(i, sin(a.getX(i) * 22) * 0.03 * y - y * 0.1); } p.computeVertexNormals(); dodaj(c.plaszcz, p, tkanina, 0, -0.55, 0); }
  // Głowa i hełm
  const gl = (c.glowa = grupa(tulow, 0, 0.63)); dodaj(gl, walec(0.06, 0.075, 0.12), kolczuga, 0, -0.01); dodaj(gl, kula(0.115), twarz, 0, 0.14, 0.01).scale.set(0.88, 1.1, 0.95);
  if (o.helm === 'garnczkowy') {
    dodaj(gl, tok([[0.13, -0.02], [0.145, 0.1], [0.14, 0.24], [0.1, 0.31], [0.001, 0.335]], 24), zbroja).scale.z = 1.12;
    for (const z of [-1, 1]) dodaj(gl, pudlo(0.09, 0.016, 0.03), o.oczy ? st({ color: o.oczy, emissive: o.oczy, emissiveIntensity: 3 }) : CZERN, z * 0.056, 0.165, 0.153, 0, z * 0.36);
    dodaj(gl, pudlo(0.024, 0.32, 0.022), ZLOTO, 0, 0.13, 0.158); dodaj(gl, pudlo(0.15, 0.018, 0.02), ZLOTO, 0, 0.198, 0.155);
    for (const z of [-1, 1]) for (let i = 0; i < 6; i++) dodaj(gl, kula(0.007, 6, 5), CZERN, z * (0.045 + (i % 2) * 0.03), 0.03 + floor(i / 2) * 0.032, 0.155 - (i % 2) * 0.012);
    const pi = st({ color: o.pioro, roughness: 1 }); for (let i = 0; i < 9; i++) dodaj(gl, new THREE.ConeGeometry(0.036, 0.19, 6), pi, 0, 0.4 - i * i * 0.0028, 0.05 - i * 0.034, -0.35 - i * 0.24);
  } else {
    for (const z of [-1, 1]) dodaj(gl, kula(0.013, 8, 6), CZERN, z * 0.038, 0.16, 0.112); dodaj(gl, new THREE.ConeGeometry(0.017, 0.045, 6), twarz, 0, 0.135, 0.122, 0.35);
    if (o.helm === 'kapalin') { dodaj(gl, tok([[0.21, 0.17], [0.13, 0.205], [0.118, 0.27], [0.06, 0.315], [0.001, 0.325]], 24), zbroja); dodaj(gl, kula(0.125, 18, 12), kolczuga, 0, 0.1, -0.025); }
    if (o.helm === 'kaptur') { dodaj(gl, new THREE.SphereGeometry(0.145, 18, 14, PI * 0.72, PI * 1.56), tkanina, 0, 0.14, -0.012).scale.y = 1.15; dodaj(gl, new THREE.ConeGeometry(0.08, 0.2, 10), tkanina, 0, 0.24, -0.11, -1.9); dodaj(gl, tok([[0.2, -0.1], [0.13, 0.03]]), tkanina); }
    if (o.helm === 'rogaty') { dodaj(gl, tok([[0.135, 0.16], [0.132, 0.24], [0.08, 0.305], [0.001, 0.325]], 24), zbroja); const kosc = st({ color: '#d9ccab', roughness: 0.6 }); for (const z of [-1, 1]) dodaj(gl, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.11, 0.22, 0], [0.22, 0.24, 0], [0.27, 0.36, 0.02]].map((p) => new THREE.Vector3(p[0] * z, p[1], p[2]))), 10, 0.022, 7), kosc); dodaj(gl, kula(0.1), st({ color: '#4a2a14', roughness: 1 }), 0, 0.04, 0.055).scale.set(1, 1.2, 0.8); }
  }
  // Ręce: bark, łokieć, dłoń. Prawa ręka jest po stronie -x.
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const r = (c['ramie' + n] = grupa(tulow, z * 0.27 * gr, 0.44)); r.rotation.order = 'YXZ';
    dodaj(r, kula(0.105), zbroja, 0, 0.01).scale.set(1.05 * gr, 0.85, 1.05 * gr); if (o.stal) dodaj(r, tok([[0.085, -0.13], [0.115, -0.06], [0.105, 0.01]]), zbroja, z * 0.01);
    dodaj(r, new THREE.CapsuleGeometry(0.052 * gr, 0.2, 4, 10), kolczuga, 0, -0.14);
    const l = (c['lokiec' + n] = grupa(r, 0, -0.29)); dodaj(l, kula(0.06), zbroja); dodaj(l, walec(0.058 * gr, 0.042 * gr, 0.22), zbroja, 0, -0.13); dodaj(l, kula(0.05), o.stal ? zbroja : twarz, 0, -0.275).scale.set(0.9, 1.15, 1.1);
    c['dlon' + n] = grupa(l, 0, -0.29, 0.02);
  }
  if (o.tarcza) {
    const k = new THREE.Shape(); k.moveTo(-0.24, 0.3); k.quadraticCurveTo(0, 0.35, 0.24, 0.3); k.quadraticCurveTo(0.26, -0.12, 0, -0.42); k.quadraticCurveTo(-0.26, -0.12, -0.24, 0.3);
    const t = (c.tarcza = grupa(c.lokiecL, 0.09, -0.15, 0.02)); t.rotation.set(PI / 2, PI / 2, 0, 'YXZ'); const e = { bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 };
    dodaj(t, new THREE.ExtrudeGeometry(k, { depth: 0.02, ...e }), zbroja); dodaj(t, new THREE.ExtrudeGeometry(k, { depth: 0.006, bevelEnabled: false }), DREWNO_JEDNOLITE, 0, 0, -0.019).scale.set(0.94, 0.94, 1); dodaj(t, new THREE.ExtrudeGeometry(k, { depth: 0.012, bevelEnabled: false }), tkanina, 0, 0, 0.026).scale.set(0.9, 0.9, 1);
    dodaj(t, pudlo(0.05, 0.5, 0.012), znak, 0, -0.02, 0.042); dodaj(t, pudlo(0.32, 0.05, 0.012), znak, 0, 0.08, 0.042); dodaj(t, kula(0.045), ZLOTO, 0, 0.08, 0.04).scale.z = 0.6;
  }
  // Nogi: biodro, kolano, but
  for (const [n, z] of [['P', -1], ['L', 1]]) {
    const b = (c['noga' + n] = grupa(cialo, z * 0.105 * gr, -0.04)); dodaj(b, new THREE.CapsuleGeometry(0.082 * gr, 0.26, 4, 12), kolczuga, 0, -0.2); if (o.stal) dodaj(b, walec(0.1 * gr, 0.08 * gr, 0.26), zbroja, 0, -0.2, 0.008);
    const k = (c['kolano' + n] = grupa(b, 0, -0.43)); dodaj(k, kula(0.077), zbroja, 0, 0, 0.012); dodaj(k, walec(0.075 * gr, 0.055 * gr, 0.36), o.stal ? zbroja : SKORA, 0, -0.21); dodaj(k, pudlo(0.11, 0.08, 0.26), o.stal ? zbroja : SKORA, 0, -0.435, 0.05); dodaj(k, new THREE.ConeGeometry(0.055, 0.1, 8), o.stal ? zbroja : SKORA, 0, -0.44, 0.22, PI / 2);
  }
  g.scale.setScalar(wys / 1.8);
  return { grupa: g, ...c, bron: null, typ: null, faza: los() * 6, chod: 0, blysk: 0, materialy: [zbroja, tkanina, kolczuga] };
}
export function trzymaj(p, typ) {
  if (p.typ === typ) return; p.bron?.removeFromParent(); p.typ = typ; p.bron = null;
  if (typ && typ !== 'piesc') { p.bron = modelBroni(typ); (typ === 'luk' ? p.dlonL : p.dlonP).add(p.bron); if (typ === 'luk') p.bron.rotation.x = PI / 2; }
  if (p.tarcza) p.tarcza.visible = typ !== 'luk';
}
const plynnie = (a, b, t) => a + (b - a) * t, gladko = (t) => { t = max(0, min(1, t)); return t * t * (3 - 2 * t); };

// a: { v: prędkość, rodzaj: null|'cios'|'rzut'|'luk'|'unik'|'ogluszony', t: 0..1 przed trafieniem, 1..2 po, seria }
export function animuj(p, a, dt) {
  p.chod = plynnie(p.chod, min(1, a.v / 4), min(1, dt * 10)); p.faza += dt * (3 + a.v * 1.7);
  const s = sin(p.faza), k = p.chod, oddech = sin(p.faza * 0.5) * 0.02, wst = a.wstecz ? -1 : 1;
  const c = { tx: 0.06 * k, ty: s * 0.1 * k, rPx: -0.35 + s * 0.4 * k, rPz: -0.12, rPy: 0, lP: -0.85, rLx: p.typ === 'luk' ? -0.5 : -0.45 - s * 0.25 * k, rLz: 0.14, rLy: 0, lL: p.typ === 'luk' ? -0.5 : -1.15, dP: 0.2, cy: 0 };
  let przed = 0, po = 0; if (a.rodzaj) { przed = gladko(a.t); po = a.t > 1 ? gladko((a.t - 1) * 1.15) : 0; }
  if (a.rodzaj === 'cios') {
    const cios = gladko((a.t - 0.55) / 0.6);
    if (p.typ === 'maczuga') { c.rPx = plynnie(plynnie(c.rPx, -3, przed), -0.7, cios); c.lP = plynnie(-1.1, -0.15, cios); c.tx = plynnie(-0.2 * przed, 0.5, cios); c.ty = plynnie(0.3, -0.25, cios); c.dP = plynnie(0.2, 1.1, cios); }
    else if (p.typ === 'miecz') { const z = a.seria % 2 ? 1 : -1; c.ty = z * plynnie(-1 * przed, 0.95, cios); c.rPx = plynnie(-1.5, -1.45, cios); c.rPy = z * plynnie(-0.7, 0.65, cios); c.lP = plynnie(-0.9, -0.12, cios); c.dP = 1.35; c.tx = 0.18 * cios; }
    else { c.ty = plynnie(-0.5 * przed, 0.6, cios); c.rPx = plynnie(-0.6, -1.55, cios); c.lP = plynnie(-2, -0.1, cios); }
    for (const q of ['tx', 'ty', 'rPy']) c[q] *= 1 - po; c.rPx = plynnie(c.rPx, -0.35, po); c.lP = plynnie(c.lP, -0.85, po); c.dP = plynnie(c.dP, 0.2, po);
  }
  if (a.rodzaj === 'rzut') { const r = gladko((a.t - 0.4) / 0.6); c.rPx = plynnie(plynnie(plynnie(c.rPx, -3.1, przed), -1.1, r), -0.35, po); c.lP = plynnie(-1.6, -0.2, r); c.ty = plynnie(-0.6, 0.6, r) * (1 - po); c.tx = 0.3 * r * (1 - po); }
  if (a.rodzaj === 'luk') { c.rLx = -PI / 2 - (a.pochyl ?? 0); c.lL = 0; c.rLy = -0.15; c.ty = -0.35; c.rPx = -1.5 - (a.pochyl ?? 0); c.rPy = 0.65 - a.t * 0.45; c.lP = -0.7 - a.t * 1.55; }
  if (a.rodzaj === 'ogluszony') { c.tx = -0.35; c.rPx = 0.4; c.rLx = 0.3; c.rPz = -0.7; c.rLz = 0.7; }
  const q = min(1, dt * (a.rodzaj ? 28 : 14)), u = (o, os, v) => { o.rotation[os] = plynnie(o.rotation[os], v, q); };
  u(p.tulow, 'x', c.tx + oddech); u(p.tulow, 'y', c.ty); u(p.ramieP, 'x', c.rPx); u(p.ramieP, 'z', c.rPz); u(p.ramieP, 'y', c.rPy); u(p.lokiecP, 'x', c.lP); u(p.ramieL, 'x', c.rLx); u(p.ramieL, 'z', c.rLz); u(p.ramieL, 'y', c.rLy); u(p.lokiecL, 'x', c.lL); u(p.dlonP, 'x', c.dP); u(p.glowa, 'y', -c.ty * 0.7);
  p.nogaP.rotation.x = -s * 0.75 * k * wst; p.nogaL.rotation.x = s * 0.75 * k * wst; p.kolanoP.rotation.x = max(0, cos(p.faza)) * 1.1 * k + 0.05; p.kolanoL.rotation.x = max(0, -cos(p.faza)) * 1.1 * k + 0.05;
  p.cialo.position.y = 0.95 - abs(s) * 0.045 * k; p.przod.rotation.x = -abs(s) * 0.5 * k; p.tyl.rotation.x = abs(s) * 0.45 * k; if (p.plaszcz) p.plaszcz.rotation.x = 0.06 + k * 0.45 + sin(p.faza * 0.7) * 0.05;
  if (a.rodzaj === 'unik') { p.cialo.rotation.x = a.t * PI * 2; p.cialo.position.y = 0.6; p.nogaP.rotation.x = p.nogaL.rotation.x = -1.6; p.kolanoP.rotation.x = p.kolanoL.rotation.x = 1.9; } else p.cialo.rotation.x = 0;
  if (p.typ === 'luk') { const n = a.rodzaj === 'luk' ? a.t : 0, z = -0.13 - n * 0.42, g = p.bron.userData; g.cieciwa.geometry.attributes.position.setZ(1, z); g.cieciwa.geometry.attributes.position.needsUpdate = true; g.strzala.visible = n > 0; g.strzala.position.z = z + 0.12; }
  p.blysk = max(0, p.blysk - dt * 6); for (const m of p.materialy) m.emissive.setRGB(p.blysk * 0.4, p.blysk * 0.08, p.blysk * 0.05);
}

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
