import * as THREE from 'three';
import { ARENA, BRONIE, RYCERZ, WROGOWIE, CEL_FALI, SZARZA } from './dane.js';
import { nowySwiat, krok, bronGracza, najblizszaBron, punktCelu } from './logika.js';
import { postac, trzymaj, animuj, modelBroni, zbudujArene } from './modele.js';

const $ = (q) => document.querySelector(q), { PI, sin, cos, min, max } = Math, KROK = 1 / 60, KLUCZ = 'rycerz3d-rekord';
const rysownik = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
rysownik.shadowMap.enabled = true; rysownik.shadowMap.type = THREE.PCFShadowMap; rysownik.toneMapping = THREE.ACESFilmicToneMapping; rysownik.toneMappingExposure = 1.05;
document.body.prepend(rysownik.domElement);
const scena = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
scena.fog = new THREE.Fog('#d8b48c', 60, 270);

// Niebo o zachodzie; ta sama kopuła daje odbicia na zbrojach.
const niebo = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { slonce: { value: new THREE.Vector3(-0.55, 0.42, 0.5).normalize() } },
  vertexShader: 'varying vec3 k; void main(){ k = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 k; uniform vec3 slonce;
    float l(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
    float s(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(l(i), l(i+vec2(1,0)), f.x), mix(l(i+vec2(0,1)), l(i+vec2(1,1)), f.x), f.y); }
    void main(){ vec3 d = normalize(k); float h = max(d.y, 0.); vec3 c = mix(vec3(.95,.62,.36), vec3(.2,.36,.62), smoothstep(0., .5, h)); vec2 p = d.xz / (h + .16) * 1.6; float ch = s(p)*.5 + s(p*2.1)*.28 + s(p*4.3)*.14 + s(p*9.)*.08;
    c = mix(c, vec3(1., .82, .66), smoothstep(.48, .8, ch) * .75 * smoothstep(.02, .2, h)); float o = max(dot(d, slonce), 0.); c += vec3(1., .7, .4) * (pow(o, 12.) * .35 + pow(o, 900.) * 6.); gl_FragColor = vec4(d.y < 0. ? vec3(.32,.24,.16) : c, 1.); }` }));
const scNieba = new THREE.Scene(); scNieba.add(niebo); scena.environment = new THREE.PMREMGenerator(rysownik).fromScene(scNieba, 0.02, 1, 500).texture; scena.environmentIntensity = 0.65; scena.add(niebo);
scena.add(new THREE.HemisphereLight('#b9cbe8', '#7a5a38', 0.5));
const slonce = new THREE.DirectionalLight('#ffd9a6', 3); slonce.position.set(-33, 30, 30); slonce.castShadow = true; slonce.shadow.mapSize.set(2048, 2048); Object.assign(slonce.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 95 }); slonce.shadow.bias = -0.0004; slonce.shadow.normalBias = 0.03; scena.add(slonce);
const arena = zbudujArene(scena);

// ---------- stan widoku ----------
let s = nowySwiat(), gra = false, yaw = 0, pochyl = -0.12, wstrzas = 0, zapal = 0, zapas = 0, zatrzymanie = 0, rekord = 0;
try { rekord = +localStorage.getItem(KLUCZ) || 0; } catch { /* bez zapisu */ }
const rycerz = postac('rycerz'); scena.add(rycerz.grupa);
const wrogowie = new Map(), pociski = new Map(), lezace = new Map(), padajacy = [];
let cel = { x: 0, y: 1, z: 10 };

// ---------- sterowanie ----------
const kl = new Set(), jednorazowe = {}; let mysz = false;
addEventListener('keydown', (e) => { if (!gra) return; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.code === 'Escape') return pauza(); kl.add(e.code); if (e.repeat) return; if (e.code === 'Space') jednorazowe.unik = true; if (e.code === 'KeyE') jednorazowe.podnies = true; if (e.code === 'KeyK') jednorazowe.rzut = true; const n = /^Digit([123])$/.exec(e.code); if (n) jednorazowe.miejsce = n[1] - 1; });
addEventListener('keyup', (e) => kl.delete(e.code));
addEventListener('mousedown', (e) => { if (!gra) return; if (e.button === 0) mysz = true; if (e.button === 2) jednorazowe.rzut = true; });
addEventListener('mouseup', (e) => { if (e.button === 0) mysz = false; });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (!gra) return; yaw -= e.movementX * 0.0024; pochyl = max(-0.85, min(0.55, pochyl - e.movementY * 0.002)); });
addEventListener('wheel', (e) => { const n = s.gracz.bronie.length; if (gra && n) jednorazowe.miejsce = (s.gracz.wybrana + (e.deltaY > 0 ? 1 : n - 1)) % n; }, { passive: true });
addEventListener('blur', () => pauza());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pauza(); });
function wejscie(dt) {
  const w = (k) => (kl.has(k) ? 1 : 0), p = w('KeyW') - w('KeyS'), b = w('KeyD') - w('KeyA');
  yaw += (w('ArrowLeft') - w('ArrowRight')) * dt * 2.4; pochyl = max(-0.85, min(0.55, pochyl + (w('ArrowUp') - w('ArrowDown')) * dt * 1.2));
  const we = { dx: sin(yaw) * p - cos(yaw) * b, dz: cos(yaw) * p + sin(yaw) * b, kat: yaw, cel, atak: mysz || kl.has('KeyJ'), ...jednorazowe };
  for (const k in jednorazowe) delete jednorazowe[k];
  return we;
}
function menu(tytul, opis, guzik) { $('#menu').hidden = false; $('#tytul').textContent = tytul; $('#opis').textContent = opis; $('#graj').textContent = guzik; $('#rekord').textContent = rekord ? `Rekord: ${rekord} pkt` : ''; $('#graj').focus(); }
function pauza() { if (!gra) return; gra = false; kl.clear(); mysz = false; if (document.pointerLockElement) document.exitPointerLock(); if (s.stan !== 'koniec') menu('Pauza', `Fala ${s.fala}, ${Math.round(s.punkty)} punktów.`, 'Wróć do walki'); }
$('#graj').addEventListener('click', () => {
  if (s.stan === 'koniec') { s = nowySwiat(); yaw = 0; pochyl = -0.12; for (const m of [wrogowie, pociski, lezace]) { for (const o of m.values()) scena.remove(o.grupa ?? o); m.clear(); } rycerz.grupa.rotation.set(0, 0, 0); }
  $('#menu').hidden = true; gra = true; $('#graj').blur();
  rysownik.domElement.requestPointerLock?.()?.catch?.(() => { /* bez blokady kursora mysz dalej działa */ });
});

// ---------- efekty ----------
const ILE = 260, drobiny = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.8 }), ILE), dane = Array.from({ length: ILE }, () => ({ t: 0 })), mac = new THREE.Matrix4(), kol = new THREE.Color(); let nast = 0;
drobiny.frustumCulled = false; for (let i = 0; i < ILE; i++) drobiny.setColorAt(i, kol.set('#fff')); scena.add(drobiny);
function rozprysk(x, y, z, kolor, ile, v = 3, r = 0.05) { for (let i = 0; i < ile; i++) { const k = Math.random() * 6.28, q = v * (0.3 + Math.random()); Object.assign(dane[nast], { x, y, z, vx: sin(k) * q, vy: 1 + Math.random() * v, vz: cos(k) * q, t: 0.4 + Math.random() * 0.4, r: r * (0.5 + Math.random()) }); drobiny.setColorAt(nast, kol.set(kolor)); nast = (nast + 1) % ILE; } drobiny.instanceColor.needsUpdate = true; }
const smugi = [];
function smuga(typ, kierunek) { const b = BRONIE[typ], m = new THREE.Mesh(new THREE.RingGeometry(b.zasieg * 0.45, b.zasieg, 28, 1, PI / 2 - b.luk, b.luk * 2), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })); m.rotation.set(-PI / 2 + PI, 0, 0); const g = new THREE.Group(); g.add(m); g.position.set(s.gracz.x, 1.15, s.gracz.z); g.rotation.set(0, s.gracz.kat, kierunek * 0.25, 'YXZ'); scena.add(g); smugi.push({ g, m, t: 0.14 }); }
let czasKom; function komunikat(t, ms = 2600) { const k = $('#komunikat'); k.textContent = t; k.style.opacity = 1; clearTimeout(czasKom); czasKom = setTimeout(() => { k.style.opacity = 0; }, ms); }
const NAZWY = { strzaly: 'Strzały', mikstura: 'Mikstura życia' };
function reaguj(e) {
  const w = wrogowie.get(e.id);
  if (e.typ === 'trafienie') { if (w) w.blysk = 1; rozprysk(e.x, e.y, e.z, '#8c1512', e.glowa ? 18 : 9); rozprysk(e.x, e.y, e.z, '#ffd890', 5, 5, 0.025); wstrzas = max(wstrzas, e.ile > 50 ? 0.12 : 0.05); zatrzymanie = e.ile > 50 ? 0.06 : 0.025; if (e.glowa) komunikat('W głowę!', 700); $('#celownik').style.transform = 'scale(1.6)'; setTimeout(() => { $('#celownik').style.transform = ''; }, 90); }
  if (e.typ === 'smierc' && w) { wrogowie.delete(e.id); w.pasek.visible = false; padajacy.push({ p: w, t: 0, kat: e.kat }); zapal = 1; }
  if (e.typ === 'bol') { wstrzas = 0.2; $('#bol').style.opacity = 0.9; }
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
function nowyWrog(w) { const p = postac(w.rodzaj, w.wys), g = (p.pasek = new THREE.Group()); trzymaj(p, w.bron); for (const [i, m] of matPasek.entries()) { const q = new THREE.Sprite(m); q.scale.set(0.8, 0.07, 1); q.renderOrder = 5 + i; g.add(q); } g.position.y = 2.15; g.visible = false; p.grupa.add(g); scena.add(p.grupa); wrogowie.set(w.id, p); return p; }
function usunBrakujace(mapa, lista) { const id = new Set(lista.map((o) => o.id)); for (const [k, o] of mapa) if (!id.has(k)) { scena.remove(o.grupa ?? o); mapa.delete(k); } }
const matKrag = new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), matCzerw = new THREE.MeshBasicMaterial({ color: '#ff5a5a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), geoKrag = new THREE.RingGeometry(0.3, 0.38, 32);
function synchronizuj(dt) {
  const g = s.gracz, b = bronGracza(g), a = g.akcja;
  trzymaj(rycerz, a?.rodzaj === 'rzut' && a.wykonana ? null : b);
  rycerz.grupa.position.set(g.x, 0, g.z);
  if (s.stan === 'koniec') { rycerz.grupa.rotation.x = max(-PI / 2, rycerz.grupa.rotation.x - dt * 3); rycerz.grupa.position.y = 0.15 * min(1, -rycerz.grupa.rotation.x); }
  else {
    rycerz.grupa.rotation.y = g.unik > 0 ? g.katUniku : g.kat;
    const wstecz = cos(g.ruchKat - g.kat) < -0.3;
    animuj(rycerz, g.unik > 0 ? { v: 0, rodzaj: 'unik', t: 1 - g.unik / RYCERZ.unik.czas } : a ? { v: g.predkosc, wstecz, rodzaj: a.rodzaj, seria: a.seria, t: a.t < a.zamach ? a.t / a.zamach : 1 + (a.t - a.zamach) / (a.czas - a.zamach) } : g.naciag > 0 ? { v: g.predkosc, wstecz, rodzaj: 'luk', t: g.naciag, pochyl } : { v: g.predkosc, wstecz }, dt);
  }
  for (const w of s.wrogowie) {
    const p = wrogowie.get(w.id) ?? nowyWrog(w); p.grupa.position.set(w.x, 0, w.z); p.grupa.rotation.y = w.kat;
    if (w.atak > 0) p.poCiosie = 0.3; else p.poCiosie = max(0, (p.poCiosie ?? 0) - dt);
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
  for (const q of padajacy) { q.t += dt; const r = q.p.grupa; r.rotation.set(0, q.kat + PI, 0); r.rotateX((-(min(1, q.t * 2.6) ** 2) * PI) / 2); r.position.y = q.t > 3 ? -(q.t - 3) * 0.5 : min(1, q.t * 2) * 0.14; if (q.t < 0.4) { r.position.x += sin(q.kat) * dt * 3; r.position.z += cos(q.kat) * dt * 3; } if (q.t > 4) { scena.remove(r); r.traverse((o) => o.geometry?.dispose()); } }
  while (padajacy[0]?.t > 4) padajacy.shift();
}
const promien = new THREE.Vector3();
function ustawKamere(dt) {
  const g = s.gracz, k = promien.set(sin(yaw) * cos(pochyl), sin(pochyl), cos(yaw) * cos(pochyl)), napiety = g.naciag > 0 ? 1 : 0, d = 3.7 - napiety * 1.1;
  let x = g.x - k.x * d - cos(yaw) * 0.75, z = g.z - k.z * d + sin(yaw) * 0.75, y = max(0.35, 1.95 - k.y * d);
  const r = Math.hypot(x, z), m = ARENA - 0.1; if (r > m) { x *= m / r; z *= m / r; y += (r - m) * 0.35; }
  kamera.position.lerp({ x, y, z }, min(1, dt * 22)); if (wstrzas > 0) { kamera.position.x += (Math.random() - 0.5) * wstrzas; kamera.position.y += (Math.random() - 0.5) * wstrzas; wstrzas = max(0, wstrzas - dt * 0.7); }
  kamera.lookAt(kamera.position.x + k.x, kamera.position.y + k.y, kamera.position.z + k.z);
  kamera.fov += (62 - napiety * 12 * g.naciag - kamera.fov) * min(1, dt * 10); kamera.updateProjectionMatrix();
  cel = punktCelu(s, kamera.position, k);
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
    while (zapas >= KROK) { zapas -= KROK; krok(s, KROK, wejscie(KROK)); for (const e of s.zdarzenia) reaguj(e); const a = s.gracz.akcja; if (a?.rodzaj === 'cios' && a.wykonana && !a.smuga) { a.smuga = true; smuga(a.bron, a.seria % 2 ? 1 : -1); } }
  }
  const d = gra ? dt : 0; synchronizuj(d);
  if (!gra && s.czas === 0) { kamera.position.set(sin(czas * 0.12) * 7, 2.4, cos(czas * 0.12) * 7); kamera.lookAt(0, 1.1, 0); animuj(rycerz, { v: 0 }, dt); } else ustawKamere(max(d, 0.001));
  for (let i = 0; i < ILE; i++) { const p = dane[i]; if (p.t > 0) { p.t -= d; p.vy -= 12 * d; p.x += p.vx * d; p.y = max(0.02, p.y + p.vy * d); p.z += p.vz * d; } const r = p.t > 0 ? p.r : 0; mac.makeScale(r, r, r).setPosition(p.x ?? 0, p.y ?? -9, p.z ?? 0); drobiny.setMatrixAt(i, mac); } drobiny.instanceMatrix.needsUpdate = true;
  for (const q of smugi) { q.t -= d; q.m.material.opacity = max(0, q.t / 0.14) * 0.4; if (q.t <= 0) { scena.remove(q.g); q.m.geometry.dispose(); q.m.material.dispose(); } } while (smugi[0]?.t <= 0) smugi.shift();
  zapal = max(0, zapal - dt * 0.4); arena.tlum(czas, zapal);
  for (const [g, l, f] of arena.ognie) { const m = 1 + sin(czas * 13 + f) * 0.12 + sin(czas * 23 + f * 2) * 0.08; g.scale.set(1, m * 1.1, 1); l.intensity = 14 * m; }
  for (const [f, i] of arena.flagi) { const a = f.geometry.attributes.position; for (let j = 0; j < a.count; j++) a.setZ(j, sin(czas * 2.4 + a.getY(j) * 2.2 + i) * 0.09 * (1.15 - a.getY(j)) * 0.5); a.needsUpdate = true; }
  hud(); rysownik.render(scena, kamera); requestAnimationFrame(klatka);
}
menu('Arena Rycerza', $('#opis').textContent, 'Wejdź na arenę'); requestAnimationFrame(klatka);
window.arenaTest = { get s() { return s; }, ustaw(y, p) { yaw = y; pochyl = p; }, rysownik };
