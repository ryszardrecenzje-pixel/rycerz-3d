// Zasady gry bez grafiki. Kąt 0 patrzy w stronę +z, kierunek = (sin kąt, cos kąt).
import { PULAPKI, DZIELNICE, odsun, przeszkodaW, zaslona, wolnaDroga, kierunek, wPulapce, wBagnie, wychylenie, zapadniaW, zaBrzeg } from './swiat.js';
import { ARENA, BRAMY, PULAPKA, RYCERZ, CEL_FALI, BRONIE, RZUT, OSZCZEP, GRAWITACJA_STRZALY, GLOWA, WROGOWIE, WALKA, SZARZA, SKOK, GARDA, CIECIE, ASYSTA, FALA, LUPY, RAZEM, BLOK, FIZYKA, RUCHY, COMBO, CIAG, KOPNIAK, SZAL, SERIA, BECZKI, DARY, skladFali, bossFali } from './dane.js';

const { sin, cos, atan2, min, max, sqrt, abs, PI } = Math;
const odl = (a, b) => sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const roznica = (a, b) => atan2(sin(a - b), cos(a - b));
const katDo = (a, b) => atan2(b.x - a.x, b.z - a.z);

// s.gracze: gospodarz i najwyżej jeden znajomy. s.gracz wskazuje tego, kogo dotyczy liczony właśnie krok, a między krokami gracza przy tym komputerze (s.ja).
const zdarz = (s, e) => { e.g = s.gracz.nr; s.zdarzenia.push(e); };
const zywi = (s) => s.gracze.filter((g) => g.hp > 0);
export const nowyGracz = (nr = 0) => ({ nr, x: 0, y: 0, z: 0, vy: 0, kat: 0, ruchKat: 0, ciag: '', ciagCzas: 0, poUniku: 0, r: RYCERZ.r, hp: RYCERZ.hp, bronie: [], wybrana: 0, strzaly: RYCERZ.strzaly, akcja: null, naciag: 0, unik: 0, przerwaUniku: 0, katUniku: 0, predkosc: 0, bol: 0, seria: 0, hpMax: RYCERZ.hp, kondycja: RYCERZ.kondycja, kondMax: RYCERZ.kondycja, oddech: 0, blok: 0, ogluszony: 0, szal: 0, szalCzas: 0, ratunek: 0, dol: 0, wybral: false,
  mod: { rany: 1, oddech: 1, kradziez: 0, krytyk: 0, pancerz: 1, tempo: 1, parowanie: 0, blok: 1, pociski: 1, szal: 1 } });
export function dodajGracza(s, dawny) { // dawny: rycerz znajomego, który wraca po zerwanym połączeniu
  const g = dawny ?? { ...nowyGracz(1), bronie: ['miecz'] }; g.x = s.gracze[0].x + 1.4; g.z = s.gracze[0].z; g.y = g.vy = 0; odsun(g); s.gracze[1] = g; return g;
}
export function usunGracza(s) { s.gracze.length = 1; s.gracz = s.gracze[0]; if (s.dary && s.gracz.wybral) { s.dary = null; s.gracz.wybral = false; } }

export function nowySwiat(los = Math.random) {
  const s = {
    los, ja: 0, id: 1, czas: 0, fala: 0, stan: 'przerwa', licznik: 9, punkty: 0, pokonani: 0, kolejka: [], wejscie: 0,
    wrogowie: [], pociski: [], lezace: [], beczki: [], zdarzenia: [], pulapki: PULAPKI.map((p) => ({ ...p, stan: 0, t: 0 })), dary: null, seria: 0, seriaCzas: 0,
    gracze: [nowyGracz()],
  };
  s.gracz = s.gracze[0];
  for (const [typ, x, z] of [['miecz', 0, 4], ['maczuga', -3.5, 3], ['luk', 3.5, 3]]) poloz(s, typ, x, z, 1, 0, true);
  poloz(s, 'strzaly', 4.6, 4, 12);
  dostawBeczki(s);
  return s;
}
export const bronGracza = (g) => g.bronie[g.wybrana] ?? 'piesc';

function dostawBeczki(s) { // brakujące wracają co falę
  BECZKI.gdzie.forEach(([x, z], nr) => { if (!s.beczki.some((b) => b.nr === nr)) s.beczki.push({ id: s.id++, nr, x, z, r: BECZKI.r, lont: -1 }); });
}
const odBeczek = (s, o) => { for (const b of s.beczki) { const d = odl(o, b), m = b.r + o.r; if (d < m && d > 0.001) { o.x = b.x + ((o.x - b.x) / d) * m; o.z = b.z + ((o.z - b.z) / d) * m; } } };
const podpal = (b) => { if (b.lont < 0) b.lont = BECZKI.lont; };
function krokBeczek(s, dt) {
  for (const b of s.beczki) {
    if (b.lont < 0 || (b.lont -= dt) > 0) continue;
    b.koniec = true; zdarz(s, { typ: 'wybuch', x: b.x, z: b.z });
    for (const w of s.wrogowie) if (odl(w, b) < BECZKI.zasieg + w.r && !zaslona(b, w)) zranWroga(s, w, BECZKI.rany * (w.boss ? 0.8 : 1), katDo(b, w), 14, 1, false, 'wybuch', false, 7.5);
    for (const g of s.gracze) if (odl(g, b) < BECZKI.zasieg && !zaslona(b, g)) { s.gracz = g; zranGracza(s, BECZKI.graczowi, katDo(b, g), null, false); }
    for (const q of s.beczki) if (q !== b && odl(q, b) < BECZKI.zasieg + 1) podpal(q);
  }
  if (s.beczki.some((b) => b.koniec)) s.beczki = s.beczki.filter((b) => !b.koniec);
}
export function wybierzDar(s, i, g = s.gracz) { // każdy wybiera dla siebie, propozycje znikają po ostatnim
  const id = s.dary?.[i]; if (!id || g.wybral) return;
  DARY[id].daj(g); g.wybral = true; if (s.gracze.every((q) => q.wybral)) { s.dary = null; for (const q of s.gracze) q.wybral = false; } zdarz(s, { typ: 'dar', id });
}

function poloz(s, typ, x, z, ile = 1, znika = 0, pion = false, y = 1.1) { // pion: wbita w piasek, inaczej spada z wysokości y
  const d = sqrt(x * x + z * z), m = d > ARENA - 1.5 ? (ARENA - 1.5) / d : 1;
  const p = { id: s.id++, typ, x: x * m, z: z * m, r: 0.3, ile, znika, pion, y };
  odsun(p, p.r, 0); const zap = zapadniaW(p.x, p.z, 0.3); if (zap) zaBrzeg(zap, p, 0.4); // nad otwartym dołem wisiałaby w powietrzu
  s.lezace.push(p);
  const bronie = s.lezace.filter((l) => BRONIE[l.typ]);
  if (bronie.length > LUPY.limitBroni) s.lezace.splice(s.lezace.indexOf(bronie[0]), 1);
}

// ---------- pułapki ----------
// Upadek pod zapadnię: lot, chwila na dnie, wspinaczka na brzeg. dol: WLOCIE podczas spadania, potem czas do wyjścia.
const WLOCIE = 9;
function krokDolu(s, o, dt, naDnie) {
  const P = PULAPKA.zapadnia, p = zapadniaW(o.x, o.z, 1.2); if (!p) { o.dol = o.y = o.vy = 0; return; }
  const m0 = max(0.3, p.r - o.r), x = o.x - p.x, z = o.z - p.z;
  if (o.dol >= WLOCIE) {
    o.vy -= FIZYKA.graw * dt; o.y += o.vy * dt; o.x = p.x + max(-m0, min(m0, x)); o.z = p.z + max(-m0, min(m0, z));
    if (o.y <= -P.gleb) { o.y = -P.gleb; o.vy = 0; o.dol = P.lezy + P.wspina; naDnie(P); }
    return;
  }
  o.dol -= dt; if (o.dol > P.wspina) return;
  if (o.dol <= 0) { zaBrzeg(p, o, o.r + 0.1); o.dol = o.y = 0; return; }
  const t = 1 - o.dol / P.wspina, os = abs(x) > abs(z) ? 'x' : 'z', q = o[os] - p[os], zn = q < 0 ? -1 : 1, m = t < 0.7 ? m0 : m0 + ((p.r + o.r + 0.1 - m0) * (t - 0.7)) / 0.3;
  o[os] = p[os] + zn * min(max(m0, m), abs(q) + 4 * dt); o.y = -P.gleb * (1 - min(1, t / 0.8)); o.kat = os === 'x' ? (zn * PI) / 2 : zn < 0 ? PI : 0;
}
function krokPulapek(s, dt) {
  const cele = [...zywi(s), ...s.wrogowie]; for (const o of cele) o.poPulapce = max(0, (o.poPulapce ?? 0) - dt);
  const ran = (p, o, kat, przerwa, odrzut, wyrzut) => {
    if (o.poPulapce > 0 || o.hp <= 0) return; const P = PULAPKA[p.typ]; o.poPulapce = przerwa;
    if (s.gracze.includes(o)) { s.gracz = o; zranGracza(s, P.gracz, kat, null, false); } else zranWroga(s, o, P.wrog * (o.boss ? PULAPKA.ulamekBossa : 1), kat, odrzut, 0.6, false, 'pulapka', false, wyrzut);
  };
  const zmien = (p, stan, t = 0) => { p.stan = stan; p.t = t; zdarz(s, { typ: 'pulapka', co: p.typ, stan, x: p.x, z: p.z }); };
  for (const p of s.pulapki) {
    if (p.typ === 'zapadnia') { // 0: czeka, 1: deski trzeszczą, 2: otwarta, 3: zamyka się. Nie zamyka się nad nikim.
      const P = PULAPKA.zapadnia; p.t -= dt;
      if (p.stan === 0) { if (cele.some((o) => !(o.y > 0) && !o.dol && o.hp > 0 && wPulapce(p, o))) zmien(p, 1, P.zwloka); }
      else if (p.t <= 0 && !(p.stan === 2 && cele.some((o) => o.dol > 0 && o.hp > 0 && wPulapce(p, o, 1.2)))) zmien(p, (p.stan + 1) % 4, p.stan === 1 ? P.czas : P.odnowa);
      if (p.stan === 2) for (const o of cele) if (!(o.y > 0) && !o.dol && o.hp > 0 && wPulapce(p, o, -0.15)) { o.dol = WLOCIE; o.vy = 0; if (!s.gracze.includes(o)) o.atak = o.szarza = 0; zdarz(s, { typ: 'wpadl', x: o.x, z: o.z }); }
    } else if (p.typ === 'kolce') { // 0: czeka, 1: trzask pod stopą, 2: ostrza w górze, 3: chowa się
      const P = PULAPKA.kolce; p.t -= dt;
      if (p.stan === 0) { if (cele.some((o) => !(o.y > 0) && o.hp > 0 && wPulapce(p, o))) zmien(p, 1, P.zwloka); }
      else if (p.t <= 0) zmien(p, (p.stan + 1) % 4, p.stan === 1 ? P.czas : P.odnowa);
      if (p.stan === 2) for (const o of cele) if (!(o.y > 0.6) && wPulapce(p, o, 0.2)) ran(p, o, o.kat + PI, 1, 2, 3.5);
    } else if (p.typ === 'ogien') {
      const P = PULAPKA.ogien, f = (s.czas + p.f) % P.okres, stan = f > P.okres - P.czas ? 2 : f > P.okres - P.czas - P.ostrzega ? 1 : 0; if (stan !== p.stan) zmien(p, stan);
      if (stan === 2) { for (const o of cele) if (wPulapce(p, o, 0.2)) ran(p, o, katDo(p, o), P.co, 2); for (const b of s.beczki) if (wPulapce(p, b, 0.5)) podpal(b); }
    } else if (p.typ === 'wahadlo') {
      const P = PULAPKA.wahadlo, x = sin(wychylenie(p, s.czas)) * P.ramie, v = cos(s.czas * P.tempo + p.f), bok = v > 0 ? 1 : -1, c = cos(p.kat), q = sin(p.kat); if (bok !== p.stan) zmien(p, bok);
      for (const o of cele) { const dx = o.x - p.x, dz = o.z - p.z; if (abs(dx * q + dz * c) < 0.2 + o.r && abs(dx * c - dz * q - x) < 0.45 + o.r && abs(v) > 0.35) ran(p, o, atan2(c * bok, -q * bok), 0.9, P.odrzut, 3); }
    }
  }
}

// Punkt, w który patrzy celownik: pierwszy wróg, filar, ziemia albo ściana na drodze promienia.
export function punktCelu(s, o, k, zasieg = 50) {
  for (let t = 1; t < zasieg; t += 0.2) {
    const p = { x: o.x + k.x * t, y: o.y + k.y * t, z: o.z + k.z * t };
    // Pomijamy to, co jest między kamerą a plecami rycerza.
    const przed = (p.x - s.gracz.x) * k.x + (p.z - s.gracz.z) * k.z > 0.8;
    if (p.y <= 0.02 || (przed && (p.x * p.x + p.z * p.z > ARENA * ARENA || przeszkodaW(p.x, p.y, p.z) || s.wrogowie.some((w) => w.hp > 0 && p.y < w.wys && odl(p, w) < w.r + 0.1)))) return p;
  }
  return { x: o.x + k.x * zasieg, y: o.y + k.y * zasieg, z: o.z + k.z * zasieg };
}

// Celownik z pomocą: jeśli promień mija wroga o włos, celujemy w jego tułów.
export function celZPomoca(s, o, k) {
  const p = punktCelu(s, o, k);
  if (s.wrogowie.some((w) => odl(w, p) < w.r + 0.3 && p.y > 0.05)) return p;
  let naj = null, kat = ASYSTA.kat;
  for (const w of s.wrogowie) {
    const x = w.x - o.x, y = w.wys * 0.62 - o.y, z = w.z - o.z, r = Math.acos(min(1, (x * k.x + y * k.y + z * k.z) / sqrt(x * x + y * y + z * z)));
    if (r < kat) { kat = r; naj = w; }
  }
  return naj ? { x: naj.x, y: naj.wys * 0.62, z: naj.z } : p;
}
// Wróg, do którego rycerz sam się zwraca. Trzymamy się poprzedniego, chyba że inny jest wyraźnie bliżej.
export function namierz(s, poprzedni, zasieg = ASYSTA.zasieg) {
  let naj = null, o = zasieg;
  for (const w of s.wrogowie) { const d = odl(w, s.gracz) - (w.id === poprzedni?.id ? 1.2 : 0) + (odl(w, s.gracz) < zasieg && zaslona(w, s.gracz) ? 6 : 0); if (d < o) { o = d; naj = w; } }
  return naj;
}

// we: { dx, dz: kierunek w świecie, kat, cel: {x,y,z}, atak i blok: trzymane, mocny, kop, szal, rzut, podnies, unik, miejsce }
// weKolegi: wejścia znajomego na ten krok; zwykle jedno, a gdy sieć przyśle je z opóźnieniem, żadne albo dwa.
export function krok(s, dt, we = {}, weKolegi = []) {
  s.zdarzenia = [];
  if (s.stan === 'koniec') return;
  s.czas += dt;
  for (const g of s.gracze) for (const w of g.nr ? weKolegi : [we]) if (g.hp > 0) { s.gracz = g; krokGracza(s, dt, w); }
  s.gracz = s.gracze[0];
  krokWrogow(s, dt);
  krokPociskow(s, dt);
  krokBeczek(s, dt);
  krokPulapek(s, dt);
  if ((s.seriaCzas -= dt) <= 0) s.seria = 0;
  if (s.zdarzenia.some((e) => e.typ === 'smierc')) s.wrogowie = s.wrogowie.filter((w) => w.hp > 0);
  for (const l of s.lezace) if (l.znika > 0 && (l.znika -= dt) <= 0) l.koniec = true;
  if (s.lezace.some((l) => l.koniec)) s.lezace = s.lezace.filter((l) => !l.koniec);
  krokRatunku(s, dt);
  s.gracz = s.gracze[s.ja];
  if (!zywi(s).length) { s.stan = 'koniec'; zdarz(s, { typ: 'koniec' }); return; }
  krokFali(s, dt);
  s.gracz = s.gracze[s.ja];
}
// Komputer gościa liczy naprzód tylko własnego rycerza, żeby ruch nie czekał na sieć. O trafieniach i łupach decyduje gospodarz (s.gosc blokuje je w zranWroga, wystrzel i zbieraj).
export function przewiduj(s, dt, we) { s.zdarzenia = []; if (s.gracz.hp > 0 && s.stan !== 'koniec') krokGracza(s, dt, we); }

function wstan(s, g, ulamek) {
  Object.assign(g, { hp: g.hpMax * ulamek, kondycja: g.kondMax, ratunek: 0, y: 0, vy: 0, akcja: null, ciag: '', naciag: 0, blok: 0, unik: 0, ogluszony: 0, predkosc: 0 });
  const p = g.dol > 0 && zapadniaW(g.x, g.z, 1.2); if (p) zaBrzeg(p, g, g.r + 0.1); g.dol = 0;
  s.gracz = g; zdarz(s, { typ: 'wstal' });
}
function krokRatunku(s, dt) {
  for (const g of s.gracze) if (g.hp <= 0) {
    g.ratunek = max(0, g.ratunek + (zywi(s).some((q) => odl(q, g) < RAZEM.zasieg) ? dt : -dt) / RAZEM.czas);
    if (g.ratunek >= 1) wstan(s, g, RAZEM.wstaje);
  }
}

function krokFali(s, dt) {
  if (s.stan === 'przerwa') {
    if ((s.licznik -= dt) > 0) return;
    s.fala++;
    s.stan = 'walka';
    s.kolejka = skladFali(s.fala, s.gracze.length);
    s.wejscie = 0;
    zdarz(s, { typ: 'fala', nr: s.fala, boss: bossFali(s.fala) });
  } else {
    if (s.kolejka.length && s.wrogowie.length < FALA.naraz && (s.wejscie -= dt) <= 0) { s.wejscie = 0.8; dodajWroga(s, s.kolejka.shift()); }
    if (s.kolejka.length || s.wrogowie.length) return;
    s.stan = 'przerwa';
    s.licznik = FALA.przerwa;
    for (const g of s.gracze) if (g.hp > 0) g.hp = min(g.hpMax, g.hp + FALA.leczenie); else wstan(s, g, RAZEM.wstaje);
    const pula = Object.keys(DARY); s.dary = Array.from({ length: 3 }, () => pula.splice(Math.floor(s.los() * pula.length), 1)[0]);
    dostawBeczki(s);
    const typy = ['miecz', 'maczuga', 'luk', 'wlocznia', 'topor'], kat = s.los() * 2 * PI;
    poloz(s, typy[Math.floor(s.los() * typy.length)], sin(kat) * 5, cos(kat) * 5, 1, 0, true);
    poloz(s, 'strzaly', sin(kat + 1) * 5, cos(kat + 1) * 5, 8);
    poloz(s, 'mikstura', sin(kat + 2) * 5, cos(kat + 2) * 5);
    // W jednej z dzielnic czeka lepsze zaopatrzenie, żeby opłacało się wyjść ze środka.
    const dz = DZIELNICE[Math.floor(s.los() * DZIELNICE.length)]; poloz(s, s.los() < 0.5 ? 'topor' : 'wlocznia', dz.x, dz.z, 1, 0, true); poloz(s, 'mikstura', dz.x + 0.9, dz.z); poloz(s, 'strzaly', dz.x - 0.9, dz.z, 10); s.skarb = dz;
    zdarz(s, { typ: 'poFali', gdzie: dz.nazwa, nr: s.fala, korona: s.fala === CEL_FALI });
  }
}
export function dodajWroga(s, rodzaj, miejsce) {
  const g = s.gracze[s.id % s.gracze.length], w = WROGOWIE[rodzaj], b = miejsce ?? [...BRAMY].sort((p, q) => odl(p, g) - odl(q, g))[Math.floor(s.los() * 3)], n = s.fala - 1;
  const o = { ...w, id: s.id++, rodzaj, x: b.x + s.los() * 0.5, z: b.z + s.los() * 0.5, y: 0, vy: 0, lezy: 0, kat: katDo(b, g), maxHp: w.hp * (w.boss && s.gracze.length > 1 ? RAZEM.hpBossa : 1) * (1 + FALA.hp * max(0, n)), rany: w.rany * (1 + FALA.rany * max(0, n)), odnowa: 0.6 + s.los(), atak: 0, ogluszony: 0, vx: 0, vz: 0, predkosc: 0, strona: s.los() < 0.5 ? 1 : -1, szarza: 0, doSzarzy: SZARZA.co, garda: GARDA, odslona: 0, ciosNr: 0, grozny: false, nrCiosu: Math.floor(s.los() * 9), seria: 1, bx: 0, bz: 0, cofa: 0, uskok: 0, zmiana: 0, zryw: s.los(), widzial: 0 };
  o.hp = o.maxHp;
  s.wrogowie.push(o);
  return o;
}

// ---------- gracz ----------
function krokGracza(s, dt, we) {
  const g = s.gracz;
  g.kat = we.kat ?? g.kat;
  g.bol = max(0, g.bol - dt);
  g.przerwaUniku -= dt;
  g.szalCzas = max(0, g.szalCzas - dt);
  if (we.szal && g.szal >= 100) { g.szal = 0; g.szalCzas = SZAL.czas; g.kondycja = g.kondMax; zdarz(s, { typ: 'szal' }); }
  if ((g.oddech -= dt) <= 0) g.kondycja = min(g.kondMax, g.kondycja + RYCERZ.regeneracja * g.mod.oddech * (g.blok > 0 ? 0.35 : 1) * dt);
  if (g.dol > 0) { g.akcja = null; g.ciag = ''; g.naciag = g.blok = g.unik = g.ogluszony = g.predkosc = 0; krokDolu(s, g, dt, (P) => { if (!s.gosc) zranGracza(s, P.gracz, g.kat, null, false, true); }); return; }
  // Grawitacja; w ciosie z powietrza rycerz spada szybciej.
  if (g.y > 0 || g.vy > 0) { g.vy -= FIZYKA.graw * (g.akcja?.ruch === 'grom' ? FIZYKA.pikowanie : 1) * dt; g.y += g.vy * dt; if (g.y <= 0) { g.y = g.vy = 0; zdarz(s, { typ: 'ladowanie' }); } }
  g.poUniku = max(0, g.poUniku - dt);
  if (g.akcja) g.ciagCzas = CIAG; else if ((g.ciagCzas -= dt) <= 0) g.ciag = '';
  if (g.ogluszony > 0) { g.ogluszony -= dt; g.akcja = null; g.ciag = ''; g.blok = g.naciag = g.predkosc = 0; return; }
  const d = sqrt((we.dx || 0) ** 2 + (we.dz || 0) ** 2);
  if (we.unik && g.przerwaUniku <= 0 && g.unik <= 0 && g.kondycja > 5 && g.y <= 0) {
    zmecz(g, RYCERZ.unik.koszt); g.blok = 0;
    g.unik = RYCERZ.unik.czas; g.przerwaUniku = RYCERZ.unik.przerwa; g.poUniku = RYCERZ.unik.czas + 0.4; g.ciag = ''; g.akcja = null; g.naciag = 0;
    g.katUniku = d ? atan2(we.dx, we.dz) : g.kat + PI;
    zdarz(s, { typ: 'unik' });
  }
  if (we.skok && g.y <= 0 && g.unik <= 0 && g.kondycja > 5 && !zajety(g)) { zmecz(g, FIZYKA.koszt); g.vy = FIZYKA.skok; g.y = 0.01; g.blok = 0; g.akcja = null; zdarz(s, { typ: 'skok' }); }
  let vx = 0, vz = 0;
  if (g.unik > 0) { g.unik -= dt; vx = sin(g.katUniku) * RYCERZ.unik.predkosc; vz = cos(g.katUniku) * RYCERZ.unik.predkosc; }
  else if (d) { const v = RYCERZ.szybkosc * (g.naciag ? 0.45 : g.blok > 0 ? 0.5 : zajety(g) ? 0.45 : 1) * (g.szalCzas > 0 ? 1.15 : 1) / d * (wBagnie(g) ? PULAPKA.bagno : 1); vx = we.dx * v; vz = we.dz * v; }
  const ak = g.akcja;
  if (ak?.wykrok && ak.t < ak.zamach) { // wykrok w stronę wroga, zatrzymuje się tuż przed nim
    const blisko = s.wrogowie.some((w) => odl(w, g) < w.r + 0.95 && abs(roznica(katDo(g, w), g.kat)) < 0.8);
    if (!blisko) { const v = ak.wykrok / ak.zamach; vx = vx * 0.3 + sin(g.kat) * v; vz = vz * 0.3 + cos(g.kat) * v; }
  }
  g.x += vx * dt; g.z += vz * dt;
  g.predkosc = sqrt(vx * vx + vz * vz);
  g.ruchKat = atan2(vx, vz);
  odBeczek(s, g); odsun(g);

  if (we.miejsce != null && we.miejsce < g.bronie.length && !zajety(g) && we.miejsce !== g.wybrana) { g.wybrana = we.miejsce; g.naciag = 0; g.akcja = null; g.ciag = ''; }
  zbieraj(s, we.podnies);

  const typ = bronGracza(g), b = BRONIE[typ];
  if (we.blok && g.akcja?.wykonana) g.akcja = null; // tarczę można podnieść zaraz po trafieniu
  if (g.akcja) {
    const a = g.akcja; a.t += dt;
    if (a.ruch === 'grom' && g.y > 0) a.t = min(a.t, a.zamach * 0.8); // cios spada dopiero razem z rycerzem
    if (!a.wykonana && a.t >= a.zamach) { a.wykonana = true; (a.rodzaj === 'rzut' ? rzuc : a.rodzaj === 'kop' ? kopnij : uderz)(s, we.cel); }
    else if (a.razy > 1 && a.t >= a.zamach + a.co) { a.razy--; a.co += a.odstep; uderz(s); }
    // Końcówkę ciosu można od razu zamienić w następny.
    if (a.t < a.czas) return;
    const dalej = we.atak || we.mocny || we.kop || we.rzut || we.blok;
    if (!dalej && a.t < (a.koniec ?? a.czas)) return;
    g.akcja = null;
    if (!dalej) return;
  }
  if (g.unik > 0) return;
  if (we.blok && typ !== 'luk' && g.kondycja > 0) { g.blok += dt; g.naciag = 0; return; }
  g.blok = 0;
  const tempo = g.mod.tempo * (g.szalCzas > 0 ? SZAL.tempo : 1);
  if (we.kop && g.kondycja > 0 && g.y <= 0) { const { id, r } = nastepny(g, 'O', typ); zmecz(g, KOPNIAK.koszt); g.naciag = 0; g.seria++; g.akcja = { rodzaj: 'kop', ruch: id, anim: 'kop', nr: g.seria, t: 0, zamach: KOPNIAK.zamach, czas: KOPNIAK.czas, koniec: KOPNIAK.czas * 1.3, wykrok: 0.4 }; zdarz(s, { typ: 'zamach', bron: 'kop', nazwa: r?.nazwa }); return; }
  if (we.rzut && b.rzut && g.y <= 0) { g.naciag = 0; const R = typ === 'wlocznia' ? OSZCZEP : RZUT; g.akcja = { rodzaj: 'rzut', anim: typ === 'wlocznia' ? 'oszczep' : null, nr: ++g.seria, t: 0, zamach: R.zamach, czas: R.czas, wykrok: R.wykrok }; return; }
  if (typ === 'luk') {
    if (we.atak && g.strzaly > 0) g.naciag = min(1, g.naciag + dt / b.naciag);
    else if (g.naciag > 0) {
      if (g.naciag > 0.2) { g.strzaly--; wystrzel(s, { typ: 'strzala', sila: b.rany * g.naciag * g.mod.pociski * mnoznik(s), moj: true }, we.cel, b.predkosc * (0.45 + 0.55 * g.naciag), GRAWITACJA_STRZALY); zdarz(s, { typ: 'strzal' }); }
      g.naciag = 0;
    } else if (we.atak && !s.brakStrzal) zdarz(s, { typ: 'brakStrzal' });
    s.brakStrzal = we.atak && !g.strzaly;
  } else if ((we.atak || we.mocny) && g.kondycja > 0) {
    const { id, r } = nastepny(g, we.mocny ? 'U' : 'J', typ), zamach = (b.zamach * (r.zamach ?? 1)) / tempo, czas = (b.czas * (r.czas ?? 1)) / tempo;
    g.seria++; zmecz(g, b.koszt * (r.koszt ?? 1));
    const odstep = r.razy ? (czas - zamach) / (r.razy + 0.5) : 0;
    g.akcja = { rodzaj: 'cios', ruch: id, anim: r.anim, bron: typ, mocny: !!r.mocny, seria: g.seria, nr: g.seria, t: 0, zamach, czas, koniec: czas * 1.35, wykrok: r.wykrok ?? 0, razy: r.razy ?? 1, odstep, co: odstep };
    zdarz(s, { typ: 'zamach', bron: typ, mocny: !!r.mocny, nazwa: r.nazwa });
  }
}
const zajety = (g) => !!g.akcja && g.akcja.t < g.akcja.czas;
// Następny ruch zależy od tego, co było w ciągu: J, JJ, JJJ to coraz mocniejsze cięcia, U i O zamykają combo.
function nastepny(g, klawisz, typ) {
  let id = null;
  if (g.y > 0 && klawisz !== 'O') { id = 'grom'; g.vy = min(g.vy, 1.5); }
  else if (g.poUniku > 0 && klawisz === 'J') { id = 'zryw'; g.poUniku = 0; }
  else {
    g.ciag += klawisz; id = COMBO[g.ciag];
    if (!id) {
      if (klawisz !== 'J') g.ciag = klawisz;
      else if (!/^J+$/.test(g.ciag)) g.ciag = 'J';
      id = klawisz === 'O' ? 'kop' : klawisz === 'U' ? 'mocny' : typ === 'wlocznia' ? ['sztych', 'sztych', 'prawo', 'mlyn'][(g.ciag.length - 1) % 4] : ['prawo', 'lewo', 'gora', 'mlyn'][(g.ciag.length - 1) % 4];
    }
  }
  const r = RUCHY[id]; if (r?.koniec) g.ciag = '';
  return { id, r };
}
function zmecz(g, ile) { if (g.szalCzas > 0) return; g.kondycja = max(0, g.kondycja - ile); g.oddech = RYCERZ.oddech * (g.kondycja <= 0 ? 2 : 1); }
export function najblizszaBron(s) {
  let naj = null, o = 2;
  for (const l of s.lezace) if (BRONIE[l.typ] && odl(l, s.gracz) < o) { o = odl(l, s.gracz); naj = l; }
  return naj;
}
function zbieraj(s, podnies) {
  if (s.gosc) return;
  const g = s.gracz;
  for (const l of s.lezace) if (!BRONIE[l.typ] && !l.koniec && odl(l, g) < 1.1) {
    if (l.typ === 'mikstura') { if (g.hp >= g.hpMax) continue; g.hp = min(g.hpMax, g.hp + LUPY.leczy); } else g.strzaly += l.ile;
    l.koniec = true; zdarz(s, { typ: 'zebrano', co: l.typ, ile: l.ile });
  }
  // Do wolnego miejsca broń wpada sama, E służy do zamiany i do sięgania dalej.
  const l = !zajety(g) && najblizszaBron(s), b = l && (podnies || (g.bronie.length < RYCERZ.miejsca && odl(l, g) < 1.1)) ? l : null;
  if (!b) return;
  b.koniec = true;
  g.naciag = 0;
  if (g.bronie.length < RYCERZ.miejsca) { g.bronie.push(b.typ); if (podnies || g.bronie.length === 1) g.wybrana = g.bronie.length - 1; }
  else { const stara = g.bronie[g.wybrana]; g.bronie[g.wybrana] = b.typ; poloz(s, stara, g.x, g.z); }
  zdarz(s, { typ: 'zebrano', co: b.typ, ile: 1 });
}
function uderz(s) {
  const g = s.gracz, b = BRONIE[g.akcja.bron], r = RUCHY[g.akcja.ruch], m = g.akcja.mocny, zasieg = b.zasieg + (r.zasieg ?? 0), luk = r.luk ?? b.luk;
  if (g.akcja.ruch === 'grom') zdarz(s, { typ: 'grom', x: g.x, z: g.z });
  for (const q of s.beczki) if (odl(q, g) < zasieg + q.r && abs(roznica(katDo(g, q), g.kat)) < luk) podpal(q);
  for (const w of s.wrogowie) {
    const o = odl(w, g);
    if (o < zasieg + w.r && abs(w.y - g.y) < 2.3 && (o < w.r + 0.6 || abs(roznica(katDo(g, w), g.kat)) < luk) && !zaslona(g, w)) zranWroga(s, w, b.rany * (r.rany ?? 1) * mnoznik(s) * (0.9 + s.los() * 0.2), katDo(g, w), b.odrzut * (r.odrzut ?? 1), m ? max(0.7, b.ogluszenie) : b.ogluszenie, false, g.akcja.bron, m, r.wyrzut);
  }
}
const mnoznik = (s) => s.gracz.mod.rany * (s.gracz.szalCzas > 0 ? SZAL.rany : 1) * (s.gracz.mod.krytyk && s.los() < s.gracz.mod.krytyk ? 2 : 1);
function kopnij(s) {
  const g = s.gracz, r = RUCHY[g.akcja.ruch] ?? {};
  for (const w of s.wrogowie) if (odl(w, g) < KOPNIAK.zasieg + w.r && abs(roznica(katDo(g, w), g.kat)) < KOPNIAK.luk && !zaslona(g, w)) { w.pchniety = 0.5; zranWroga(s, w, KOPNIAK.rany * (r.rany ?? 1) * g.mod.rany, katDo(g, w), KOPNIAK.odrzut * (r.odrzut ?? 1), KOPNIAK.ogluszenie, false, 'kop', true, r.wyrzut); }
  for (const q of s.beczki) if (odl(q, g) < KOPNIAK.zasieg + q.r && abs(roznica(katDo(g, q), g.kat)) < KOPNIAK.luk) podpal(q);
}
function rzuc(s, cel) {
  const g = s.gracz, typ = bronGracza(g), wl = typ === 'wlocznia', R = wl ? OSZCZEP : RZUT;
  g.bronie.splice(g.wybrana, 1);
  g.wybrana = max(0, min(g.wybrana, g.bronie.length - 1));
  wystrzel(s, { typ, sila: BRONIE[typ].rzut * g.mod.pociski * mnoznik(s), moj: true, grot: wl ? OSZCZEP.grot : 0 }, cel, R.predkosc, R.grawitacja);
  zdarz(s, { typ: 'rzut' });
}
function wystrzel(s, p, cel, v, graw, skad = s.gracz) {
  if (s.gosc) return;
  const x = skad.x + sin(skad.kat) * 0.5, z = skad.z + cos(skad.kat) * 0.5, y = 1.45;
  cel ??= { x: skad.x + sin(skad.kat) * 20, y: 1.2, z: skad.z + cos(skad.kat) * 20 };
  const dx = cel.x - x, dy = cel.y - y, dz = cel.z - z, poz = sqrt(dx * dx + dz * dz) || 0.01, t = sqrt(poz * poz + dy * dy) / v;
  // Poprawka na opadanie, żeby pocisk trafiał tam, gdzie wskazuje celownik.
  s.pociski.push({ id: s.id++, kto: s.gracz.nr, ...p, x, y, z, vx: dx / t, vy: dy / t + (graw * t) / 2, vz: dz / t, graw, t: 0 });
}

function zranWroga(s, w, ile, kat, odrzut, ogluszenie, glowa, bron, lamie, wyrzut = 0) {
  if (w.hp <= 0 || s.gosc) return;
  const m = w.boss ? 0.15 : w.twardy ? 0.5 : 1, g = s.gracz;
  // Tarcza zatrzymuje ciosy i pociski z przodu, dopóki wróg nie atakuje i nie jest ogłuszony.
  if (w.tarcza && w.ogluszony <= 0 && w.atak <= 0 && bron !== 'wybuch' && bron !== 'pulapka' && abs(roznica(kat + PI, w.kat)) < 1.1) {
    w.garda -= lamie ? GARDA : ile > 45 ? 2 : 1;
    if (w.garda > 0) { w.vx += sin(kat) * odrzut * 0.5; w.vz += cos(kat) * odrzut * 0.5; zdarz(s, { typ: 'zablokowane', x: w.x, y: 1.2, z: w.z, id: w.id }); return; }
    w.garda = GARDA; w.ogluszony = w.odslona = 1.5; ile *= 0.5; zdarz(s, { typ: 'przelamanie', id: w.id, x: w.x, y: 1.2, z: w.z });
  }
  if (w.odslona > 0) ile *= BLOK.premia;
  // Wrogów w powietrzu można podbijać kolejnymi ciosami.
  if (w.y > 0.1) { ile *= 1.2; w.vy = max(w.vy, 3.2); }
  if (wyrzut && !w.boss) { w.vy = wyrzut * (w.twardy ? 0.62 : 1); w.y = max(w.y, 0.01); w.ogluszony = max(w.ogluszony, 0.5); w.atak = 0; zdarz(s, { typ: 'wyrzut', id: w.id }); }
  w.hp -= ile;
  s.seria = min(SERIA.max, s.seria + 1); s.seriaCzas = SERIA.czas;
  if (g.szalCzas > 0) g.hp = min(g.hpMax, g.hp + SZAL.leczy); else g.szal = min(100, g.szal + ile * SZAL.zaRany * g.mod.szal);
  w.vx += sin(kat) * odrzut * m; w.vz += cos(kat) * odrzut * m;
  // Twardym wrogom atak przerywa tylko mocne ogłuszenie, bossowi nic.
  if (!w.boss && (!w.twardy || ogluszenie >= 0.6)) { w.ogluszony = max(w.ogluszony, ogluszenie * m); w.atak = 0; }
  zdarz(s, { typ: 'trafienie', id: w.id, x: w.x, y: w.y + (glowa ? w.wys * 0.9 : w.wys * 0.65), z: w.z, ile, glowa, kat, bron, mocny: lamie });
  const tnie = BRONIE[bron]?.tnie;
  if (w.hp > 0) { if (tnie && !w.boss && !w.brak && w.hp < w.maxHp * CIECIE.ponizej && s.los() < CIECIE.szansa) odetnijReke(s, w, kat); return; }
  if (tnie) {
    const czesci = ['glowa', 'lokiecP', 'lokiecL', 'ramieP', 'ramieL', 'kolanoP', 'kolanoL'].filter((c) => !w.brak || !c.endsWith(w.brak) || c.startsWith('kolano'));
    zdarz(s, { typ: 'uciecie', id: w.id, czesc: glowa || w.boss ? 'glowa' : czesci[Math.floor(s.los() * czesci.length)], kat });
  }
  padl(s, w, kat, glowa);
}
function odetnijReke(s, w, kat) {
  w.brak = s.los() < 0.5 ? 'P' : 'L';
  if (w.brak === 'L') w.tarcza = false;
  zdarz(s, { typ: 'uciecie', id: w.id, czesc: 'lokiec' + w.brak, kat });
  // Bez prawej ręki nie ma czym walczyć, a z łuku nie strzeli się jedną.
  if (w.brak === 'P' || w.bron === 'luk') { poloz(s, w.bron, w.x, w.z); Object.assign(w, { bron: 'piesc', rany: w.rany * CIECIE.rany, zasieg: CIECIE.zasieg, zamach: 0.45, przerwa: 1, atak: 0, skok: false }); }
}
function padl(s, w, kat, glowa) {
  w.hp = 0;
  const g = s.gracz;
  s.punkty += w.punkty * (glowa ? 1.5 : 1) * (1 + s.seria * SERIA.premia); s.pokonani++;
  if (g.hp > 0) g.hp = min(g.hpMax, g.hp + g.mod.kradziez);
  if (g.szalCzas <= 0) g.szal = min(100, g.szal + SZAL.zaZabicie * g.mod.szal);
  const upuscil = !!BRONIE[w.bron].rzut && (w.boss || s.los() < LUPY.bron);
  zdarz(s, { typ: 'smierc', id: w.id, kat, boss: w.boss, vx: w.vx, vy: w.vy, vz: w.vz, upuscil });
  if (upuscil) poloz(s, w.bron, w.x, w.z, 1, 0, false, w.y + 1.1);
  if (w.bron === 'luk') poloz(s, 'strzaly', w.x + 0.6, w.z, LUPY.strzaly);
  if (w.boss || s.los() < LUPY.mikstura) poloz(s, 'mikstura', w.x - 0.6, w.z);
}
// kto: wróg zadający cios (null dla pocisku lub wybuchu); mozna: czy tarcza to zatrzyma
function zranGracza(s, ile, kat, kto = null, mozna = true, naDnie = false) {
  const g = s.gracz;
  if (g.unik > 0 || g.hp <= 0 || (g.dol > 0 && !naDnie)) return false; // do dołu nie sięga żaden cios
  ile *= g.mod.pancerz;
  if (g.blok > 0 && mozna && abs(roznica(kat + PI, g.kat)) < BLOK.kat) {
    if (g.blok < BLOK.parowanie + g.mod.parowanie) {
      g.kondycja = min(g.kondMax, g.kondycja + 18); g.szal = min(100, g.szal + 9 * g.mod.szal);
      if (kto) { kto.ogluszony = BLOK.odslona * (kto.boss ? 0.6 : 1); kto.odslona = kto.ogluszony; kto.atak = 0; kto.ciosNr = 0; }
      zdarz(s, { typ: 'parowanie', id: kto?.id, kat }); return true;
    }
    zmecz(g, ile * BLOK.koszt * g.mod.blok); g.oddech = RYCERZ.oddech;
    if (g.kondycja > 0 || g.szalCzas > 0) { zdarz(s, { typ: 'blok', kat }); return true; }
    g.ogluszony = BLOK.przelamanie; g.blok = 0; ile *= 0.5; zdarz(s, { typ: 'gardaGracza' });
  }
  s.seria = 0;
  g.hp -= ile; g.bol = 0.35;
  zdarz(s, { typ: 'bol', ile, kat });
  if (g.hp <= 0) { g.hp = 0; g.akcja = null; g.predkosc = g.ratunek = 0; if (zywi(s).length) zdarz(s, { typ: 'padl' }); }
  return true;
}

// ---------- wrogowie ----------
// Wróg idzie na bliższego rycerza, ale nie zmienia zdania w środku ciosu ani o byle krok.
const celWroga = (w, cele) => (cele.length < 2 || (cele.includes(w.cel) && (w.atak > 0 || w.szarza > 0)) ? (cele.includes(w.cel) ? w.cel : cele[0]) : cele.reduce((a, b) => (odl(w, b) - (b === w.cel ? 2 : 0) < odl(w, a) - (a === w.cel ? 2 : 0) ? b : a)));
function krokWrogow(s, dt) {
  const cele = zywi(s); if (!cele.length) return;
  for (const w of s.wrogowie) w.cel = celWroga(w, cele);
  // Naraz naciera tylko kilku, reszta krąży i czeka na swoją kolej.
  const ilu = 2 + Math.floor(s.fala / 3);
  for (const g of cele) s.wrogowie.filter((w) => w.cel === g && w.bron !== 'luk').sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || odl(a, g) - odl(b, g)).forEach((w, i) => { w.naciera = i < ilu; });
  for (const w of s.wrogowie) { w.odslona = max(0, w.odslona - dt); w.pchniety = max(0, (w.pchniety ?? 0) - dt); }
  for (const w of s.wrogowie) {
    const g = s.gracz = w.cel;
    w.x += w.vx * dt; w.z += w.vz * dt; const op = w.y > 0 ? 0.8 : 7; w.vx *= 1 - op * dt; w.vz *= 1 - op * dt;
    w.predkosc = 0; w.lezy = max(0, w.lezy - dt);
    if (w.y > 0 || w.vy > 0) {
      w.vy -= FIZYKA.graw * dt; w.y += w.vy * dt;
      if (w.y <= 0) { const v = -w.vy; w.y = w.vy = 0; w.lezy = FIZYKA.lezenie; w.ogluszony = max(w.ogluszony, FIZYKA.lezenie); zdarz(s, { typ: 'upadek', id: w.id, x: w.x, z: w.z }); if (v > FIZYKA.upadek) zranWroga(s, w, (v - FIZYKA.upadek) * FIZYKA.ranyUpadku, w.kat + PI, 0, 0.3, false, 'mur'); }
    }
    if (w.brak && w.hp > 0 && (w.hp -= CIECIE.krwawienie * dt) <= 0) padl(s, w, w.kat + PI, false);
    if (w.hp <= 0) continue;
    if (w.dol > 0) { w.vx = w.vz = w.bx = w.bz = 0; krokDolu(s, w, dt, (P) => zranWroga(s, w, P.wrog * (w.boss ? PULAPKA.ulamekBossa : 1), w.kat, 0, 0.3, false, 'pulapka')); continue; }
    if (w.y > 0) w.bx = w.bz = 0; else if (w.ogluszony > 0) { w.ogluszony -= dt; w.bx = w.bz = 0; } else mysl(s, w, dt);
    for (const q of s.wrogowie) if (q !== w && !q.dol) { const o = odl(w, q), m = w.r + q.r + 0.15; if (o < m && o > 0.001) { w.x += ((w.x - q.x) / o) * (m - o) * 0.4; w.z += ((w.z - q.z) / o) * (m - o) * 0.4; } }
    for (const q of cele) if (!q.dol) { const o = odl(w, q), m = w.r + q.r; if (o < m && o > 0.001) { w.x += ((w.x - q.x) / o) * (m - o); w.z += ((w.z - q.z) / o) * (m - o); } }
    const x0 = w.x, z0 = w.z; odBeczek(s, w); const x1 = w.x, z1 = w.z; odsun(w);
    // Szarża zakończona na murze ogłusza szarżującego.
    if (w.szarza > 0 && (w.x - x1) ** 2 + (w.z - z1) ** 2 > 0.01) { w.szarza = 0; w.ogluszony = w.odslona = 1.3; zdarz(s, { typ: 'oMur', x: w.x, z: w.z }); }
    // Kopnięty w mur albo filar dostaje dodatkowo.
    if (w.pchniety > 0 && (w.x - x0) ** 2 + (w.z - z0) ** 2 > 1e-5) { w.pchniety = 0; zdarz(s, { typ: 'oMur', x: w.x, z: w.z }); zranWroga(s, w, KOPNIAK.oMur * g.mod.rany, w.kat + PI, 0, 1.2, false, 'mur'); }
  }
}
function idz(w, kat, v, dt) {
  w.x += sin(kat) * v * dt; w.z += cos(kat) * v * dt; w.predkosc = v;
}
function mysl(s, w, dt) {
  const g = s.gracz, o = odl(w, g), kat = katDo(w, g);
  w.odnowa -= dt;
  if (w.szarza > 0) {
    w.szarza -= dt;
    const c = w.boss ? SZARZA : SKOK;
    if (w.szarza > c.czas) { w.kat = kat; return; }
    idz(w, w.kat, c.predkosc, dt);
    if (o < w.r + g.r + 0.7 && !w.szarzaTrafila && g.y < 0.7 && !zaslona(w, g)) w.szarzaTrafila = zranGracza(s, w.rany * 1.2, w.kat, w, !w.boss);
    return;
  }
  // Ruch ma rozpęd: decyzja podaje prędkość docelową, ciało dochodzi do niej stopniowo.
  let cx = 0, cz = 0; const ruszaj = (k, v) => { cx += sin(k) * v * w.szyb; cz += cos(k) * v * w.szyb; };
  decyduj(s, w, dt, o, kat, ruszaj); if (wBagnie(w)) { cx *= PULAPKA.bagno; cz *= PULAPKA.bagno; }
  const a = min(1, dt * WALKA.rozped); w.bx += (cx - w.bx) * a; w.bz += (cz - w.bz) * a;
  if (w.szarza <= 0) { w.x += w.bx * dt; w.z += w.bz * dt; w.predkosc = sqrt(w.bx * w.bx + w.bz * w.bz); }
}
// Na ile metrów przed celem zaczyna się cios, skoro resztę drogi nadrobi doskok.
const doskok = (w) => w.zamach * (1 - WALKA.odKiedy) * w.szyb * WALKA.doskok * 0.8 * w.zryw;
function zacznijCios(s, w) {
  w.atak = w.zamach; w.nrCiosu++; w.seria = (w.ciosow ?? 1) + (!w.twardy && w.bron !== 'luk' && s.los() < WALKA.riposta ? 1 : 0);
  if (w.grozne && s.los() < w.grozne) { w.grozny = true; w.atak *= 1.35; zdarz(s, { typ: 'grozba', id: w.id }); }
}
function decyduj(s, w, dt, o, kat, ruszaj) {
  const g = s.gracz, reka = w.bron !== 'luk';
  // W końcówce zamachu wróg jest już rozpędzony i prawie nie skręca, więc można zejść mu z linii.
  w.kat += roznica(kat, w.kat) * min(1, dt * (w.atak > 0 ? (reka && w.atak < w.zamach * 0.3 ? 0.8 : 4) : 9));
  if (w.atak > 0) {
    if (reka && w.atak < w.zamach * (1 - WALKA.odKiedy) && o > w.r + g.r + 0.55) ruszaj(w.kat, WALKA.doskok);
    if ((w.atak -= dt) > 0) return;
    // Seria ciosów: kolejny pada szybciej niż pierwszy.
    const dalej = ++w.ciosNr < w.seria && !w.grozny;
    if (dalej) { w.atak = w.zamach * 0.75; w.nrCiosu++; }
    else { w.ciosNr = 0; w.odnowa = w.przerwa * (0.7 + s.los() * 0.7); w.zryw = s.los(); w.cofa = reka && s.los() < WALKA.krokWTyl ? WALKA.czasKroku : 0; if (s.los() < 0.5) w.strona *= -1; }
    zdarz(s, { typ: 'ciosWroga', id: w.id });
    if (w.bron === 'luk') wystrzel(s, { typ: 'strzala', sila: w.rany, moj: false }, { x: g.x + (s.los() - 0.5) * 0.8, y: 1.1, z: g.z + (s.los() - 0.5) * 0.8 }, 24, GRAWITACJA_STRZALY, w);
    else if (g.y < 0.7 && o < w.zasieg + g.r + 0.2 && abs(roznica(kat, w.kat)) < 1 && !zaslona(w, g)) zranGracza(s, w.rany * (w.grozny ? 1.4 : 1), kat, w, !w.grozny);
    w.grozny = false; return;
  }
  // Bez widoku na gracza nie ma co krążyć ani strzelać: trzeba obejść przeszkodę. Siłacze i berserkerzy nie patrzą pod nogi.
  const smialy = !!(w.twardy || w.skok), widzi = !zaslona(w, g), prosto = widzi && wolnaDroga(w, g, smialy), droga = prosto ? kat : kierunek(s, w, smialy);
  if (!widzi) { w.kat += roznica(droga, w.kat) * min(1, dt * 25); return ruszaj(droga, 1); }
  if (w.boss && (w.doSzarzy -= dt) <= 0 && o > 4 && prosto) { w.doSzarzy = SZARZA.co; w.szarza = SZARZA.zapowiedz + SZARZA.czas; w.szarzaTrafila = false; zdarz(s, { typ: 'szarza', id: w.id }); return; }
  if (w.skok && w.odnowa <= 0 && o > 3 && o < 6.5 && w.naciera && prosto) { w.odnowa = w.przerwa + 1.2; w.szarza = SKOK.zapowiedz + SKOK.czas; w.szarzaTrafila = false; return; }
  // Zwinniejsi widzą zamach gracza i czasem odskakują.
  const c = g.akcja;
  if (c?.rodzaj === 'cios' && !c.wykonana && c.nr !== w.widzial && o < 3.3) { w.widzial = c.nr; if (reka && !w.twardy && !w.tarcza && s.los() < WALKA.uskok) w.uskok = WALKA.czasUskoku; }
  if (w.uskok > 0) { w.uskok -= dt; return ruszaj(kat + PI + w.strona * 0.7, WALKA.predkoscUskoku); }
  if (w.cofa > 0) { w.cofa -= dt; return ruszaj(kat + PI - w.strona * 0.5, 0.75); }
  if ((w.zmiana -= dt) <= 0) { w.zmiana = 1 + s.los() * 2; if (s.los() < 0.4) w.strona *= -1; }
  const krazy = (odstep) => { ruszaj(kat, max(-0.6, min(0.8, (o - odstep) * 1.2))); ruszaj(kat + (PI / 2) * w.strona, WALKA.krazenie); };
  if (!reka) {
    if (o < 6) ruszaj(kat + PI, 1);
    else if (o > w.zasieg) ruszaj(droga, 1);
    else if (w.odnowa <= 0) zacznijCios(s, w);
    else ruszaj(kat + (PI / 2) * w.strona, 0.35);
  } else if (!w.naciera && o < 5.5) krazy(WALKA.czekaj);
  else if (w.odnowa > 0 && o < w.zasieg + WALKA.odstep + 1) krazy(w.zasieg + WALKA.odstep);
  else if (w.odnowa <= 0 && o < w.zasieg * 0.85 + doskok(w)) zacznijCios(s, w);
  else ruszaj(prosto ? kat + w.strona * 0.35 * min(1, max(0, o - 4) / 5) : droga, 1); // z daleka nadbiega łukiem, żeby zajść z boku
}

// ---------- pociski ----------
function krokPociskow(s, dt) {
  for (const p of s.pociski) for (let i = 0; i < 2 && !p.koniec; i++) {
    const h = dt / 2;
    p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.vy -= p.graw * h; p.t += h;
    const kat = atan2(p.vx, p.vz), bron = p.typ !== 'strzala', v = sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz), w1 = p.grot ? { x: p.x + (p.vx / v) * p.grot, y: p.y + (p.vy / v) * p.grot, z: p.z + (p.vz / v) * p.grot } : p; // w1: miejsce, w którym jest ostrze
    // Długa włócznia trafia grotem, ale z bliska nie może przeskoczyć wroga, stąd trzy punkty na drzewcu.
    const punkty = p.grot ? [p, { x: (p.x + w1.x) / 2, y: (p.y + w1.y) / 2, z: (p.z + w1.z) / 2 }, w1] : [p];
    if (p.moj) {
      s.gracz = s.gracze[p.kto] ?? s.gracze[0];
      const w = s.wrogowie.find((q) => q.hp > 0 && q.id !== p.przebity && punkty.some((c) => c.y > q.y && c.y < q.y + q.wys + 0.1 && odl(c, q) < q.r + (bron ? 0.3 : 0.12)));
      if (w) { const glowa = w1.y - w.y > w.wys * 0.8; zranWroga(s, w, p.sila * (glowa ? GLOWA : 1), kat, bron ? 6 : 3, bron ? 0.8 : 0.35, glowa, p.typ);
        if (p.grot && w.hp <= 0) { p.przebity = w.id; for (const k of ['vx', 'vy', 'vz']) p[k] *= OSZCZEP.przebija; p.sila *= 0.6; continue; } // przebija zabitego i leci dalej
        p.koniec = true; if (bron) poloz(s, p.typ, p.x, p.z, 1, 0, false, p.y); }
      const q = !p.koniec && s.beczki.find((b) => punkty.some((c) => c.y < 1.1 && odl(c, b) < b.r + 0.15)); if (q) { podpal(q); p.koniec = true; if (bron) poloz(s, p.typ, p.x, p.z); }
    } else { const g = zywi(s).find((q) => p.y > q.y && p.y < q.y + 1.8 && odl(p, q) < q.r && q.unik <= 0); if (g) { p.koniec = true; s.gracz = g; zranGracza(s, p.sila, kat); } }
    if (p.koniec) break;
    if (w1.y <= 0.05 || w1.x * w1.x + w1.z * w1.z > (ARENA - 0.2) ** 2 || przeszkodaW(w1.x, w1.y, w1.z)) {
      p.koniec = true;
      zdarz(s, { typ: 'uderzenie', x: w1.x, y: max(0.05, w1.y), z: w1.z, ...(!bron && { k: [p.vx / v, p.vy / v, p.vz / v] }) });
      if (p.grot) { poloz(s, p.typ, p.x, p.z, 1, 0, true); const l = s.lezace.at(-1); if (l) l.wbita = { x: p.x, y: p.y, z: p.z, dx: p.vx / v, dy: p.vy / v, dz: p.vz / v }; }
      else if (bron) poloz(s, p.typ, p.x, p.z, 1, 0, false, max(0.1, p.y)); else if (p.moj && s.los() < 0.6) poloz(s, 'strzaly', p.x, p.z, 1, 25);
    }
  }
  if (s.pociski.some((p) => p.koniec)) s.pociski = s.pociski.filter((p) => !p.koniec);
}
