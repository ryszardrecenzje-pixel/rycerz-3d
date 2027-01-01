import * as THREE from 'three';
import { PRZESZKODY, PULAPKI, ZAPADNIE, odsun, przeszkodaW, zapadniaW } from './swiat.js';
import { ARENA, BRONIE, RYCERZ, WROGOWIE, CEL_FALI, SZARZA, DARY, PULAPKA, pogodaFali } from './dane.js';
import { nowySwiat, krok, bronGracza, najblizszaBron, celZPomoca, namierz, wybierzDar, dodajGracza, usunGracza, przewiduj } from './logika.js';
import { pakujWe, czytajWe, wezWejscia, dodajWejscia, zmiesc, czytajStan, wpiszStan, plyn } from './pakiet.js';
import { siec, na, wyslij, stworz, dolacz, zakoncz, DOBRY_KOD } from './siec.js';
import { postac, trzymaj, animuj, odetnij, KREW, KOSC, PLUSK } from './postac.js';
import { modelBroni } from './bronie.js';
import { zbudujArene } from './arena.js';
import { Niebo, Obraz, MOKRO } from './grafika.js';
import { Czastki } from './czastki.js';
import { rozluznij, SmugaOstrza, OSTRZE, teren, podloga } from './ruch.js';
import { wczytajSkany } from './skany.js';
import * as dzwiek from './dzwiek.js';
import { AKCJE, domyslne, kodKlawisza, zajety, akcjaKodu, przypisz, odczytaj, nazwaKodu } from './klawisze.js';

const $ = (q) => document.querySelector(q), { PI, sin, cos, min, max } = Math, KROK = 1 / 60, KLUCZ = 'rycerz3d-rekord', KLUCZ_J = 'rycerz3d-jakosc';
const rysownik = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
rysownik.shadowMap.enabled = true; rysownik.shadowMap.type = THREE.PCFShadowMap; rysownik.info.autoReset = true;
document.body.prepend(rysownik.domElement);
const scena = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(62, 1, 0.1, 1000);

let skanyGotowe = false; const zapasowi = []; wczytajSkany(rysownik, (() => { try { return localStorage.getItem('rycerz3d-grafika') !== 'ultra'; } catch { return true; } })()).then(() => { for (const p of zapasowi) { const t = p.typ; trzymaj(p, null); trzymaj(p, t); } skanyGotowe = true; }); // broń w ręku to kopia sprzed skanów, więc trzeba ją wziąć od nowa
const niebo = new Niebo(rysownik, scena), arena = zbudujArene(scena, rysownik), obraz = new Obraz(rysownik), czastki = new Czastki(scena);
const blyskW = new THREE.PointLight('#ff9a40', 0, 26, 1.4); scena.add(blyskW);

// ---------- stan widoku ----------
let s = nowySwiat(), gra = false, yaw = 0, pochyl = -0.12, wstrzas = 0, zapal = 0, zapas = 0, zatrzymanie = 0, rekord = 0;
try { rekord = +localStorage.getItem(KLUCZ) || 0; } catch { /* bez zapisu */ }
const rycerz = postac(scena, 'rycerz', 1.85), towarzysz = postac(scena, 'towarzysz', 1.85), model = (g) => (g === s.gracz ? rycerz : towarzysz); // swój rycerz jest zawsze niebieski, znajomy zielony
let wybor = false, bol = 0; // wybor: otwarty wybór daru
let tempo = 1; // zwolnienie czasu po ostatnim ciosie fali
const smugi = [new SmugaOstrza(scena), new SmugaOstrza(scena)], wrogowie = new Map(), beczki = new Map(), pociski = new Map(), lezace = new Map(), padajacy = [];
let cel = { x: 0, y: 1, z: 10 }, wrogCel = null, kc = 0, bezMyszy = 9, autoKam = true; // kc: kąt ciała; bezMyszy: sekundy od ostatniego ruchu myszy

// ---------- sterowanie ----------
const kl = new Set(), jednorazowe = {}, ciosy = [], bufor = { rzut: 0, unik: 0, skok: 0 }; // bufor: przycisk wciśnięty za wcześnie czeka na swoją kolej
// Ciosy czekają w kolejce w takiej kolejności, w jakiej je wciśnięto, inaczej szybkie J J U gubiłoby środkowy.
const naciskaj = (co) => { if (co in bufor) bufor[co] = 0.35; else if (ciosy.length < 3) ciosy.push({ co, t: 0.35 }); };
let klawisze = domyslne(), uklad = null, nasluch = null; // nasluch: miejsce w menu, które czeka na nowy przycisk
try { klawisze = odczytaj(localStorage.getItem('rycerz3d-klawisze')); } catch { /* bez zapisu */ }
const trzymany = (akcja) => klawisze[akcja].some((k) => kl.has(k));
const nazwa = (akcja) => { const k = klawisze[akcja].find(Boolean); return k ? nazwaKodu(k, uklad) : 'brak przycisku'; };
function wcisnij(kod) {
  const a = akcjaKodu(klawisze, kod); kl.add(kod);
  if (a in bufor || ['atak', 'mocny', 'kop'].includes(a)) naciskaj(a);
  else if (a === 'szal' || a === 'podnies') jednorazowe[a] = true;
  else if (a?.startsWith('bron')) jednorazowe.miejsce = a[4] - 1;
  else if (a === 'autoKam') { autoKam = !autoKam; komunikat(autoKam ? 'Kamera podąża za wrogiem' : 'Kamera tylko z myszy', 1200); }
}
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const kod = kodKlawisza(e);
  if (akcjaKodu(klawisze, kod) === 'dzwiek' && !e.repeat) return komunikat(dzwiek.przelacz() ? 'Dźwięk włączony' : 'Dźwięk wyłączony', 1000);
  if (wybor) { const n = /^(?:Digit|Numpad)([123])$/.exec(e.code); if (n) wezDar(n[1] - 1); return; }
  if (!gra) return;
  if (kod === 'Escape') return pauza();
  if (akcjaKodu(klawisze, kod) && !e.ctrlKey && !e.metaKey) e.preventDefault();
  if (!e.repeat) wcisnij(kod);
});
addEventListener('keyup', (e) => kl.delete(kodKlawisza(e)));
addEventListener('mousedown', (e) => { if (!gra) return; if (e.button) e.preventDefault(); wcisnij('Mysz' + e.button); });
addEventListener('mouseup', (e) => { if (e.button > 2 && (gra || nasluch)) e.preventDefault(); kl.delete('Mysz' + e.button); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('mousemove', (e) => { if (!gra) return; bezMyszy = 0; yaw -= e.movementX * 0.0024; pochyl = max(-0.85, min(0.55, pochyl - e.movementY * 0.002)); });
addEventListener('wheel', (e) => { const n = s.gracz.bronie.length; if (gra && n) jednorazowe.miejsce = (s.gracz.wybrana + (e.deltaY > 0 ? 1 : n - 1)) % n; }, { passive: true });
addEventListener('blur', () => pauza());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) pauza(); });
const roznica = (a, b) => Math.atan2(sin(a - b), cos(a - b));
function wejscie(dt) {
  const g = s.gracz, w = (a) => (trzymany(a) ? 1 : 0), p = w('przod') - w('tyl'), b = w('prawo') - w('lewo'), obrot = w('kamLewo') - w('kamPrawo'), mysz = klawisze.atak.some((k) => k.startsWith('Mysz') && kl.has(k));
  bezMyszy += dt; if (obrot || w('kamGora') || w('kamDol')) bezMyszy = 0;
  yaw += obrot * dt * 2.6; pochyl = max(-0.85, min(0.55, pochyl + (w('kamGora') - w('kamDol')) * dt * 1.2));
  const dx = sin(yaw) * p - cos(yaw) * b, dz = cos(yaw) * p + sin(yaw) * b, luk = bronGracza(g) === 'luk';
  wrogCel = namierz(s, wrogCel);
  const blok = trzymany('blok');
  // Z podniesioną tarczą rycerz zwraca się do tego, kto właśnie uderza.
  if (blok) wrogCel = s.wrogowie.filter((q) => q.atak > 0 || q.szarza > 0).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0] ?? wrogCel;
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
  kc += roznica(chce, kc) * min(1, dt * (g.akcja || celuje || blok ? 24 : 13));
  const trzyma = trzymany('atak'), we = { dx, dz, kat: kc, cel, atak: jednorazowe.miejsce == null && (trzyma || (ciosy[0]?.co === 'atak' && !luk)), blok, mocny: ciosy[0]?.co === 'mocny', kop: ciosy[0]?.co === 'kop', rzut: bufor.rzut > 0, unik: bufor.unik > 0, skok: bufor.skok > 0, ...jednorazowe };
  if (!g.akcja || g.akcja.t >= g.akcja.czas) for (const k in jednorazowe) delete jednorazowe[k]; // zmiana broni w trakcie ciosu czeka na jego koniec
  for (const k in bufor) bufor[k] = max(0, bufor[k] - dt);
  if (!g.akcja || g.akcja.t >= g.akcja.czas) { for (const q of ciosy) q.t -= dt; while (ciosy[0]?.t <= 0 || (luk && ciosy[0]?.co === 'atak')) ciosy.shift(); }
  return we;
}
let ostatniaAkcja = null;
function poKroku() { const g = s.gracz; const id = g.akcja && g.akcja.rodzaj + g.akcja.nr, nowy = id && id !== ostatniaAkcja; ostatniaAkcja = id; if (nowy && g.akcja.rodzaj !== 'rzut') ciosy.shift(); if (g.vy > 0) bufor.skok = 0; if (g.akcja?.rodzaj === 'rzut') bufor.rzut = 0; if (g.unik > 0) { bufor.unik = 0; if (g.unik > 0.3) ciosy.length = 0; } }
function menu(tytul, opis, guzik) { $('#menu').hidden = false; $('#tytul').textContent = tytul; $('#opis').textContent = opis; $('#graj').textContent = guzik; $('#rekord').textContent = rekord ? `Rekord: ${rekord} pkt` : ''; $('#graj').focus(); }
function pauza() { if (!gra || wybor) return; dzwiek.cisza(); gra = false; kl.clear(); if (document.pointerLockElement) document.exitPointerLock(); if (s.stan !== 'koniec') menu('Pauza', `Fala ${s.fala}, ${Math.round(s.punkty)} punktów.`, 'Wróć do walki'); zglosPauze(); }
function pokazDary() {
  wybor = true; kl.clear(); if (document.pointerLockElement) document.exitPointerLock();
  $('#dary div').innerHTML = s.dary.map((id, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd><b>${DARY[id].nazwa}</b><span>${DARY[id].opis}</span></button>`).join(''); $('#dary').hidden = false;
}
function wezDar(i) { if (!s.dary?.[i]) return; if (siec.gosc) { wybranoPo = s.fala; wyslij({ r: 'dar', i }); } else wybierzDar(s, i); wybor = false; $('#dary').hidden = true; dzwiek.graj('dar'); czastki.iskry(s.gracz.x, 1.2, s.gracz.z, 60, 4, [5, 3.6, 1.2]); hudStan = ''; blokadaMyszy(); }
$('#dary').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) wezDar(+b.dataset.i); });
const blokadaMyszy = () => rysownik.domElement.requestPointerLock?.()?.catch?.(() => { /* bez blokady kursora mysz dalej działa */ });
$('#graj').addEventListener('click', () => {
  dzwiek.wlacz();
  if (siec.gosc) { if (!wSwiecie) { wSwiecie = true; wyczysc(); } }
  else if (s.stan === 'koniec') { const k = s.gracze[1]; s = nowySwiat(); kolega.rycerz = k ? dodajGracza(s) : null; nrGry++; wyczysc(); }
  $('#menu').hidden = true; gra = true; $('#graj').blur(); zglosPauze();
  blokadaMyszy();
});
function wstawRycerza(p) { p.rag = null; p.stopy = null; p.krew.value = 0; p.grupa.rotation.set(0, 0, 0); p.cialo.rotation.set(0, 0, 0); for (const q of [p.tulow, p.glowa]) q.rotation.set(0, 0, 0); }
// Nowa walka: znika wszystko, co zostało na ekranie po poprzedniej.
function wyczysc() {
  ostatniaAkcja = null; yaw = kc = 0; pochyl = -0.12; wrogCel = null; for (const o of wrogowie.values()) o.usun(); wrogowie.clear(); for (const m of [pociski, lezace]) { for (const o of m.values()) scena.remove(o); m.clear(); } for (const q of padajacy) q.p.usun(); padajacy.length = 0; for (const m of wbite) m.removeFromParent(); wbite.length = 0; obraz.fal = null; for (const q of kawalki) scena.remove(q.o); kawalki.length = 0; fontanny.length = 0; plamy.forEach((q) => { q.r = 0; }); plamyBrudne = true; wstawRycerza(rycerz); wstawRycerza(towarzysz); tempo = 1; for (const o of beczki.values()) scena.remove(o); beczki.clear(); for (let i = 0; i < ILE_S; i++) siatkaS.setMatrixAt(i, mac.makeScale(0, 0, 0)); siatkaS.instanceMatrix.needsUpdate = true; niebo.ustaw('zachod');
}

// ---------- efekty ----------
const NR_ZAPADNI = new Map(ZAPADNIE.map((p) => [p, PULAPKI.indexOf(p)])); teren.otwarta = (p) => s.pulapki[NR_ZAPADNI.get(p)].stan === 2;
// Wbite strzały zostają w ziemi, murach i ciałach.
const wbite = []; function wbij(x, y, z, k, rodzic) {
  const m = modelBroni('strzala'), d = v1.set(k[0], k[1], k[2]).normalize(); m.quaternion.setFromUnitVectors(v2.set(0, 0, 1), d); m.position.set(x, y, z).addScaledVector(d, -0.56); scena.add(m); if (rodzic) rodzic.attach(m); else m.userData.ziemia = true; m.userData.drga = { t: 0, q: m.quaternion.clone() }; wbite.push(m); if (wbite.length > 50) wbite.shift().removeFromParent();
}
function drganieStrzal(dt) { for (const m of wbite) { const d = m.userData.drga; if (d.t > 0.7) continue; d.t += dt; m.quaternion.copy(d.q); m.rotateX(sin(d.t * 75) * 0.06 * Math.exp(-d.t * 7)); } }
const mac = new THREE.Matrix4();
// Ślady stóp na piasku
const ILE_S = 260, texSlad = (() => { const p = document.createElement('canvas'); p.width = 64; p.height = 128; const c = p.getContext('2d'); c.filter = 'blur(4px)'; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(32, 42, 17, 27, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(32, 97, 13, 16, 0, 0, 7); c.fill(); return new THREE.CanvasTexture(p); })();
const siatkaS = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.36).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0f06', map: texSlad, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), ILE_S); siatkaS.frustumCulled = false; for (let i = 0; i < ILE_S; i++) siatkaS.setMatrixAt(i, mac.makeScale(0, 0, 0)); scena.add(siatkaS); let ns = 0;
function slad(p, moj) {
  for (const q of p.slady ?? []) {
    if (zapadniaW(q.x, q.z, 0.1)) continue; // ślad zawisłby nad otwartym dołem
    mac.makeRotationY(q.kat).setPosition(q.x, 0.008 + ns * 0.00001, q.z); siatkaS.setMatrixAt(ns, mac); siatkaS.instanceMatrix.needsUpdate = true; ns = (ns + 1) % ILE_S;
    if (MOKRO.value < 0.5) czastki.kurz(q.x, q.z, moj ? 2 : 1, 0.5, 0.28); else czastki.iskry(q.x, 0.05, q.z, 3, 1.4, [0.5, 0.6, 0.7]); if (moj) dzwiek.graj('krok');
  }
  p.slady = [];
}
// Krew: krople w locie, plamy na piasku, fontanny z ran i odcięte części ciała.
const ILE_K = 700, krople = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 5), KREW, ILE_K), kd = Array.from({ length: ILE_K }, () => ({ t: 0 })), ILE_P = 320, geoP = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), siatkaPlam = new THREE.InstancedMesh(geoP, new THREE.MeshStandardMaterial({ color: '#4a0306', map: PLUSK, transparent: true, depthWrite: false, roughness: 0.75, envMapIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), ILE_P), plamy = Array.from({ length: ILE_P }, () => ({ x: 0, z: 0, r: 0, max: 0, k: 0 })), fontanny = [], kawalki = [], qt = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), OY = new THREE.Vector3(0, 1, 0);
const matSpal = new THREE.MeshBasicMaterial({ color: '#0a0705', map: PLUSK, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), doRozgrzania = [], rozgrzane = []; let zywe = 1;
let nk = 0, np = 0, plamyBrudne = true; krople.frustumCulled = siatkaPlam.frustumCulled = false; siatkaPlam.receiveShadow = true; scena.add(krople, siatkaPlam);
function plama(x, z, r, rosnie = 0) { if (zapadniaW(x, z, r * 0.5)) return; plamy[np] = { x, z, r: rosnie ? r * 0.15 : r, max: r, k: Math.random() * 6.28, rosnie }; np = (np + 1) % ILE_P; plamyBrudne = true; }
function tryskaj(x, y, z, kat, ile, v, rozrzut = 0.7, gora = 1.4) { for (let i = 0; i < ile; i++) { const a = kat + (Math.random() - 0.5) * 2 * rozrzut, q = v * (0.25 + Math.random()); Object.assign(kd[nk], { dno: y < 0 ? 0.01 - PULAPKA.zapadnia.gleb : 0.01, x, y, z, vx: sin(a) * q, vy: gora * (Math.random() * 1.6 - 0.2), vz: cos(a) * q, t: 1.6, r: 0.006 + Math.random() ** 3 * 0.024 }); nk = (nk + 1) % ILE_K; } }
function krokKrwi(d) {
  for (const f of fontanny) { f.t -= d; f.o.getWorldPosition(v1); f.o.getWorldQuaternion(qt); v2.set(0, f.znak, 0).applyQuaternion(qt); const puls = 0.55 + 0.45 * sin(f.t * 17), sila = f.t / f.czas; f.reszta += d * 150 * sila * puls; while (f.reszta > 1) { f.reszta--; const q = (1 + Math.random()) * 1.5 * sila * puls; Object.assign(kd[nk], { dno: v1.y < 0 ? 0.01 - PULAPKA.zapadnia.gleb : 0.01, x: v1.x, y: v1.y, z: v1.z, vx: v2.x * q + (Math.random() - 0.5) * 0.9, vy: v2.y * q + Math.random() * 0.8, vz: v2.z * q + (Math.random() - 0.5) * 0.9, t: 1.5, r: 0.007 + Math.random() ** 2 * 0.017 }); nk = (nk + 1) % ILE_K; } }
  while (fontanny[0]?.t <= 0) fontanny.shift();
  const leca = kd.some((p) => p.t > 0); if (leca || zywe) for (let i = 0; i < ILE_K; i++) { // ostatni raz liczy się jeszcze po wylądowaniu, żeby krople zniknęły
    const p = kd[i]; let r = 0;
    if (p.t > 0) { p.t -= d; p.vy -= 9.8 * d; p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d; r = p.r; if (p.y < p.dno) { p.t = 0; r = 0; if (p.dno > 0 && Math.random() < 0.3) plama(p.x, p.z, 0.05 + p.r * 9 * Math.random()); } }
    v1.set(p.vx || 0, p.vy || 0, p.vz || 1); const l = v1.length(); qt.setFromUnitVectors(OY, v1.normalize()); mac.compose(v2.set(p.x || 0, p.y || -5, p.z || 0), qt, v1.set(r, r * (1 + min(3.5, l * 0.6)), r)); krople.setMatrixAt(i, mac);
  }
  if (leca || zywe) krople.instanceMatrix.needsUpdate = true; zywe = leca; krople.visible = leca;
  for (const p of plamy) if (p.rosnie && p.r < p.max) { p.r = min(p.max, p.r + d * p.max / p.rosnie); plamyBrudne = true; }
  if (plamyBrudne) { plamy.forEach((p, i) => { qt.setFromAxisAngle(OY, p.k); mac.compose(v1.set(p.x, 0.012 + i * 0.00004, p.z), qt, v2.set(p.r * 2, 1, p.r * 2)); siatkaPlam.setMatrixAt(i, mac); }); siatkaPlam.instanceMatrix.needsUpdate = true; plamyBrudne = false; }
  for (const q of kawalki) {
    q.t += d; const o = q.o.position; if (q.lezy) continue;
    q.vy -= 9.8 * d; o.x += q.vx * d; o.y += q.vy * d; o.z += q.vz * d; q.o.rotateOnWorldAxis(q.os, q.w * d);
    const R = Math.hypot(o.x, o.z); if (R > ARENA - 0.3) { o.x *= (ARENA - 0.3) / R; o.z *= (ARENA - 0.3) / R; q.vx *= -0.3; q.vz *= -0.3; } const dno = podloga(o); if (o.y > -0.1) odsun(o, q.r, o.y); else { const p = zapadniaW(o.x, o.z, 0.5), m = p ? p.r - q.r : 0; if (p) { o.x = p.x + max(-m, min(m, o.x - p.x)); o.z = p.z + max(-m, min(m, o.z - p.z)); } }
    if (o.y < q.r + dno) { o.y = q.r + dno; if (q.vy < -1 && !q.deska) plama(o.x, o.z, 0.1 + Math.random() * 0.12); q.vy *= -0.32; q.vx *= 0.6; q.vz *= 0.6; q.w *= 0.55; if (Math.abs(q.vy) < 0.35) { q.lezy = true; v1.set(0, 1, 0).applyQuaternion(q.o.quaternion); if (!q.glowa) { qt.setFromUnitVectors(v1, v2.set(v1.x, 0, v1.z).normalize()); q.o.quaternion.premultiply(qt); } if (!q.deska) plama(o.x, o.z, 0.24, 2); } }
  }
  while (kawalki.length > 44) usunKawalek(kawalki.shift());
}
krokKrwi(0);
// Modele i shadery wrogów powstają przed startem, żeby gra nie zacinała się przy ich pierwszym wejściu.
{ const zapas = [...Object.keys(WROGOWIE).map((r) => [r, WROGOWIE[r].bron]), ...Object.keys(BRONIE).map((b) => ['rycerz', b])].map(([r, b], i) => { const p = postac(scena, r); trzymaj(p, b); p.grupa.position.set(i - 4, 0, 6); return p; }); zapasowi.push(...zapas); kamera.position.set(0, 2, -4); kamera.lookAt(0, 1, 6); obraz.rozmiar(64, 64); rysownik.setSize(64, 64); obraz.rysuj(scena, kamera, niebo, 0, 0, 0); for (const p of zapas) { p.grupa.removeFromParent(); for (const q of p.tkaniny) q.siatka.removeFromParent(); }
  // Skany zmieniają shadery, dlatego po ich pobraniu każdy wróg i przedmiot rysuje się raz jeszcze w menu, po jednym na klatkę. Wzorce zostają w pamięci, inaczej karta zapomniałaby shadery.
  doRozgrzania.push(...zapas.map((p) => [p.grupa, ...p.tkaniny.map((q) => q.siatka)]), ...[...Object.keys(BRONIE), 'strzaly', 'mikstura', 'beczka', 'strzala'].map((t) => [modelBroni(t)]), [new THREE.Mesh(geoP, KREW), new THREE.Mesh(geoP, KOSC), new THREE.Mesh(geoP, matSpal)]); }
function rozgrzej(wszystko) {
  if (!doRozgrzania.length || !skanyGotowe) return; const ile = wszystko ? doRozgrzania.length : 1, l = doRozgrzania.splice(0, ile).flat(), poz = kamera.position.clone(), kat = kamera.quaternion.clone();
  for (const o of l) { if (!o.isMesh) o.position.set((l.indexOf(o) % 7) - 3, 0, 6); scena.add(o); } kamera.position.set(0, 2, -4); kamera.lookAt(0, 1, 6); niebo.sledz(0, 6); rysownik.shadowMap.needsUpdate = true;
  // Na koniec cała arena naraz, także to, co ukryte albo za plecami: inaczej karta dostawałaby to dopiero przy obrocie kamery.
  const stan = [], pokaz = (o) => { stan.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }; if (doRozgrzania.length) for (const o of l) o.traverse(pokaz); else { scena.traverse(pokaz); obraz.pSm.rysuj(rysownik, obraz.sm); }
  obraz.rysuj(scena, kamera, niebo, 0, 0, 0); for (const [o, w, f] of stan) { o.visible = w; o.frustumCulled = f; } for (const o of l) o.removeFromParent(); rozgrzane.push(...l); kamera.position.copy(poz); kamera.quaternion.copy(kat);
}
// Odcięta część to nadal kość w siatce ciała: znika przez zmniejszenie do zera, a razem z ciałem znika też ona.
function usunKawalek(q) { q.o.scale.setScalar(0); q.o.updateMatrixWorld(true); scena.remove(q.o); }
function usunCialo(p) { for (let i = kawalki.length; i--;) if (kawalki[i].p === p) usunKawalek(kawalki.splice(i, 1)[0]); p.usun(); }
function utnij(p, czesc, kat) {
  const u = odetnij(p, czesc); if (!u) return;
  const gl = czesc === 'glowa', b = kat + PI / 2 * (Math.random() < 0.5 ? 1 : -1); u.rana.getWorldPosition(v1);
  kawalki.push({ p, o: u.obiekt, vx: sin(kat) * 1.6 + sin(b) * 1.3, vy: gl ? 3.4 : 2.4, vz: cos(kat) * 1.6 + cos(b) * 1.3, w: 5 + Math.random() * 6, os: new THREE.Vector3(cos(kat), 0.3, -sin(kat)).normalize(), r: gl ? 0.1 : 0.06, t: 0, glowa: gl });
  tryskaj(v1.x, v1.y, v1.z, kat, 70, 3.2, 1.2, 2.2); fontanny.push({ o: u.rana, t: gl ? 3.2 : 2.4, czas: gl ? 3.2 : 2.4, znak: gl ? 1 : -1, reszta: 0 });
}
const komunikat = (t, ms) => napisz(t, ms);
let czasKom; function napisz(t, ms = 2600) { const k = $('#komunikat'); k.textContent = t; k.style.opacity = 1; clearTimeout(czasKom); czasKom = setTimeout(() => { k.style.opacity = 0; }, ms); }
const NAZWY = { strzaly: 'Strzały', mikstura: 'Mikstura życia' };
// Zdarzenia znajomego widać i słychać, ale nie trzęsą naszą kamerą i nie piszą po naszym ekranie.
function reaguj(e) {
  const moje = !(e.g >= 0) || e.g === s.gracz.nr, w0 = wstrzas, b0 = bol; pokazZdarzenie(e, moje, s.gracze[e.g] ?? s.gracz);
  if (!moje && e.typ !== 'wybuch') { wstrzas = w0; bol = b0; } if (siec.polaczona) { zatrzymanie = 0; tempo = 1; } // zwolnienia czasu rozjechałyby oba komputery
}
function pokazZdarzenie(e, moje, G) {
  const R = model(G), komunikat = (t, ms) => { if (moje || ms > 2000) napisz(t, ms); };
  const w = wrogowie.get(e.id);
  if (e.typ === 'trafienie') { const tnie = BRONIE[e.bron]?.tnie || e.bron === 'strzala' || e.bron === 'wlocznia'; dzwiek.graj(tnie ? 'ciecie' : 'cialo', 1); const kopie = e.bron === 'kop' || e.bron === 'mur', kr = tnie ? 1 : 0.6; if (w) { w.krew.value = min(1, w.krew.value + 0.3 * kr); w.szarpniecie = 5 + e.ile * 0.08; w.pchniecie = { kat: e.kat, moc: min(9, 3 + e.ile * 0.07) }; } tryskaj(e.x - sin(e.kat) * 0.15, e.y, e.z - cos(e.kat) * 0.15, e.kat, Math.round((tnie ? 46 : kopie ? 5 : 26) * (e.glowa ? 1.7 : 1)), 2.8); tryskaj(e.x, e.y, e.z, e.kat + PI, 10, 1.6, 1.3); czastki.iskry(e.x, e.y, e.z, e.mocny ? 22 : 9, 5); if (e.ile > 50) czastki.kurz(e.x, e.z, 8, 2, 0.5); if (e.bron === 'kop') wstrzas = max(wstrzas, 0.08); if (R.krewBroni && e.bron === G.akcja?.bron) { R.krewBroni.value = min(1, R.krewBroni.value + 0.28); R.krew.value = min(0.75, R.krew.value + 0.035); } wstrzas = max(wstrzas, e.ile > 50 ? 0.12 : 0.05); zatrzymanie = e.ile > 50 ? 0.06 : 0.025; if (tnie) czastki.mgla(e.x, e.y, e.z, e.kat, e.ile > 40 ? 7 : 4); if (w && e.bron === 'strzala') wbij(e.x - sin(e.kat) * 0.02, e.y, e.z - cos(e.kat) * 0.02, [sin(e.kat), -0.08, cos(e.kat)], e.glowa ? w.glowa : w.tulow); if (e.glowa) komunikat('W głowę!', 700); if (moje) { $('#celownik').style.transform = 'scale(1.6)'; setTimeout(() => { $('#celownik').style.transform = ''; }, 90); } }
  if (e.typ === 'zablokowane') { czastki.iskry(e.x + sin(G.kat) * -0.4, e.y, e.z - cos(G.kat) * 0.4, 26, 6); dzwiek.graj('stal'); wstrzas = max(wstrzas, 0.05); if (w) w.szarpniecie = 6; podpowiedz('garda', `Tarczę łamie mocny cios (${nazwa('mocny')}) albo kopniak (${nazwa('kop')})`); }
  if (e.typ === 'przelamanie') { czastki.iskry(e.x, e.y, e.z, 50, 8); dzwiek.graj('blok'); komunikat('Garda złamana!', 700); }
  if (e.typ === 'parowanie') { const g = G; czastki.iskry(g.x + sin(g.kat) * 0.7, 1.3, g.z + cos(g.kat) * 0.7, 70, 9, [7, 5.5, 3]); obraz.uderz(g.x + sin(g.kat) * 0.7, 1.3, g.z + cos(g.kat) * 0.7, 0.012, 2.2); blyskW.position.set(g.x + sin(g.kat), 1.6, g.z + cos(g.kat)); blyskW.intensity = 45; dzwiek.graj('parowanie'); zatrzymanie = 0.1; wstrzas = 0.1; zapal = max(zapal, 0.7); komunikat('Parowanie!', 700); }
  if (e.typ === 'blok') { const g = G; czastki.iskry(g.x + sin(g.kat) * 0.6, 1.2, g.z + cos(g.kat) * 0.6, 20, 5); dzwiek.graj('blok'); wstrzas = max(wstrzas, 0.07); R.szarpniecie = 5; }
  if (e.typ === 'gardaGracza') { komunikat('Twoja garda pękła!', 900); dzwiek.graj('blok'); }
  if (e.typ === 'grozba') { dzwiek.graj('grozba'); podpowiedz('grozba', `Czerwony błysk: tego ciosu nie zablokujesz, zrób unik (${nazwa('unik')})`); }
  if (e.typ === 'oMur') { czastki.kurz(e.x, e.z, 14, 2.5, 0.7); dzwiek.graj('cialo', 1.4); wstrzas = max(wstrzas, 0.12); }
  if (e.typ === 'wybuch') { czastki.wybuch(e.x, e.z); dzwiek.graj('wybuch'); wstrzas = 0.45; zapal = 1; blyskW.position.set(e.x, 1.6, e.z); blyskW.intensity = 320; obraz.uderz(e.x, 0.9, e.z, 0.05, 9); plamaSpal(e.x, e.z);
    for (let i = 0; i < 14; i++) { const o = new THREE.Mesh(geoDeska, i % 5 ? arena.deski : matObrecz), k = Math.random() * 6.28, v = 3 + Math.random() * 6; o.castShadow = true; o.scale.set(0.6 + Math.random() * 0.6, 1, 0.4 + Math.random() * 0.8); o.position.set(e.x, 0.6, e.z); scena.add(o); kawalki.push({ o, vx: sin(k) * v, vy: 3 + Math.random() * 6, vz: cos(k) * v, w: 8 + Math.random() * 12, os: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), r: 0.05, t: 0, deska: true, glowa: true }); } }
  if (e.typ === 'skok') dzwiek.graj('unik'); if (e.typ === 'ladowanie') { dzwiek.graj('krok'); czastki.kurz(G.x, G.z, 8, 1.8, 0.45); wstrzas = max(wstrzas, 0.04); }
  if (e.typ === 'grom') { obraz.uderz(e.x, 0.3, e.z, 0.03, 6); dzwiek.graj('cialo', 1.5); czastki.kurz(e.x, e.z, 34, 5.5, 0.9); czastki.iskry(e.x, 0.2, e.z, 40, 7); wstrzas = 0.28; }
  if (e.typ === 'upadek') { dzwiek.graj('cialo', 1); czastki.kurz(e.x, e.z, 12, 2, 0.6); wstrzas = max(wstrzas, 0.06); }
  if (e.typ === 'zamach' && e.nazwa && moje) combo(e.nazwa);
  if (e.typ === 'zamach') dzwiek.graj('zamach', e.mocny); if (e.typ === 'strzal') dzwiek.graj('cieciwa'); if (e.typ === 'rzut') dzwiek.graj('zamach', true);
  if (e.typ === 'unik') { dzwiek.graj('unik'); czastki.kurz(G.x, G.z, 9, 2, 0.5); }
  if (e.typ === 'szal') { dzwiek.graj('szal'); komunikat('SZAŁ!', 1200); czastki.iskry(G.x, 1.2, G.z, 90, 7, [8, 1.6, 0.4]); zapal = 1; }
  if (e.typ === 'uciecie' && w) { utnij(w, e.czesc, e.kat); zapal = 1; zatrzymanie = 0.09; }
  if (e.typ === 'smierc' && w) { wrogowie.delete(e.id); w.pasek.visible = false; if (e.upuscil) trzymaj(w, null); w.grupa.updateMatrixWorld(true); const m = e.boss ? 0.5 : 1; rozluznij(w, e.vx * 0.55 * m + sin(e.kat) * 1.7, e.vy + 1.1, e.vz * 0.55 * m + cos(e.kat) * 1.7); padajacy.push({ p: w, t: 0, kat: e.kat }); zapal = 1; if (!s.kolejka.length && !s.wrogowie.some((q) => q.hp > 0)) tempo = 0.22; dzwiek.graj('smierc'); if (e.boss) { zatrzymanie = 0.35; wstrzas = 0.3; } }
  if (e.typ === 'bol') { wstrzas = 0.2; R.szarpniecie = 7; R.krew.value = min(0.85, R.krew.value + 0.08); tryskaj(G.x, 1.25, G.z, e.kat, 24, 2.2); bol = 1; dzwiek.graj('bol'); }
  if (e.typ === 'uderzenie') { if (e.k && !zapadniaW(e.x, e.z)) wbij(e.x, e.y, e.z, e.k); czastki.kurz(e.x, e.z, 3, 0.8, 0.25); czastki.iskry(e.x, e.y, e.z, 6, 3); }
  if (e.typ === 'fala') { komunikat(e.boss ? `Fala ${e.nr}: ${e.boss}` : `Fala ${e.nr}`, e.boss ? 4000 : 2600); dzwiek.graj('rog'); niebo.ustaw(pogodaFali(e.nr)); zapal = max(zapal, 0.8); }
  if (e.typ === 'poFali') { zapal = 1; komunikat(e.korona ? 'Korona jest Twoja! Walcz dalej o rekord.' : `Fala ${e.nr} pokonana. Zaopatrzenie: ${e.gdzie}`, e.korona ? 6000 : 4500); zapiszRekord(); }
  if (e.typ === 'pulapka' && Math.hypot(e.x - s.gracz.x, e.z - s.gracz.z) < 15) {
    if (e.co === 'kolce') { if (e.stan === 1) dzwiek.graj('trzask'); if (e.stan === 2) { dzwiek.graj('kolce'); czastki.kurz(e.x, e.z, 12, 2, 0.5); } }
    if (e.co === 'zapadnia') {
      if (e.stan === 1) dzwiek.graj('trzeszczy'); if (e.stan === 1 || e.stan === 2) for (let i = 0; i < (e.stan === 2 ? 26 : 9); i++) { const q = (Math.random() - 0.5) * 2.4; czastki.dodaj('dym', e.x + (i % 2 ? q : 0), 0.08, e.z + (i % 2 ? 0 : q), (Math.random() - 0.5) * 0.8, 0.3 + Math.random() * (e.stan === 2 ? 1.3 : 0.4), (Math.random() - 0.5) * 0.8, 0.25, [0.62, 0.5, 0.36], 0.3, 0.8 + Math.random() * 0.8, { opor: 2, rosnie: 1.8 }); }
      if (e.stan === 2) { dzwiek.graj('klapa'); wstrzas = max(wstrzas, 0.05); }
    }
    if (e.co === 'ogien' && e.stan === 2) { dzwiek.graj('plomien'); czastki.iskry(e.x, 0.4, e.z, 30, 5); blyskW.position.set(e.x, 1.2, e.z); blyskW.intensity = max(blyskW.intensity, 90); } if (e.co === 'wahadlo') dzwiek.graj('zamach', true);
    if (moje) podpowiedz(e.co, { kolce: 'Kolce: po trzasku masz pół sekundy', ogien: 'Palenisko żarzy się przed wybuchem ognia', wahadlo: 'Wahadło: przebiegnij tuż za ostrzem', zapadnia: 'Zapadnia: gdy deski trzeszczą, uciekaj. Wrogów możesz tam zwabić albo wkopać' }[e.co]);
  }
  if (e.typ === 'pulapka' && e.co === 'zapadnia' && e.stan === 2) { // co leżało na klapach, spada
    const na = (o) => Math.max(Math.abs(o.x - e.x), Math.abs(o.z - e.z)) < 1.25; for (const q of kawalki) if (q.lezy && na(q.o.position)) { q.lezy = false; q.vy = 0; } for (const q of padajacy) if (q.p.rag && na(q.p.rag.pt.mied.p)) q.p.rag.t = min(q.p.rag.t, 3);
  }
  if (e.typ === 'wpadl') { dzwiek.graj('unik'); if (moje && G.dol > 0) komunikat('Zapadnia!', 900); }
  if (e.typ === 'zebrano') komunikat(`${BRONIE[e.co]?.nazwa ?? NAZWY[e.co]}${e.ile > 1 ? ` +${e.ile}` : ''}`, 900);
  if (e.typ === 'brakStrzal') komunikat('Brak strzał! Rzuć łukiem albo zmień broń.', 1400);
  if (e.typ === 'padl') { dzwiek.graj('smierc'); komunikat(moje ? 'Padłeś! Towarzysz może Cię podnieść.' : 'Towarzysz padł! Stań przy nim, żeby go podnieść.', 4000); }
  if (e.typ === 'wstal') { dzwiek.graj('dar'); czastki.iskry(G.x, 1, G.z, 60, 4, [5, 3.6, 1.2]); komunikat(moje ? 'Wracasz do walki!' : 'Towarzysz wraca do walki!', 2200); }
  if (e.typ === 'koniec') { zapiszRekord(); setTimeout(() => { gra = false; document.exitPointerLock?.(); menu(s.gracze.length > 1 ? 'Polegliście' : 'Poległeś', `Dotarłeś do fali ${s.fala}. Pokonani: ${s.pokonani}. Punkty: ${Math.round(s.punkty)}.${s.fala > CEL_FALI ? ' Korona była Twoja!' : ''}`, 'Walcz od nowa'); zglosPauze(); }, 1700); }
}
// Podpowiedź pokazujemy raz na grę.
const pokazane = new Set(); function podpowiedz(id, t) { if (pokazane.has(id)) return; pokazane.add(id); komunikat(t, 3600); }
function plamaSpal(x, z) { const m = new THREE.Mesh(geoP, matSpal); m.scale.setScalar(3.6); m.position.set(x, 0.011, z); m.rotation.y = x * 7; scena.add(m); spalenizna.push(m); if (spalenizna.length > 8) scena.remove(spalenizna.shift()); }
const spalenizna = [], geoDeska = new THREE.BoxGeometry(0.12, 0.025, 0.7), matObrecz = new THREE.MeshStandardMaterial({ color: '#4a4c50', metalness: 0.9, roughness: 0.5 });
let czasCombo; function combo(t) { const k = $('#combo'); k.textContent = t; k.classList.remove('nowe'); void k.offsetWidth; k.classList.add('nowe'); clearTimeout(czasCombo); czasCombo = setTimeout(() => { k.textContent = ''; }, 1100); }
function zapiszRekord() { if (s.gracze.length < 2 && s.punkty > rekord) { rekord = Math.round(s.punkty); try { localStorage.setItem(KLUCZ, rekord); } catch { /* bez zapisu */ } } }

// ---------- synchronizacja modeli ze stanem gry ----------
const matPasek = [new THREE.SpriteMaterial({ color: '#1a0f0c', depthTest: false }), new THREE.SpriteMaterial({ color: '#c8342a', depthTest: false })];
function nowyWrog(w) { const p = postac(scena, w.rodzaj, w.wys), g = (p.pasek = new THREE.Group()); trzymaj(p, w.bron); for (const [i, m] of matPasek.entries()) { const q = new THREE.Sprite(m); q.scale.set(0.8, 0.07, 1); q.renderOrder = 5 + i; g.add(q); } g.position.y = 2.15; g.visible = false; p.grupa.add(g); wrogowie.set(w.id, p); return p; }
function usunBrakujace(mapa, lista) { const id = new Set(lista.map((o) => o.id)); for (const [k, o] of mapa) if (!id.has(k)) { scena.remove(o.grupa ?? o); mapa.delete(k); } }
const matKrag = new THREE.MeshBasicMaterial({ color: '#ffd36a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), matCzerw = new THREE.MeshBasicMaterial({ color: '#ff5a5a', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), geoKrag = new THREE.RingGeometry(0.3, 0.38, 32);
const RUCHY_WROGA = { wlocznia: ['sztych', 'sztych', 'prawo', 'sztych', 'gora'], maczuga: ['gora', 'prawo', 'gora', 'lewo'], topor: ['prawo', 'gora', 'lewo'], miecz: ['prawo', 'lewo', 'gora', 'prawo', 'sztych'] };
const ruchWroga = (w) => { const r = RUCHY_WROGA[w.bron] ?? RUCHY_WROGA.miecz; return w.grozny ? 'gora' : r[w.nrCiosu % r.length]; };
// Poza kogoś, kto wpadł pod zapadnię: leci, klęczy na dnie, wspina się.
const pozaDolu = (o) => { const Z = PULAPKA.zapadnia; return o.dol > Z.lezy + Z.wspina ? { v: 0, rodzaj: 'spada', t: 1 } : o.dol > Z.wspina ? { v: 0, rodzaj: 'kleczy', t: 1 } : { v: 0, rodzaj: 'wspina', t: 1 - o.dol / Z.wspina }; };
function rysujRycerza(g, p, dt, moj) {
  const b = bronGracza(g), a = g.akcja;
  slad(p, moj); trzymaj(p, a?.rodzaj === 'rzut' && a.wykonana ? null : b);
  if (g.hp <= 0) { if (!p.rag) { p.grupa.updateMatrixWorld(true); rozluznij(p, -sin(g.kat) * 1.5, 0.6, -cos(g.kat) * 1.5); } animuj(p, {}, dt); }
  else {
    if (p.rag) wstawRycerza(p);
    p.grupa.position.set(g.x, g.y, g.z);
    p.grupa.rotation.y = g.unik > 0 ? g.katUniku : g.kat;
    const wstecz = cos(g.ruchKat - g.kat) < -0.3;
    if (g.naciag > 0 && !p.naciag && moj) dzwiek.graj('naciag');
    animuj(p, g.dol > 0 ? pozaDolu(g) : g.unik > 0 ? { v: 0, rodzaj: 'unik', t: 1 - g.unik / RYCERZ.unik.czas } : a ? { v: g.predkosc, wstecz, rodzaj: a.rodzaj, anim: a.anim, nr: a.nr, wind: a.anim === 'oszczep' ? 0.62 : a.mocny || a.ruch === 'mlyn' ? 0.66 : 0.5, obrotow: a.ruch === 'wir' ? 3 : 1, t: a.t < a.zamach ? a.t / a.zamach : 1 + min(1, (a.t - a.zamach) / ((a.koniec ?? a.czas) - a.zamach)) } : g.y > 0 ? { v: 0, rodzaj: 'skok' } : g.ogluszony > 0 ? { v: 0, rodzaj: 'ogluszony', t: 1 } : g.blok > 0 ? { v: g.predkosc, wstecz, rodzaj: 'blok' } : g.naciag > 0 ? { v: g.predkosc, wstecz, rodzaj: 'luk', t: g.naciag, pochyl } : { v: g.predkosc, wstecz }, dt);
  }
}
const pasekT = new THREE.Group(); for (const [i, m] of [matPasek[0], new THREE.SpriteMaterial({ color: '#58b055', depthTest: false })].entries()) { const q = new THREE.Sprite(m); q.scale.set(0.8, 0.07, 1); q.renderOrder = 5 + i; pasekT.add(q); } scena.add(pasekT);
function rysujTowarzysza(dt) {
  const g = s.gracze.find((q) => q !== s.gracz), jest = !!g; towarzysz.grupa.visible = pasekT.visible = jest; for (const q of towarzysz.tkaniny) q.siatka.visible = jest; if (!jest) return;
  rysujRycerza(g, towarzysz, dt, false); const h = max(0.001, g.hp > 0 ? g.hp / g.hpMax : g.ratunek); pasekT.position.set(g.x, g.hp > 0 ? g.y + 2.2 : 0.9, g.z); pasekT.children[1].scale.x = 0.78 * h; pasekT.children[1].center.x = 0.5 / h;
}
function synchronizuj(dt) {
  const g = s.gracz;
  const gx = g.x, gy = g.y, gz = g.z; g.x += blad.x; g.y += blad.y; g.z += blad.z; rysujRycerza(g, rycerz, dt, true); g.x = gx; g.y = gy; g.z = gz; rysujTowarzysza(dt);
  for (const w of s.wrogowie) {
    const p = wrogowie.get(w.id) ?? nowyWrog(w); p.grupa.position.set(w.x, w.y, w.z); const lezy = !(w.dol > 0) && (w.y > 0.05 || w.lezy > 0.35); p.przewrot = (p.przewrot ?? 0) + ((lezy ? 1 : 0) - (p.przewrot ?? 0)) * min(1, dt * (lezy ? 7 : 5)); p.grupa.rotation.set(0, w.kat, 0); if (p.przewrot > 0.01) { p.grupa.rotateX(-p.przewrot * PI * 0.48); p.grupa.position.y += p.przewrot * 0.17 + (w.y > 0.05 ? p.przewrot * 0.5 : 0); }
    slad(p); if (w.grozny !== p.grozny) { p.grozny = w.grozny; p.bron?.traverse((q) => { if (q.isMesh) { q.material.emissive.set(w.grozny ? '#ff1a08' : '#000'); q.material.emissiveIntensity = 3.2; } }); }
    trzymaj(p, w.bron); if (w.atak > 0) { p.poCiosie = 0.55; p.anim = ruchWroga(w); } else p.poCiosie = max(0, (p.poCiosie ?? 0) - dt);
    const luk = w.bron === 'luk';
    animuj(p, w.dol > 0 ? pozaDolu(w) : lezy ? { v: 0, rodzaj: 'lezy' } : w.ogluszony > 0 ? { v: 0, rodzaj: 'ogluszony', t: 1 } : w.szarza > (w.boss ? SZARZA.czas : 0.32) ? { v: 0, rodzaj: 'cios', anim: 'gora', nr: 's' + w.id, t: 0.7 } : w.atak > 0 ? { v: w.predkosc, rodzaj: luk ? 'luk' : 'cios', anim: ruchWroga(w), wind: 0.7, nr: w.id + '/' + w.nrCiosu, t: luk ? 1 - w.atak / w.zamach : min(0.999, max(0, 1 - w.atak / (w.zamach * (w.grozny ? 1.35 : w.ciosNr ? 0.75 : 1)))) } : p.poCiosie > 0 && !luk ? { v: w.predkosc, rodzaj: 'cios', anim: p.anim, nr: p.nrRuchu, t: 1 + (1 - p.poCiosie / 0.55) } : w.tarcza && w.predkosc < 2.5 ? { v: w.predkosc, rodzaj: 'blok' } : { v: w.predkosc, garda: !luk && Math.hypot(w.x - g.x, w.z - g.z) < 6, wstecz: w.cofa > 0 || w.uskok > 0 }, dt);
    p.pasek.visible = !w.boss && w.hp < w.maxHp; const h = max(0.001, w.hp / w.maxHp); p.pasek.children[1].scale.x = 0.78 * h; p.pasek.children[1].center.x = 0.5 / h;
  }
  for (const p of s.pociski) { let m = pociski.get(p.id); if (!m) { m = modelBroni(p.typ); m.userData.obrot = 0; scena.add(m); pociski.set(p.id, m); } m.position.set(p.x, p.y, p.z); m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz); m.userData.obrot += dt; if (dt > 0) { const v = dt * 0.5; czastki.smuga(p); czastki.smuga({ ...p, x: p.x - p.vx * v, y: p.y - p.vy * v, z: p.z - p.vz * v }); }
    // Włócznia leci grotem do przodu: kręci się wokół drzewca i lekko drga po wyrzucie. Reszta broni koziołkuje.
    if (p.grot) { const q = m.userData.obrot; m.rotateX(sin(q * 42) * 0.05 * Math.exp(-q * 5)); m.rotateZ(q * 9); } else if (p.typ !== 'strzala') m.rotateX(m.userData.obrot * 15); }
  usunBrakujace(pociski, s.pociski); drganieStrzal(dt);
  for (const q of s.beczki) { let m = beczki.get(q.id); if (!m) { m = modelBroni('beczka'); m.position.set(q.x, 0, q.z); m.rotation.y = q.nr * 2; scena.add(m); beczki.set(q.id, m); } if (q.lont > 0) { m.scale.setScalar(1 + sin(q.lont * 60) * 0.03); czastki.iskry(q.x, 1.15, q.z, 3, 3); } }
  usunBrakujace(beczki, s.beczki);
  const bliska = najblizszaBron(s);
  for (const l of s.lezace) {
    let m = lezace.get(l.id);
    if (!m) { m = new THREE.Group(); const k = modelBroni(l.typ), bron = BRONIE[l.typ]; if (l.typ === 'miecz') { k.rotation.x = PI / 2 - 0.2; k.position.y = 0.85; } else if (l.typ === 'wlocznia') { k.rotation.x = PI / 2 - 0.15; k.position.y = 1.6; } else if (l.typ === 'topor') { k.rotation.x = PI / 2 - 0.3; k.position.y = 0.95; } else if (l.typ === 'maczuga') { k.rotation.x = PI / 2 - 0.35; k.position.y = 0.62; } else if (l.typ === 'luk') { k.rotation.set(0.3, 0, 0); k.position.y = 0.7; } else if (l.typ === 'strzaly') { k.rotation.x = PI / 2 - 0.15; k.position.y = 0.66; } k.traverse((o) => { o.castShadow = true; }); const r = new THREE.Mesh(geoKrag, bron ? matKrag : matCzerw); r.rotation.x = -PI / 2; r.position.y = 0.03; m.add(k, r); m.position.set(l.x, 0, l.z); m.rotation.y = l.id * 1.7; if (bron && !l.pion) { k.rotation.set(0.6, 0, 0); k.position.y = l.y; m.userData.spada = { vy: 1.5, w: l.typ === 'wlocznia' ? 2.2 : 7 + (l.id % 5) }; } if (l.wbita) { const w = l.wbita; m.rotation.y = 0; k.position.set(w.x - l.x, w.y, w.z - l.z); k.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(w.dx, w.dy, w.dz)); m.userData.drga = { t: 0, q: k.quaternion.clone() }; dzwiek.graj('cialo', 0.5); } scena.add(m); lezace.set(l.id, m); }
    const dr = m.userData.drga; if (dr && dr.t < 1.2) { dr.t += dt; const k = m.children[0]; k.quaternion.copy(dr.q); k.rotateX(sin(dr.t * 55) * 0.045 * Math.exp(-dr.t * 5)); } // wbita włócznia jeszcze drży
    const sp = m.userData.spada; if (sp) { const k = m.children[0]; sp.vy -= 14 * dt; k.position.y += sp.vy * dt; k.rotation.x += sp.w * dt; if (k.position.y < 0.05) { k.position.y = 0.05; if (sp.vy < -1.2) { sp.vy *= -0.33; sp.w *= 0.5; dzwiek.graj('stal'); czastki.kurz(l.x, l.z, 3, 0.7, 0.25); } else { const r = Math.round(k.rotation.x / PI) * PI; k.rotation.x += (r - k.rotation.x) * min(1, dt * 14); sp.vy = 0; sp.w = 0; if (l.typ === 'luk') k.rotation.z += (PI / 2 - k.rotation.z) * min(1, dt * 14); if (Math.abs(r - k.rotation.x) < 0.01) m.userData.spada = null; } } }
    m.children[1].scale.setScalar((l === bliska ? 1.7 : 1.15) + sin(s.czas * 5) * 0.12);
  }
  usunBrakujace(lezace, s.lezace);
  for (const q of padajacy) {
    q.t += dt; animuj(q.p, {}, dt); const m = q.p.rag.pt.mied.p;
    if (!q.plama && q.p.rag.uderzyl) { q.plama = true; plama(m.x, m.z, 0.75, 5); wstrzas = max(wstrzas, 0.03); czastki.kurz(m.x, m.z, 12, 1.4, 0.6); dzwiek.graj('cialo', 0.6); }
    if (q.t > 12) q.p.cialo.position.y -= (q.t - 12) * 0.4;
  }
  while (padajacy.length > 7 || padajacy[0]?.t > 13.5) usunCialo(padajacy.shift().p);
  znacznik.visible = !!wrogCel && !(wrogCel.dol > 0) && s.stan !== 'koniec'; if (wrogCel) { znacznik.position.set(wrogCel.x, 0.03, wrogCel.z); znacznik.scale.setScalar(wrogCel.r * 2.6); }
  rycerz.krew.value = max(0, rycerz.krew.value - dt * 0.006);
}
const znacznik = new THREE.Mesh(geoKrag, new THREE.MeshBasicMaterial({ color: '#ffb070', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide })); znacznik.rotation.x = -PI / 2; scena.add(znacznik);
const promien = new THREE.Vector3(); let wDole = 0;
function ustawKamere(dt) {
  const q = s.gracz, g = { naciag: q.naciag, x: q.x + blad.x, y: q.y + blad.y, z: q.z + blad.z }, k = promien.set(sin(yaw) * cos(pochyl), sin(pochyl), cos(yaw) * cos(pochyl)), napiety = g.naciag > 0 ? 1 : 0; wDole += ((q.dol > 0 || q.y < -0.3 ? 1 : 0) - wDole) * min(1, dt * 6); const d = 3.3 - napiety * 1.1 - wDole * 0.9;
  let x = g.x - k.x * d - cos(yaw) * 0.75, z = g.z - k.z * d + sin(yaw) * 0.75, y = max(0.35, 1.95 - k.y * d) + max(0, g.y) * 0.55 + wDole * 0.9;
  const r = Math.hypot(x, z), m = ARENA - 0.1; if (r > m) { x *= m / r; z *= m / r; y += (r - m) * 0.35; }
  // Coś stoi między rycerzem a kamerą: kamera podjeżdża przed to.
  const ux = x - g.x, uz = z - g.z; let t = 1;
  const zaslania = (q) => przeszkodaW(g.x + ux * q, 2.1 + (y - 2.1) * q, g.z + uz * q, 0.3);
  for (let i = 2; i <= 16; i++) if (zaslania(i / 16)) { let a = (i - 1) / 16, b = i / 16; for (let j = 0; j < 4; j++) { const m = (a + b) / 2; if (zaslania(m)) b = m; else a = m; } t = max(0.12, a); break; }
  if (t < 1) { x = g.x + ux * t; z = g.z + uz * t; y = 2.1 + (y - 2.1) * t; }
  niebo.sledz(g.x + sin(yaw) * 9, g.z + cos(yaw) * 9);
  kamera.position.lerp({ x, y, z }, min(1, dt * 22)); if (wstrzas > 0) { kamera.position.x += (Math.random() - 0.5) * wstrzas; kamera.position.y += (Math.random() - 0.5) * wstrzas; wstrzas = max(0, wstrzas - dt * 0.7); }
  if (wDole > 0.01) { v1.set(g.x, g.y + 1.1, g.z).sub(kamera.position).normalize(); k.lerp(v1, wDole).normalize(); } // patrzymy w dół na tego, kto wpadł
  kamera.lookAt(kamera.position.x + k.x, kamera.position.y + k.y, kamera.position.z + k.z);
  kamera.fov += (62 - napiety * 12 * g.naciag - kamera.fov) * min(1, dt * 10); kamera.updateProjectionMatrix();
  cel = celZPomoca(s, kamera.position, k);
}
let hudStan = '';
const html = (t) => t.replace(/[&<>]/g, (z) => `&#${z.charCodeAt(0)};`); // klawisz może mieć na sobie znak <

// Minimapa: północ zawsze u góry, tło rysowane raz.
const M = $('#mapa'), mk = M.getContext('2d'), SK = M.width / 2 / (ARENA + 1), tlo = document.createElement('canvas');
{ tlo.width = tlo.height = M.width; const c = tlo.getContext('2d'); c.translate(M.width / 2, M.width / 2); c.scale(-SK, -SK); c.beginPath(); c.arc(0, 0, ARENA, 0, 7); c.fillStyle = '#1a130cd0'; c.fill(); c.lineWidth = 0.7; c.strokeStyle = '#e0b860'; c.stroke();
  for (const p of PULAPKI) { c.fillStyle = { kolce: '#b5544e', ogien: '#e07b2c', wahadlo: '#c9c9d2', bagno: '#4d5a36', zapadnia: '#8a6238' }[p.typ]; c.save(); c.translate(p.x, p.z); c.rotate(-(p.kat ?? 0)); if (p.typ === 'kolce' || p.typ === 'zapadnia') c.fillRect(-p.r, -p.r, p.r * 2, p.r * 2); else if (p.typ === 'wahadlo') c.fillRect(-p.r, -0.3, p.r * 2, 0.6); else { c.beginPath(); c.arc(0, 0, p.r, 0, 7); c.fill(); } c.restore(); }
  c.fillStyle = '#a99c84'; for (const p of PRZESZKODY) { c.save(); c.translate(p.x, p.z); if (p.r) { c.beginPath(); c.arc(0, 0, max(0.5, p.r), 0, 7); c.fill(); } else { c.rotate(-p.kat); c.fillRect(-p.a, -p.b, p.a * 2, p.b * 2); } c.restore(); } }
function mapa() {
  const g = s.gracz, pkt = (o, r, k) => { mk.fillStyle = k; mk.beginPath(); mk.arc(M.width / 2 - o.x * SK, M.width / 2 - o.z * SK, r, 0, 7); mk.fill(); };
  mk.clearRect(0, 0, M.width, M.width); mk.drawImage(tlo, 0, 0); for (const l of s.lezace) pkt(l, 3, BRONIE[l.typ] ? '#f2d16b' : l.typ === 'mikstura' ? '#ff5a78' : '#9fd0ff'); for (const b of s.beczki) pkt(b, 3, '#c4602a'); for (const w of s.wrogowie) pkt(w, w.boss ? 8 : 5, '#ff3b2f'); for (const q of s.gracze) if (q !== g) pkt(q, 6, q.hp > 0 ? '#5fe06a' : '#8a8f8a');
  mk.save(); mk.translate(M.width / 2 - g.x * SK, M.width / 2 - g.z * SK); mk.rotate(-yaw); mk.fillStyle = '#fff'; mk.beginPath(); mk.moveTo(0, -10); mk.lineTo(6.5, 7); mk.lineTo(0, 3.5); mk.lineTo(-6.5, 7); mk.fill(); mk.restore();
}

// ---------- zmiana przycisków w menu ----------
function pokazKlawisze(info = 'Kliknij przycisk na liście, żeby go zmienić.') {
  $('#klawisze').innerHTML = Object.entries(AKCJE).map(([a, [opis]]) => `<div>${klawisze[a].map((k, i) => { const on = nasluch?.akcja === a && nasluch.nr === i, n = k ? nazwaKodu(k, uklad) : ''; return `<button data-a="${a}" data-i="${i}" class="${on ? 'on' : ''}" aria-label="${opis}, przycisk ${i + 1}: ${html(n) || 'brak'}">${on ? 'wciśnij…' : html(n) || '+'}</button>`; }).join('')}<span>${opis}</span></div>`).join('');
  for (const k of document.querySelectorAll('#ciosy kbd')) k.textContent = k.dataset.k.split(' ').map(nazwa).join(', ');
  $('#klawiszeInfo').textContent = info; hudStan = '';
}
function zmienKlawisz(kod) {
  const { akcja, nr } = nasluch; let info;
  if (zajety(kod)) { info = 'Ten przycisk jest zajęty przez przeglądarkę albo pauzę. Wybierz inny.'; return pokazKlawisze(info); }
  const byla = akcjaKodu(klawisze, kod); klawisze = przypisz(klawisze, akcja, nr, kod); nasluch = null;
  if (byla && byla !== akcja) info = klawisze[byla].some(Boolean) ? `Zamieniono z akcją: ${AKCJE[byla][0]}.` : `Uwaga, bez przycisku została akcja: ${AKCJE[byla][0]}.`;
  zapiszKlawisze(info); $(`#klawisze [data-a="${akcja}"][data-i="${nr}"]`).focus();
}
function zapiszKlawisze(info = 'Zapisano.') { try { localStorage.setItem('rycerz3d-klawisze', JSON.stringify(klawisze)); } catch { info += ' Przeglądarka nie pozwala zapisać ustawień na następny raz.'; } pokazKlawisze(info); }
$('#klawisze').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; nasluch = { akcja: b.dataset.a, nr: +b.dataset.i }; pokazKlawisze('Wciśnij klawisz albo kliknij to pole przyciskiem myszy. Delete usuwa przycisk, Esc anuluje.'); $('#klawisze .on').focus(); });
$('#klawiszeReset').addEventListener('click', () => { nasluch = null; klawisze = domyslne(); zapiszKlawisze('Przywrócono domyślne przyciski.'); });
// Nasłuch działa przed resztą gry, żeby wybierany klawisz niczego przy okazji nie uruchomił.
addEventListener('keydown', (e) => {
  if (!nasluch) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return;
  if (e.code === 'Escape') { nasluch = null; return pokazKlawisze(); }
  if (e.code === 'Delete') { klawisze[nasluch.akcja][nasluch.nr] = ''; nasluch = null; return zapiszKlawisze('Usunięto przycisk.'); }
  zmienKlawisz(kodKlawisza(e));
}, true);
let polknij = false; // kliknięcie, które właśnie wybrało przycisk myszy, nie może otworzyć pola od nowa
addEventListener('mousedown', (e) => {
  polknij = false; if (!nasluch) return;
  if (!e.target.closest?.('#klawisze .on')) { nasluch = null; if (!e.target.closest?.('#klawisze button')) pokazKlawisze(); return; } // kliknięcie obok anuluje
  e.preventDefault(); e.stopImmediatePropagation(); polknij = true; if (e.button || e.detail < 2) zmienKlawisz('Mysz' + e.button); // podwójne kliknięcie to nie wybór
}, true);
addEventListener('click', (e) => { if (polknij) { polknij = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
navigator.keyboard?.getLayoutMap?.().then((u) => { uklad = u; if (!nasluch) pokazKlawisze(); }).catch(() => { /* zostają nazwy z układu QWERTY */ });
function hud() {
  const g = s.gracz, boss = s.wrogowie.find((w) => w.boss), zostalo = s.kolejka.length + s.wrogowie.length;
  $('#zdrowie i').style.width = (100 * g.hp) / g.hpMax + '%'; $('#kondycja i').style.width = (100 * g.kondycja) / g.kondMax + '%'; $('#kondycja').classList.toggle('pusto', g.kondycja < 12);
  const sz = g.szalCzas > 0 ? (g.szalCzas / 7) * 100 : g.szal; $('#szal i').style.width = sz + '%'; $('#szal').classList.toggle('on', g.szal >= 100 || g.szalCzas > 0); $('#szal b').textContent = g.szalCzas > 0 ? 'SZAŁ' : g.szal >= 100 ? `${nazwa('szal')}: uwolnij szał` : 'Szał';
  $('#seria').textContent = s.seria > 2 ? `${s.seria} trafień z rzędu` : ''; $('#zdrowie b').textContent = `Życie ${Math.ceil(g.hp)}`;
  $('#boss').hidden = !boss; if (boss) { $('#boss span').textContent = boss.nazwa; $('#boss i').style.width = (100 * max(0, boss.hp)) / boss.maxHp + '%'; }
  bol = max(g.hp < g.hpMax * 0.3 && g.hp > 0 ? 0.35 : 0, bol * 0.94);
  const czeka = naCoCzekam(), l = s.gracz.hp > 0 && najblizszaBron(s), stan = JSON.stringify([g.bronie, g.wybrana, g.strzaly, l?.typ, s.fala, s.stan, Math.ceil(s.licznik), zostalo, s.punkty, czeka]);
  if (stan === hudStan) return; hudStan = stan;
  $('#fala').innerHTML = `${s.fala ? `Fala ${s.fala}` : 'Przygotuj się'}<small>${s.stan === 'przerwa' ? `Następna za ${Math.max(0, Math.ceil(s.licznik))} s` : `Wrogowie: ${zostalo}`} · ${Math.round(s.punkty)} pkt</small>`;
  $('#bronie').innerHTML = Array.from({ length: RYCERZ.miejsca }, (_, i) => `<div class="miejsce ${i === g.wybrana && g.bronie[i] ? 'on' : ''}"><small>${html(nazwa('bron' + (i + 1)))}</small>${g.bronie[i] ? BRONIE[g.bronie[i]].nazwa : 'puste'}${g.bronie[i] === 'luk' ? ` (${g.strzaly})` : ''}</div>`).join('');
  $('#podpowiedz').innerHTML = czeka ? czeka : l ? `<kbd>${html(nazwa('podnies'))}</kbd> ${g.bronie.length < RYCERZ.miejsca ? 'podnieś' : 'zamień na'}: ${BRONIE[l.typ].nazwa}` : '';
}

// ---------- gra ze znajomym ----------
// Gospodarz liczy całą walkę i 30 razy na sekundę wysyła jej obraz. Gość wysyła wejścia, a własnego rycerza liczy też u siebie.
const kolega = { wszedl: false, pauza: true, we: [], ack: 0, pusto: 0, rycerz: null }, blad = { x: 0, y: 0, z: 0 }; // blad: poprawka położenia, którą obraz nadrabia stopniowo
const PRZEWIDZIANE = new Set(['zamach', 'unik', 'skok', 'ladowanie', 'szal', 'brakStrzal', 'grom', 'strzal', 'rzut']);
let wSwiecie = false, nrGry = 1, graGospodarza = 0, stoiGospodarz = '', nadano = 0, doWyslania = [], historia = [], doPaczki = [], nrWejscia = 0, wybranoPo = -1;
const naWybor = () => s.dary && s.licznik < 5.4;
// Pauza i wybór daru zatrzymują grę obu osobom.
function naCoCzekam() {
  if (!siec.polaczona) return '';
  if (siec.gosc) return !wSwiecie || !gra ? '' : !graGospodarza ? 'Łączę z areną…' : stoiGospodarz === 'pauza' ? 'Znajomy zatrzymał grę' : naWybor() && (wybranoPo === s.fala || s.gracz.wybral) ? 'Znajomy wybiera dar' : historia.length > 110 ? 'Słabe połączenie…' : '';
  return !kolega.wszedl || !gra ? '' : kolega.pauza ? 'Znajomy zatrzymał grę' : naWybor() && s.gracz.wybral ? 'Znajomy wybiera dar' : '';
}
function zglosPauze() { if (!siec.polaczona) return; if (siec.gosc) { if (wSwiecie) wyslij({ r: 'pauza', v: gra ? 0 : 1 }); } else if (kolega.wszedl) nadaj(performance.now()); }
function nadaj(teraz) { nadano = teraz; const [t, ile] = zmiesc(s, { ack: kolega.ack, gra: nrGry, stoi: gra ? '' : 'pauza', zdarzenia: doWyslania }); if (wyslij(t)) doWyslania.splice(0, ile); else if (doWyslania.length > 190) doWyslania.splice(0, 60); }
function krokGoscia(dt, rusza) {
  if (!wSwiecie) return;
  for (const k in blad) blad[k] *= Math.exp(-dt * 12);
  if (rusza && graGospodarza) {
    zapas += dt; plyn(s, dt, siec.wolna ? 0.16 : 0.05);
    while (zapas >= KROK) { zapas -= KROK; const t = pakujWe(wejscie(KROK)), we = czytajWe(t); if (!we) continue; nrWejscia++; if (s.gracz.hp > 0) przewiduj(s, KROK, we); else s.zdarzenia = []; historia.push({ n: nrWejscia, we }); doPaczki.push(t); poKroku(); for (const e of s.zdarzenia) if (PRZEWIDZIANE.has(e.typ)) reaguj(e); }
  }
  if (doPaczki.length > (siec.wolna ? 7 : 1) && wyslij({ r: 'we', n: nrWejscia - doPaczki.length + 1, l: doPaczki })) doPaczki = []; else if (doPaczki.length > 60) doPaczki.shift();
  if (naWybor() && !s.gracz.wybral && wybranoPo !== s.fala) { if (!wybor && gra) pokazDary(); } else if (wybor) { wybor = false; $('#dary').hidden = true; }
}
function odGospodarza(d) {
  const st = czytajStan(d); if (!st || !wSwiecie) return;
  if (st.gra !== graGospodarza) { graGospodarza = st.gra; s = nowySwiat(); s.gracz = s.gracze[0]; historia = []; doPaczki = []; wybranoPo = -1; wyczysc(); Object.assign(blad, { x: 0, y: 0, z: 0 }); wpiszStan(s, st, historia, KROK); niebo.ustaw(pogodaFali(s.fala)); }
  else { const { x, y, z } = s.gracz; wpiszStan(s, st, historia, KROK); const g = s.gracz; for (const [k, v] of [['x', x - g.x], ['y', y - g.y], ['z', z - g.z]]) blad[k] += v; if (Math.hypot(blad.x, blad.z) > 3) blad.x = blad.y = blad.z = 0; }
  stoiGospodarz = st.stoi;
  for (const e of st.zdarzenia) if (!(e.g === 1 && PRZEWIDZIANE.has(e.typ))) reaguj(e);
}
na.zapas = () => razemInfo('Sieć blokuje połączenie bezpośrednie. Łączę przez serwer…');
na.polaczono = () => {
  if (siec.gosc) { wSwiecie = false; graGospodarza = 0; menu('Jesteście połączeni', 'Walczysz u boku znajomego w zielonej zbroi. Gdy jeden padnie, drugi może go podnieść, stojąc przy nim 3 sekundy.', 'Wejdź na arenę'); }
  else Object.assign(kolega, { wszedl: false, pauza: true, we: [], ack: 0, pusto: 0, zapas: siec.wolna ? 14 : 4 });
  pokazRazem();
};
na.wiadomosc = (d) => {
  if (siec.gosc) return odGospodarza(d);
  if (d.r === 'pauza') {
    kolega.pauza = !!d.v;
    if (!kolega.wszedl && !d.v) { kolega.wszedl = true; doWyslania = []; dodajGracza(s, s.stan === 'koniec' ? null : kolega.rycerz); kolega.rycerz = s.gracze[1]; wstawRycerza(towarzysz); napisz('Znajomy wchodzi na arenę!', 3000); dzwiek.graj('rog'); pokazRazem(); nadaj(performance.now()); }
  } else if (!kolega.wszedl) return;
  else if (d.r === 'we') dodajWejscia(kolega, d);
  else if (d.r === 'dar' && s.gracze[1]) { wybierzDar(s, d.i, s.gracze[1]); hudStan = ''; }
};
na.rozlaczono = () => { if (wSwiecie) koniecGoscia('Połączenie ze znajomym zostało zerwane. Możesz dołączyć jeszcze raz tym samym kodem.'); else { kolegaWyszedl(); napisz('Znajomy opuścił arenę', 3000); } pokazRazem(); };
function kolegaWyszedl() { if (s.gracze.length > 1 && !s.gosc) { kolega.rycerz = s.gracze[1]; usunGracza(s); } kolega.wszedl = false; hudStan = ''; }
function koniecGoscia(powod) { wSwiecie = false; gra = false; wybor = false; $('#dary').hidden = true; blad.x = blad.y = blad.z = 0; s = nowySwiat(); wyczysc(); if (document.pointerLockElement) document.exitPointerLock(); menu('Arena Rycerza', powod, 'Walcz samotnie'); }
// Kod może przyjść w linku: #gra=KOD
const razemInfo = (t) => { $('#razemInfo').textContent = t; }, poleKod = $('#kod'); { const k = /[#&]gra=([A-Za-z0-9]{8})\b/.exec(location.hash)?.[1]?.toUpperCase(); if (DOBRY_KOD.test(k)) { poleKod.value = k; razemInfo('Masz zaproszenie. Kliknij „Dołącz”.'); } }
function pokazRazem(info) {
  const j = siec.jest; $('#stworz').hidden = $('#dolaczanie').hidden = j; $('#rozlacz').hidden = !j; $('#zaproszenie').hidden = !j || siec.gosc; $('#zaproszenie b').textContent = siec.kod;
  razemInfo(info ?? (!j ? '' : siec.gosc ? (siec.polaczona ? (siec.wolna ? 'Połączono przez serwer. Wrogowie mogą reagować z małym opóźnieniem.' : 'Połączono ze znajomym.') : 'Łączę z gospodarzem…') : siec.polaczona ? 'Znajomy dołączył. Wejdź na arenę!' : 'Wyślij kod znajomemu. Możesz już wejść na arenę, dołączy w trakcie.'));
}
async function sprobuj(co, opis) { const g = [$('#stworz'), $('#dolacz')]; for (const b of g) b.disabled = true; razemInfo(opis); try { await co(); pokazRazem(); } catch (b) { pokazRazem(b.message); } for (const b of g) b.disabled = false; }
$('#stworz').addEventListener('click', () => sprobuj(stworz, 'Tworzę zaproszenie…'));
const wejdzKodem = () => { const k = poleKod.value.trim().toUpperCase(); if (!DOBRY_KOD.test(k)) return razemInfo('Kod ma 8 znaków. Dostaniesz go od osoby, która zaprasza.'); sprobuj(() => dolacz(k), 'Łączę z gospodarzem…'); };
$('#dolacz').addEventListener('click', wejdzKodem); poleKod.addEventListener('keydown', (e) => { if (e.key === 'Enter') wejdzKodem(); });
$('#rozlacz').addEventListener('click', () => { const gosc = wSwiecie || siec.gosc; zakoncz(); if (gosc) koniecGoscia('Wspólna gra zakończona.'); else kolegaWyszedl(); pokazRazem(''); });
$('#kopiuj').addEventListener('click', async () => { const l = `${location.origin}${location.pathname}#gra=${siec.kod}`; try { await navigator.clipboard.writeText(l); razemInfo('Link skopiowany. Wyślij go znajomemu.'); } catch { razemInfo(l); } });

// ---------- pętla ----------
// Jakość: ultra trzyma pełną rozdzielczość, auto schodzi niżej, gdy gra gubi klatki, i pamięta to na następny raz.
let tryb = 'auto', jakosc = 1.5, klatek = 0, dlugie = 0, odKiedy = 0, powroty = 0, zaciecia = 0; try { tryb = localStorage.getItem('rycerz3d-grafika') || 'auto'; } catch { /* bez zapisu */ }
function ustawTryb(t) { tryb = t; jakosc = t === 'ultra' ? max(1, devicePixelRatio) : min(devicePixelRatio, t === 'szybka' ? 1 : 1.25); if (t === 'auto') try { jakosc = min(jakosc, max(0.75, +localStorage.getItem(KLUCZ_J) || 9)); } catch { /* bez zapisu */ } obraz.probki(t === 'ultra' ? 8 : 2); klatek = odKiedy = powroty = 0; const c = niebo.slonce.shadow, n = t === 'ultra' ? 4096 : t === 'szybka' ? 1536 : 2048; if (c.mapSize.x !== n) { c.mapSize.set(n, n); c.map?.dispose(); c.map = null; } try { localStorage.setItem('rycerz3d-grafika', t); } catch { /* bez zapisu */ } rozmiar(); }
$('#grafika').value = tryb; $('#grafika').addEventListener('change', (e) => ustawTryb(e.target.value));
function zmienJakosc(j) { jakosc = max(0.75, min(devicePixelRatio, 1.25, j)); try { localStorage.setItem(KLUCZ_J, jakosc.toFixed(2)); } catch { /* bez zapisu */ } rozmiar(); }
function rozmiar() { rysownik.setPixelRatio(jakosc); rysownik.setSize(innerWidth, innerHeight); obraz.rozmiar(rysownik.domElement.width, rysownik.domElement.height); kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); }
addEventListener('resize', rozmiar); ustawTryb(tryb);
let ostatni = performance.now(), czas = 0, graOd = 0, nrKlatki = 0;
function klatka(teraz) {
  const przerwa = teraz - ostatni, dt = min(0.1, przerwa / 1000); ostatni = teraz; czas += dt;
  // Pojedynczy długi przestój to jeszcze nie słaba karta; dopiero trzeci obniża jakość bez powrotów. Przerwa ponad 3 s to przełączona karta przeglądarki.
  graOd = gra ? graOd || teraz : 0;
  if (gra && tryb === 'auto' && przerwa > 250 && przerwa < 3000 && teraz - graOd > 2000) { odKiedy = 0; if (++zaciecia % 3 === 0) { powroty = 3; zmienJakosc(jakosc * 0.85); } }
  if (gra && tryb === 'auto') { if (!odKiedy || teraz - odKiedy > 4000) { odKiedy = teraz; klatek = dlugie = 0; } else { klatek++; if (przerwa > 25) dlugie++; } if (teraz - odKiedy > 2000) { const sr = (teraz - odKiedy) / klatek, gubi = dlugie / klatek; odKiedy = teraz; klatek = dlugie = 0; if ((sr > 19 || gubi > 0.08) && jakosc > 0.75) { powroty++; zmienJakosc(jakosc * (sr > 28 ? 0.75 : 0.88)); } else if (sr < 17.2 && gubi < 0.01 && jakosc < min(devicePixelRatio, 1.25) && powroty < 1) zmienJakosc(jakosc * 1.1); } } else odKiedy = 0;
  if (doRozgrzania.length) rozgrzej(gra);
  const stoi = naCoCzekam(), rusza = gra && !wybor && !stoi;
  if (siec.gosc) krokGoscia(dt, rusza); else if (rusza) {
    if (zatrzymanie > 0) zatrzymanie -= dt; else zapas += dt * tempo; tempo = min(1, tempo + dt * 0.55);
    while (zapas >= KROK) { zapas -= KROK; krok(s, KROK, wejscie(KROK), kolega.wszedl ? wezWejscia(kolega) : []); poKroku(); for (const e of s.zdarzenia) reaguj(e); if (kolega.wszedl) doWyslania.push(...s.zdarzenia); if (s.dary && s.licznik < 5.4) { pokazDary(); break; } }
  }
  if (kolega.wszedl && teraz - nadano > (rusza ? 30 : 250) * (siec.wolna ? 4 : 1)) nadaj(teraz);
  const d = rusza ? dt * tempo : 0; synchronizuj(d);
  if (!gra && s.czas === 0) { kamera.position.set(sin(czas * 0.12) * 7, 2.4, cos(czas * 0.12) * 7); kamera.lookAt(0, 1.1, 0); animuj(rycerz, { v: 0 }, dt); } else ustawKamere(max(d, 0.001));
  if (d > 0) krokKrwi(d);
  if (d > 0) for (const g of s.gracze) { const R = model(g), smugaO = smugi[R === rycerz ? 0 : 1], a = g.akcja, o = OSTRZE[R.typ], t = a ? a.t / a.zamach : 0; smugaO.kolor.value.setRGB(...(g.szalCzas > 0 ? [4, 0.7, 0.2] : a?.mocny ? [1.9, 1.3, 0.6] : [0.8, 0.78, 0.74])); smugaO.krok(R.bron, o?.[0], o?.[1], o && a?.rodzaj === 'cios' && t > (a.mocny || a.ruch === 'mlyn' ? 0.78 : 0.66) && a.t < a.zamach + (a.czas - a.zamach) * 0.75, d); }
  zapal = max(0, zapal - dt * 0.3); arena.krok(czas, zapal, niebo.stan.ognie); niebo.krok(dt); MOKRO.value = niebo.stan.mokro;
  blyskW.intensity *= Math.exp(-dt * 7); if (niebo.stan.deszcz > 0.9 && Math.random() < dt * 0.13) { niebo.u.blysk.value = 1; dzwiek.graj('grom'); }
  niebo.pol.intensity = niebo.stan.polMoc + niebo.u.blysk.value * 4; const j = 0.35 + niebo.stan.moc * 0.16; czastki.swiatlo.value.copy(niebo.stan.kolor).multiplyScalar(j).add(niebo.stan.pole.clone().multiplyScalar(niebo.stan.polMoc * 0.35)); czastki.krok(d || (gra ? 0 : dt), czas, niebo.stan.deszcz, arena.zrodla, kamera.position, niebo.stan.smugi);
  if (d > 0) for (const p of s.pulapki) if (p.typ === 'ogien' && p.stan === 2 && Math.hypot(p.x - s.gracz.x, p.z - s.gracz.z) < 26) czastki.zar(p.x, p.z, p.r, d);
  obraz.krokFali(gra ? dt : 0, kamera);
  dzwiek.tlo(zapal, niebo.stan.deszcz, gra && s.stan === 'walka', s.wrogowie.some((w) => w.boss));
  // Cienie to drugie rysowanie całej sceny; co druga klatka wystarcza i odciąża procesor.
  rysownik.shadowMap.autoUpdate = tryb === 'ultra'; if (nrKlatki++ % 2 === 0) rysownik.shadowMap.needsUpdate = true;
  arena.pulapki(s, d || (gra ? 0 : dt), czas); if (nrKlatki % 4 === 0) mapa();
  hud(); obraz.rysuj(scena, kamera, niebo, czas, bol, s.gracz.szalCzas > 0 ? 1 : 0); requestAnimationFrame(klatka);
}
pokazKlawisze(); menu('Arena Rycerza', $('#opis').textContent, 'Wejdź na arenę'); requestAnimationFrame(klatka);
// Wejście otwiera się, gdy shadery są gotowe; przy bardzo wolnym łączu po 15 s i tak.
{ const g = $('#graj'), napis = g.textContent, otworz = () => { clearInterval(co); if (g.textContent === CZEKA) g.textContent = napis; g.disabled = false; g.focus(); }, CZEKA = 'Przygotowuję arenę…', od = performance.now(); g.disabled = true; g.textContent = CZEKA; const co = setInterval(() => { if ((skanyGotowe && !doRozgrzania.length) || performance.now() - od > 15000) otworz(); }, 100); }
window.arenaTest = { get s() { return s; }, ustaw(y, p) { yaw = kc = y; pochyl = p; bezMyszy = -1e9; }, rysownik, kamera, rycerz, wrogowie, utnij, scena, niebo, obraz, czastki, wezDar, get gotowe() { return skanyGotowe && !doRozgrzania.length; } };
