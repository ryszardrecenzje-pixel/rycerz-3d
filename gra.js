import * as THREE from 'three';
import { ARENA, FILARY, BRONIE, RYCERZ, WROGOWIE, CEL_FALI, SZARZA } from './dane.js';
import { nowySwiat, krok, bronGracza, najblizszaBron, celZPomoca, namierz } from './logika.js';
import { postac, trzymaj, animuj, odetnij, KREW, PLUSK } from './postac.js';
import { modelBroni } from './bronie.js';
import { zbudujArene } from './arena.js';

const $ = (q) => document.querySelector(q), { PI, sin, cos, min, max } = Math, KROK = 1 / 60, KLUCZ = 'rycerz3d-rekord';
const rysownik = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
rysownik.shadowMap.enabled = true; rysownik.shadowMap.type = THREE.PCFShadowMap; rysownik.toneMapping = THREE.ACESFilmicToneMapping; rysownik.toneMappingExposure = 1.05;
document.body.prepend(rysownik.domElement);
const scena = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
scena.fog = new THREE.Fog('#d8b48c', 60, 270);

// Niebo o zachodzie; ta sama kopuła daje odbicia na zbrojach.
const niebo = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { odbicie: { value: 1 }, slonce: { value: new THREE.Vector3(-0.55, 0.42, 0.5).normalize() } },
  vertexShader: 'varying vec3 k; void main(){ k = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 k; uniform vec3 slonce; uniform float odbicie;
    float l(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
    float s(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(l(i), l(i+vec2(1,0)), f.x), mix(l(i+vec2(0,1)), l(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 d = normalize(k); float h = max(d.y, 0.); vec3 c = mix(vec3(.95,.62,.36), vec3(.2,.36,.62), smoothstep(0., .5, h)); vec2 p = d.xz / (h + .16) * 1.6; float ch = s(p)*.5 + s(p*2.1)*.28 + s(p*4.3)*.14 + s(p*9.)*.08;
    c = mix(c, vec3(1., .82, .66), smoothstep(.48, .8, ch) * .75 * smoothstep(.02, .2, h)); float o = max(dot(d, slonce), 0.); c += vec3(1., .7, .4) * (pow(o, 12.) * .35 + pow(o, 900.) * 6.); if (odbicie > .5) { c *= .8; c = mix(vec3(.1,.075,.05) + vec3(.1,.07,.04) * step(.5, fract(atan(d.x, d.z) * 3.)), c, smoothstep(.2, .3, d.y)); } gl_FragColor = vec4(d.y < 0. ? vec3(.32,.24,.16) : c, 1.); }` }));
const scNieba = new THREE.Scene(); scNieba.add(niebo); // w odbiciach zbroi widać też ciemne mury areny
scena.environment = new THREE.PMREMGenerator(rysownik).fromScene(scNieba, 0.02, 1, 500).texture; scena.environmentIntensity = 0.7; niebo.material.uniforms.odbicie.value = 0; scena.add(niebo);
scena.add(new THREE.HemisphereLight('#b9cbe8', '#7a5a38', 0.5));
const slonce = new THREE.DirectionalLight('#ffd9a6', 3); slonce.position.set(-33, 30, 30); slonce.castShadow = true; slonce.shadow.mapSize.set(2048, 2048); Object.assign(slonce.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 95 }); slonce.shadow.bias = -0.0004; slonce.shadow.normalBias = 0.03; scena.add(slonce);
const arena = zbudujArene(scena);

// ---------- stan widoku ----------
let s = nowySwiat(), gra = false, yaw = 0, pochyl = -0.12, wstrzas = 0, zapal = 0, zapas = 0, zatrzymanie = 0, rekord = 0;
try { rekord = +localStorage.getItem(KLUCZ) || 0; } catch { /* bez zapisu */ }
const rycerz = postac(scena, 'rycerz', 1.85);
const wrogowie = new Map(), pociski = new Map(), lezace = new Map(), padajacy = [];
let cel = { x: 0, y: 1, z: 10 }, wrogCel = null, kc = 0, bezMyszy = 9, autoKam = true; // kc: kąt ciała; bezMyszy: sekundy od ostatniego ruchu myszy

// ---------- sterowanie ----------
const kl = new Set(), jednorazowe = {}, bufor = { atak: 0, rzut: 0, unik: 0 }; let mysz = false; // bufor: przycisk wciśnięty za wcześnie czeka na swoją kolej
const naciskaj = (co) => { bufor[co] = 0.35; };
addEventListener('keydown', (e) => {
  if (!gra) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.code === 'Escape') return pauza();
  kl.add(e.code); if (e.repeat) return;
  if (['Space', 'KeyL', 'ShiftLeft', 'ShiftRight'].includes(e.code)) naciskaj('unik');
  if (e.code === 'KeyJ') naciskaj('atak'); if (e.code === 'KeyK') naciskaj('rzut'); if (e.code === 'KeyE') jednorazowe.podnies = true;
  if (e.code === 'KeyQ') { autoKam = !autoKam; komunikat(autoKam ? 'Kamera podąża za wrogiem' : 'Kamera tylko z myszy', 1200); }
  const n = /^Digit([123])$/.exec(e.code); if (n) jednorazowe.miejsce = n[1] - 1;
});
addEventListener('keyup', (e) => kl.delete(e.code));
addEventListener('mousedown', (e) => { if (!gra) return; if (e.button === 0) { mysz = true; naciskaj('atak'); } if (e.button === 2) naciskaj('rzut'); });
addEventListener('mouseup', (e) => { if (e.button === 0) mysz = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (!gra) return; bezMyszy = 0; yaw -= e.movementX * 0.0024; pochyl = max(-0.85, min(0.55, pochyl - e.movementY * 0.002)); });
addEventListener('wheel', (e) => { const n = s.gracz.bronie.length; if (gra && n) jednorazowe.miejsce = (s.gracz.wybrana + (e.deltaY > 0 ? 1 : n - 1)) % n; }, { passive: true });
addEventListener('blur', () => pauza());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pauza(); });
const roznica = (a, b) => Math.atan2(sin(a - b), cos(a - b));
function wejscie(dt) {
  const g = s.gracz, w = (k) => (kl.has(k) ? 1 : 0), p = w('KeyW') - w('KeyS'), b = w('KeyD') - w('KeyA'), obrot = w('ArrowLeft') - w('ArrowRight');
  bezMyszy += dt; if (obrot || w('ArrowUp') || w('ArrowDown')) bezMyszy = 0;
  yaw += obrot * dt * 2.6; pochyl = max(-0.85, min(0.55, pochyl + (w('ArrowUp') - w('ArrowDown')) * dt * 1.2));
  const dx = sin(yaw) * p - cos(yaw) * b, dz = cos(yaw) * p + sin(yaw) * b, luk = bronGracza(g) === 'luk';
  wrogCel = namierz(s, wrogCel);
  const daleki = wrogCel ?? namierz(s, null, 60);
  // Kamera sama wraca za plecy i pilnuje wroga, gdy nikt nie rusza myszą.
  if (autoKam && bezMyszy > 0.6) {
    if (daleki) { const r = roznica(Math.atan2(daleki.x - g.x, daleki.z - g.z) - (luk ? 0.09 : 0), yaw); if (Math.abs(r) > (luk ? 0.01 : 0.12)) yaw += r * min(1, dt * (wrogCel ? 4 : 2)); }
    else if (b) yaw -= b * dt * 0.9;
    pochyl += ((luk && daleki ? -0.05 : -0.14) - pochyl) * min(1, dt * 2);
  }
  // Ciało: przy strzale i rzucie tam, gdzie celownik; w zwarciu do wroga; poza walką w stronę marszu.
  const celuje = g.naciag > 0 || g.akcja?.rodzaj === 'rzut' || bufor.rzut > 0 || (luk && mysz), doWroga = wrogCel && Math.hypot(wrogCel.x - g.x, wrogCel.z - g.z) < (g.akcja ? 5 : 6.5);
  const chce = celuje ? Math.atan2(cel.x - g.x, cel.z - g.z) : doWroga ? Math.atan2(wrogCel.x - g.x, wrogCel.z - g.z) : dx || dz ? Math.atan2(dx, dz) : kc;
  kc += roznica(chce, kc) * min(1, dt * (g.akcja || celuje ? 24 : 13));
  const trzyma = mysz || kl.has('KeyJ'), we = { dx, dz, kat: kc, cel, atak: jednorazowe.miejsce == null && (trzyma || (bufor.atak > 0 && !luk)), rzut: bufor.rzut > 0, unik: bufor.unik > 0, ...jednorazowe };
  if (!g.akcja) for (const k in jednorazowe) delete jednorazowe[k]; // zmiana broni w trakcie ciosu czeka na jego koniec
  for (const k in bufor) bufor[k] = max(0, bufor[k] - dt);
  return we;
}
function poKroku() { const g = s.gracz; if (g.akcja?.rodzaj === 'cios') bufor.atak = 0; if (g.akcja?.rodzaj === 'rzut') bufor.rzut = 0; if (g.unik > 0) bufor.unik = 0; }
function menu(tytul, opis, guzik) { $('#menu').hidden = false; $('#tytul').textContent = tytul; $('#opis').textContent = opis; $('#graj').textContent = guzik; $('#rekord').textContent = rekord ? `Rekord: ${rekord} pkt` : ''; $('#graj').focus(); }
function pauza() { if (!gra) return; gra = false; kl.clear(); mysz = false; if (document.pointerLockElement) document.exitPointerLock(); if (s.stan !== 'koniec') menu('Pauza', `Fala ${s.fala}, ${Math.round(s.punkty)} punktów.`, 'Wróć do walki'); }
$('#graj').addEventListener('click', () => {
  if (s.stan === 'koniec') { s = nowySwiat(); yaw = kc = 0; pochyl = -0.12; wrogCel = null; for (const o of wrogowie.values()) o.usun(); wrogowie.clear(); for (const m of [pociski, lezace]) { for (const o of m.values()) scena.remove(o); m.clear(); } for (const q of padajacy) q.p.usun(); padajacy.length = 0; for (const q of kawalki) scena.remove(q.o); kawalki.length = 0; fontanny.length = 0; rycerz.krew.value = 0; plamy.forEach((q) => { q.r = 0; }); plamyBrudne = true; rycerz.grupa.rotation.set(0, 0, 0); }
  $('#menu').hidden = true; gra = true; $('#graj').blur();
  rysownik.domElement.requestPointerLock?.()?.catch?.(() => { /* bez blokady kursora mysz dalej działa */ });
});

// ---------- efekty ----------
const ILE = 260, drobiny = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), ILE), dane = Array.from({ length: ILE }, () => ({ t: 0 })), mac = new THREE.Matrix4(), kol = new THREE.Color(); let nast = 0;
drobiny.frustumCulled = false; for (let i = 0; i < ILE; i++) drobiny.setColorAt(i, kol.set('#fff')); scena.add(drobiny);
function rozprysk(x, y, z, kolor, ile, v = 3, r = 0.05) { for (let i = 0; i < ile; i++) { const k = Math.random() * 6.28, q = v * (0.3 + Math.random()); Object.assign(dane[nast], { x, y, z, vx: sin(k) * q, vy: 1 + Math.random() * v, vz: cos(k) * q, t: 0.4 + Math.random() * 0.4, r: r * (0.5 + Math.random()) }); drobiny.setColorAt(nast, kol.set(kolor)); nast = (nast + 1) % ILE; } drobiny.instanceColor.needsUpdate = true; }
// Krew: krople w locie, plamy na piasku, fontanny z ran i odcięte części ciała.
const ILE_K = 700, krople = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), KREW, ILE_K), kd = Array.from({ length: ILE_K }, () => ({ t: 0 })), ILE_P = 320, geoP = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), siatkaPlam = new THREE.InstancedMesh(geoP, new THREE.MeshStandardMaterial({ color: '#4a0306', map: PLUSK, transparent: true, depthWrite: false, roughness: 0.75, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), ILE_P), plamy = Array.from({ length: ILE_P }, () => ({ x: 0, z: 0, r: 0, max: 0, k: 0 })), fontanny = [], kawalki = [], qt = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), OY = new THREE.Vector3(0, 1, 0);
let nk = 0, np = 0, plamyBrudne = true; krople.frustumCulled = siatkaPlam.frustumCulled = false; siatkaPlam.receiveShadow = true; scena.add(krople, siatkaPlam);
function plama(x, z, r, rosnie = 0) { plamy[np] = { x, z, r: rosnie ? r * 0.15 : r, max: r, k: Math.random() * 6.28, rosnie }; np = (np + 1) % ILE_P; plamyBrudne = true; }
function tryskaj(x, y, z, kat, ile, v, rozrzut = 0.7, gora = 1.4) { for (let i = 0; i < ile; i++) { const a = kat + (Math.random() - 0.5) * 2 * rozrzut, q = v * (0.25 + Math.random()); Object.assign(kd[nk], { x, y, z, vx: sin(a) * q, vy: gora * (Math.random() * 1.6 - 0.2), vz: cos(a) * q, t: 1.6, r: 0.006 + Math.random() ** 3 * 0.024 }); nk = (nk + 1) % ILE_K; } }
function krokKrwi(d) {
  for (const f of fontanny) { f.t -= d; f.o.getWorldPosition(v1); f.o.getWorldQuaternion(qt); v2.set(0, f.znak, 0).applyQuaternion(qt); const puls = 0.55 + 0.45 * sin(f.t * 17), sila = f.t / f.czas; f.reszta += d * 150 * sila * puls; while (f.reszta > 1) { f.reszta--; const q = (1 + Math.random()) * 1.5 * sila * puls; Object.assign(kd[nk], { x: v1.x, y: v1.y, z: v1.z, vx: v2.x * q + (Math.random() - 0.5) * 0.9, vy: v2.y * q + Math.random() * 0.8, vz: v2.z * q + (Math.random() - 0.5) * 0.9, t: 1.5, r: 0.007 + Math.random() ** 2 * 0.017 }); nk = (nk + 1) % ILE_K; } }
  while (fontanny[0]?.t <= 0) fontanny.shift();
  for (let i = 0; i < ILE_K; i++) {
    const p = kd[i]; let r = 0;
    if (p.t > 0) { p.t -= d; p.vy -= 9.8 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; r = p.r; if (p.y < 0.01) { p.t = 0; r = 0; if (Math.random() < 0.3) plama(p.x, p.z, 0.05 + p.r * 9 * Math.random()); } }
    v1.set(p.vx || 0, p.vy || 0, p.vz || 1); const l = v1.length(); qt.setFromUnitVectors(OY, v1.normalize()); mac.compose(v2.set(p.x || 0, p.y || -5, p.z || 0), qt, v1.set(r, r * (1 + min(3.5, l * 0.6)), r)); krople.setMatrixAt(i, mac);
  }
  krople.instanceMatrix.needsUpdate = true;
  for (const p of plamy) if (p.rosnie && p.r < p.max) { p.r = min(p.max, p.r + d * p.max / p.rosnie); plamyBrudne = true; }
  if (plamyBrudne) { plamy.forEach((p, i) => { qt.setFromAxisAngle(OY, p.k); mac.compose(v1.set(p.x, 0.012 + i * 0.00004, p.z), qt, v2.set(p.r * 2, 1, p.r * 2)); siatkaPlam.setMatrixAt(i, mac); }); siatkaPlam.instanceMatrix.needsUpdate = true; plamyBrudne = false; }
  for (const q of kawalki) {
    q.t += d; const o = q.o.position; if (q.lezy) continue;
    q.vy -= 9.8 * d; o.x += q.vx * d; o.y += q.vy * d; o.z += q.vz * d; q.o.rotateOnWorldAxis(q.os, q.w * d);
    const R = Math.hypot(o.x, o.z); if (R > ARENA - 0.3) { o.x *= (ARENA - 0.3) / R; o.z *= (ARENA - 0.3) / R; q.vx *= -0.3; q.vz *= -0.3; }
    if (o.y < q.r) { o.y = q.r; if (q.vy < -1) plama(o.x, o.z, 0.1 + Math.random() * 0.12); q.vy *= -0.32; q.vx *= 0.6; q.vz *= 0.6; q.w *= 0.55; if (Math.abs(q.vy) < 0.35) { q.lezy = true; v1.set(0, 1, 0).applyQuaternion(q.o.quaternion); if (!q.glowa) { qt.setFromUnitVectors(v1, v2.set(v1.x, 0, v1.z).normalize()); q.o.quaternion.premultiply(qt); } plama(o.x, o.z, 0.24, 2); } }
  }
  while (kawalki.length > 14) scena.remove(kawalki.shift().o);
}
krokKrwi(0);
// Modele i shadery wrogów powstają przed startem, żeby gra nie zacinała się przy ich pierwszym wejściu.
{ const zapas = Object.keys(WROGOWIE).map((r) => { const p = postac(scena, r); trzymaj(p, WROGOWIE[r].bron); return p; }); rysownik.compile(scena, kamera); for (const p of zapas) { p.grupa.removeFromParent(); for (const q of p.tkaniny) q.siatka.removeFromParent(); } }
function utnij(p, czesc, kat) {
  const u = odetnij(p, czesc); if (!u) return;
  const gl = czesc === 'glowa', b = kat + PI / 2 * (Math.random() < 0.5 ? 1 : -1); u.rana.getWorldPosition(v1);
  kawalki.push({ o: u.obiekt, vx: sin(kat) * 1.6 + sin(b) * 1.3, vy: gl ? 3.4 : 2.4, vz: cos(kat) * 1.6 + cos(b) * 1.3, w: 5 + Math.random() * 6, os: new THREE.Vector3(cos(kat), 0.3, -sin(kat)).normalize(), r: gl ? 0.1 : 0.06, t: 0, glowa: gl });
  tryskaj(v1.x, v1.y, v1.z, kat, 70, 3.2, 1.2, 2.2); fontanny.push({ o: u.rana, t: gl ? 3.2 : 2.4, czas: gl ? 3.2 : 2.4, znak: gl ? 1 : -1, reszta: 0 });
}
const smugi = [];
function smuga(typ, kierunek) { const b = BRONIE[typ], m = new THREE.Mesh(new THREE.RingGeometry(b.zasieg * 0.45, b.zasieg, 28, 1, PI / 2 - b.luk, b.luk * 2), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); m.rotation.set(-PI / 2 + PI, 0, 0); const g = new THREE.Group(); g.add(m); g.position.set(s.gracz.x, 1.15, s.gracz.z); g.rotation.set(0, s.gracz.kat, kierunek * 0.25, 'YXZ'); scena.add(g); smugi.push({ g, m, t: 0.14 }); }
let czasKom; function komunikat(t, ms = 2600) { const k = $('#komunikat'); k.textContent = t; k.style.opacity = 1; clearTimeout(czasKom); czasKom = setTimeout(() => { k.style.opacity = 0; }, ms); }
const NAZWY = { strzaly: 'Strzały', mikstura: 'Mikstura życia' };
function reaguj(e) {
  const w = wrogowie.get(e.id);
  if (e.typ === 'trafienie') { const tnie = e.bron === 'miecz' || e.bron === 'strzala', kr = tnie ? 1 : 0.6; if (w) { w.krew.value = min(1, w.krew.value + 0.3 * kr); w.szarpniecie = 5 + e.ile * 0.08; } tryskaj(e.x - sin(e.kat) * 0.15, e.y, e.z - cos(e.kat) * 0.15, e.kat, Math.round((tnie ? 46 : 26) * (e.glowa ? 1.7 : 1)), 2.8); tryskaj(e.x, e.y, e.z, e.kat + PI, 10, 1.6, 1.3); rozprysk(e.x, e.y, e.z, '#ffd890', 6, 5, 0.012); if (rycerz.krewBroni && e.bron === s.gracz.akcja?.bron) { rycerz.krewBroni.value = min(1, rycerz.krewBroni.value + 0.28); rycerz.krew.value = min(0.75, rycerz.krew.value + 0.035); } wstrzas = max(wstrzas, e.ile > 50 ? 0.12 : 0.05); zatrzymanie = e.ile > 50 ? 0.06 : 0.025; if (e.glowa) komunikat('W głowę!', 700); $('#celownik').style.transform = 'scale(1.6)'; setTimeout(() => { $('#celownik').style.transform = ''; }, 90); }
  if (e.typ === 'uciecie' && w) { utnij(w, e.czesc, e.kat); zapal = 1; zatrzymanie = 0.09; }
  if (e.typ === 'smierc' && w) { wrogowie.delete(e.id); w.pasek.visible = false; padajacy.push({ p: w, t: 0, kat: e.kat }); zapal = 1; }
  if (e.typ === 'bol') { wstrzas = 0.2; rycerz.szarpniecie = 7; rycerz.krew.value = min(0.85, rycerz.krew.value + 0.08); tryskaj(s.gracz.x, 1.25, s.gracz.z, e.kat, 24, 2.2); $('#bol').style.opacity = 0.9; }
  if (e.typ === 'uderzenie') rozprysk(e.x, e.y, e.z, '#b3935f', 6, 2, 0.04);
  if (e.typ === 'fala') komunikat(e.boss ? `Fala ${e.nr}: nadchodzi Czarny Rycerz!` : `Fala ${e.nr}`);
  if (e.typ === 'poFali') { zapal = 1; komunikat(e.korona ? 'Korona jest Twoja! Walcz dalej o rekord.' : `Fala ${e.nr} pokonana`, e.korona ? 6000 : 2600); zapiszRekord(); }
  if (e.typ === 'zebrano') komunikat(`${BRONIE[e.co]?.nazwa ?? NAZWY[e.co]}${e.ile > 1 ? ` +${e.ile}` : ''}`, 900);
  if (e.typ === 'brakStrzal') komunikat('Brak strzał! Rzuć łukiem albo zmień broń.', 1400);
  if (e.typ === 'koniec') { zapiszRekord(); setTimeout(() => { gra = false; document.exitPointerLock?.(); menu('Poległeś', `Dotarłeś do fali ${s.fala}. Pokonani: ${s.pokonani}. Punkty: ${Math.round(s.punkty)}.${s.fala > CEL_FALI ? ' Korona była Twoja!' : ''}`, 'Walcz od nowa'); }, 1700); }
}
function zapiszRekord() { if (s.punkty > rekord) { rekord = Math.round(s.punkty); try { localStorage.setItem(KLUCZ, rekord); } catch { /* bez zapisu */ } } }

// ---------- synchronizacja modeli ze stanem gry ----------
const matPasek = [new THREE.SpriteMaterial({ color: '#1a0f0c', depthTest: false }), new THREE.SpriteMaterial({ color: '#c8342a', depthTest: false })];
function nowyWrog(w) { const p = postac(scena, w.rodzaj, w.wys), g = (p.pasek = new THREE.Group()); trzymaj(p, w.bron); for (const [i, m] of matPasek.entries()) { const q = new THREE.Sprite(m); q.scale.set(0.8, 0.07, 1); q.renderOrder = 5 + i; g.add(q); } g.position.y = 2.15; g.visible = false; p.grupa.add(g); wrogowie.set(w.id, p); return p; }
function usunBrakujace(mapa, lista) { const id = new Set(lista.map((o) => o.id)); for (const [k, o] of mapa) if (!id.has(k)) { scena.remove(o.grupa ?? o); mapa.delete(k); } }
const matKrag = new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), matCzerw = new THREE.MeshBasicMaterial({ color: '#ff5a5a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), geoKrag = new THREE.RingGeometry(0.3, 0.38, 32);
function synchronizuj(dt) {
  const g = s.gracz, b = bronGracza(g), a = g.akcja;
  trzymaj(rycerz, a?.rodzaj === 'rzut' && a.wykonana ? null : b);
  rycerz.grupa.position.set(g.x, 0, g.z);
  if (s.stan === 'koniec') { rycerz.grupa.rotation.x = max(-PI / 2, rycerz.grupa.rotation.x - dt * 3); rycerz.grupa.position.y = 0.17 * min(1, -rycerz.grupa.rotation.x); animuj(rycerz, { v: 0, rodzaj: 'trup' }, dt); }
  else {
    rycerz.grupa.rotation.y = g.unik > 0 ? g.katUniku : g.kat;
    const wstecz = cos(g.ruchKat - g.kat) < -0.3;
    animuj(rycerz, g.unik > 0 ? { v: 0, rodzaj: 'unik', t: 1 - g.unik / RYCERZ.unik.czas } : a ? { v: g.predkosc, wstecz, rodzaj: a.rodzaj, seria: a.seria, t: a.t < a.zamach ? a.t / a.zamach : 1 + (a.t - a.zamach) / (a.czas - a.zamach) } : g.naciag > 0 ? { v: g.predkosc, wstecz, rodzaj: 'luk', t: g.naciag, pochyl } : { v: g.predkosc, wstecz }, dt);
  }
  for (const w of s.wrogowie) {
    const p = wrogowie.get(w.id) ?? nowyWrog(w); p.grupa.position.set(w.x, 0, w.z); p.grupa.rotation.y = w.kat;
    trzymaj(p, w.bron); if (w.atak > 0) p.poCiosie = 0.3; else p.poCiosie = max(0, (p.poCiosie ?? 0) - dt);
    const luk = w.bron === 'luk';
    animuj(p, w.ogluszony > 0 ? { v: 0, rodzaj: 'ogluszony', t: 1 } : w.szarza > SZARZA.czas ? { v: 0, rodzaj: 'cios', t: 0.5 } : w.atak > 0 ? { v: 0, rodzaj: luk ? 'luk' : 'cios', seria: w.id, t: luk ? 1 - w.atak / w.zamach : (1 - w.atak / w.zamach) * 0.95 } : p.poCiosie > 0 && !luk ? { v: 0, rodzaj: 'cios', seria: w.id, t: 1 + (1 - p.poCiosie / 0.3) } : { v: w.predkosc }, dt);
    p.pasek.visible = !w.boss && w.hp < w.maxHp; const h = max(0.001, w.hp / w.maxHp); p.pasek.children[1].scale.x = 0.78 * h; p.pasek.children[1].center.x = 0.5 / h;
  }
  for (const p of s.pociski) { let m = pociski.get(p.id); if (!m) { m = modelBroni(p.typ); m.userData.obrot = 0; scena.add(m); pociski.set(p.id, m); } m.position.set(p.x, p.y, p.z); m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); if (p.typ !== 'strzala') { m.userData.obrot += dt * 15; m.rotateX(m.userData.obrot); } }
  usunBrakujace(pociski, s.pociski);
  const bliska = najblizszaBron(s);
  for (const l of s.lezace) {
    let m = lezace.get(l.id);
    if (!m) { m = new THREE.Group(); const k = modelBroni(l.typ), bron = BRONIE[l.typ]; if (l.typ === 'miecz') { k.rotation.x = PI / 2 - 0.2; k.position.y = 0.85; } else if (l.typ === 'maczuga') { k.rotation.x = PI / 2 - 0.35; k.position.y = 0.62; } else if (l.typ === 'luk') { k.rotation.set(0.3, 0, 0); k.position.y = 0.7; } else if (l.typ === 'strzaly') { k.rotation.x = PI / 2 - 0.15; k.position.y = 0.66; } k.traverse((o) => { o.castShadow = true; }); const r = new THREE.Mesh(geoKrag, bron ? matKrag : matCzerw); r.rotation.x = -PI / 2; r.position.y = 0.03; m.add(k, r); m.position.set(l.x, 0, l.z); m.rotation.y = l.id * 1.7; scena.add(m); lezace.set(l.id, m); }
    m.children[1].scale.setScalar((l === bliska ? 1.7 : 1.15) + sin(s.czas * 5) * 0.12);
  }
  usunBrakujace(lezace, s.lezace);
  for (const q of padajacy) {
    q.t += dt; const r = q.p.grupa; r.rotation.set(0, q.kat + PI, 0); r.rotateX((-(min(1, q.t * 1.9) ** 2) * PI) / 2); r.position.y = min(1, q.t * 2) * 0.15 - max(0, q.t - 12) * 0.3;
    if (q.t < 0.45) { r.position.x += sin(q.kat) * dt * 2.4; r.position.z += cos(q.kat) * dt * 2.4; }
    if (!q.plama && q.t > 0.7) { q.plama = true; plama(r.position.x + sin(q.kat) * 1.2, r.position.z + cos(q.kat) * 1.2, 0.75, 5); wstrzas = max(wstrzas, 0.03); }
    if (q.t < 4) animuj(q.p, { v: 0, rodzaj: 'trup' }, dt);
  }
  while (padajacy.length > 7 || padajacy[0]?.t > 13.5) padajacy.shift().p.usun();
  znacznik.visible = !!wrogCel && s.stan !== 'koniec'; if (wrogCel) { znacznik.position.set(wrogCel.x, 0.03, wrogCel.z); znacznik.scale.setScalar(wrogCel.r * 2.6); }
  rycerz.krew.value = max(0, rycerz.krew.value - dt * 0.006);
}
const znacznik = new THREE.Mesh(geoKrag, new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); znacznik.rotation.x = -PI / 2; scena.add(znacznik);
const promien = new THREE.Vector3();
function ustawKamere(dt) {
  const g = s.gracz, k = promien.set(sin(yaw) * cos(pochyl), sin(pochyl), cos(yaw) * cos(pochyl)), napiety = g.naciag > 0 ? 1 : 0, d = 3.3 - napiety * 1.1;
  let x = g.x - k.x * d - cos(yaw) * 0.75, z = g.z - k.z * d + sin(yaw) * 0.75, y = max(0.35, 1.95 - k.y * d);
  const r = Math.hypot(x, z), m = ARENA - 0.1; if (r > m) { x *= m / r; z *= m / r; y += (r - m) * 0.35; }
  // Filar między rycerzem a kamerą: kamera podjeżdża przed niego.
  const ux = x - g.x, uz = z - g.z, dl = ux * ux + uz * uz; let t = 1;
  for (const f of FILARY) { const fx = f.x - g.x, fz = f.z - g.z, p = (fx * ux + fz * uz) / dl, R = f.r + 0.35, wys = R * R - (fx * fx + fz * fz - p * p * dl); if (p > 0 && wys > 0) t = min(t, max(0.3, p - Math.sqrt(wys / dl))); }
  if (t < 1) { x = g.x + ux * t; z = g.z + uz * t; y = 2.1 + (y - 2.1) * t; }
  kamera.position.lerp({ x, y, z }, min(1, dt * 22)); if (wstrzas > 0) { kamera.position.x += (Math.random() - 0.5) * wstrzas; kamera.position.y += (Math.random() - 0.5) * wstrzas; wstrzas = max(0, wstrzas - dt * 0.7); }
  kamera.lookAt(kamera.position.x + k.x, kamera.position.y + k.y, kamera.position.z + k.z);
  kamera.fov += (62 - napiety * 12 * g.naciag - kamera.fov) * min(1, dt * 10); kamera.updateProjectionMatrix();
  cel = celZPomoca(s, kamera.position, k);
}
let hudStan = '';
function hud() {
  const g = s.gracz, boss = s.wrogowie.find((w) => w.boss), zostalo = s.kolejka.length + s.wrogowie.length;
  $('#zdrowie i').style.width = g.hp + '%'; $('#zdrowie b').textContent = `Życie ${Math.ceil(g.hp)}`;
  $('#boss').hidden = !boss; if (boss) { $('#boss span').textContent = boss.nazwa; $('#boss i').style.width = (100 * max(0, boss.hp)) / boss.maxHp + '%'; }
  $('#bol').style.opacity = max(g.hp < 30 ? 0.35 : 0, $('#bol').style.opacity - 0.025);
  const l = s.stan !== 'koniec' && najblizszaBron(s), stan = JSON.stringify([g.bronie, g.wybrana, g.strzaly, l?.typ, s.fala, s.stan, Math.ceil(s.licznik), zostalo, s.punkty]);
  if (stan === hudStan) return; hudStan = stan;
  $('#fala').innerHTML = `${s.fala ? `Fala ${s.fala}` : 'Przygotuj się'}<small>${s.stan === 'przerwa' ? `Następna za ${Math.max(0, Math.ceil(s.licznik))} s` : `Wrogowie: ${zostalo}`} · ${Math.round(s.punkty)} pkt</small>`;
  $('#bronie').innerHTML = Array.from({ length: RYCERZ.miejsca }, (_, i) => `<div class="miejsce ${i === g.wybrana && g.bronie[i] ? 'on' : ''}"><small>${i + 1}</small>${g.bronie[i] ? BRONIE[g.bronie[i]].nazwa : 'puste'}${g.bronie[i] === 'luk' ? ` (${g.strzaly})` : ''}</div>`).join('');
  $('#podpowiedz').innerHTML = l ? `<kbd>E</kbd> ${g.bronie.length < RYCERZ.miejsca ? 'podnieś' : 'zamień na'}: ${BRONIE[l.typ].nazwa}` : '';
}

// ---------- pętla ----------
let jakosc = min(devicePixelRatio, 1.5), wolne = 0; // na słabszych komputerach rozdzielczość sama spada
function rozmiar() { rysownik.setPixelRatio(jakosc); rysownik.setSize(innerWidth, innerHeight); kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); }
addEventListener('resize', rozmiar); rozmiar();
let ostatni = performance.now(), czas = 0;
function klatka(teraz) {
  const dt = min(0.1, (teraz - ostatni) / 1000); ostatni = teraz; czas += dt;
  if (gra) { wolne = dt > 1 / 40 ? wolne + dt : max(0, wolne - dt * 0.5); if (wolne > 2.5 && jakosc > 0.6) { jakosc *= 0.8; wolne = 0; rozmiar(); } }
  if (gra) {
    if (zatrzymanie > 0) zatrzymanie -= dt; else zapas += dt;
    while (zapas >= KROK) { zapas -= KROK; krok(s, KROK, wejscie(KROK)); poKroku(); for (const e of s.zdarzenia) reaguj(e); const a = s.gracz.akcja; if (a?.rodzaj === 'cios' && a.wykonana && !a.smuga) { a.smuga = true; smuga(a.bron, a.seria % 2 ? 1 : -1); } }
  }
  const d = gra ? dt : 0; synchronizuj(d);
  if (!gra && s.czas === 0) { kamera.position.set(sin(czas * 0.12) * 7, 2.4, cos(czas * 0.12) * 7); kamera.lookAt(0, 1.1, 0); animuj(rycerz, { v: 0 }, dt); } else ustawKamere(max(d, 0.001));
  for (let i = 0; i < ILE; i++) { const p = dane[i]; if (p.t > 0) { p.t -= d; p.vy -= 12 * d; p.x += p.vx * d; p.y = max(0.02, p.y + p.vy * d); p.z += p.vz * d; } const r = p.t > 0 ? p.r : 0; mac.makeScale(r, r, r).setPosition(p.x ?? 0, p.y ?? -9, p.z ?? 0); drobiny.setMatrixAt(i, mac); } drobiny.instanceMatrix.needsUpdate = true;
  if (d > 0) krokKrwi(d);
  for (const q of smugi) { q.t -= d; q.m.material.opacity = max(0, q.t / 0.14) * 0.4; if (q.t <= 0) { scena.remove(q.g); q.m.geometry.dispose(); q.m.material.dispose(); } } while (smugi[0]?.t <= 0) smugi.shift();
  zapal = max(0, zapal - dt * 0.4); arena.tlum(czas, zapal);
  for (const [g, l, f] of arena.ognie) { const m = 1 + sin(czas * 13 + f) * 0.12 + sin(czas * 23 + f * 2) * 0.08; g.scale.set(1, m * 1.1, 1); l.intensity = 14 * m; }
  for (const [f, i] of arena.flagi) { const a = f.geometry.attributes.position; for (let j = 0; j < a.count; j++) a.setZ(j, sin(czas * 2.4 + a.getY(j) * 2.2 + i) * 0.09 * (1.15 - a.getY(j)) * 0.5); a.needsUpdate = true; }
  hud(); rysownik.render(scena, kamera); requestAnimationFrame(klatka);
}
menu('Arena Rycerza', $('#opis').textContent, 'Wejdź na arenę'); requestAnimationFrame(klatka);
window.arenaTest = { get s() { return s; }, ustaw(y, p) { yaw = kc = y; pochyl = p; bezMyszy = -1e9; }, rysownik, kamera, rycerz, wrogowie, utnij, scena };
