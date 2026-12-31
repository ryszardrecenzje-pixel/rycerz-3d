// Zasady gry bez grafiki. Kąt 0 patrzy w stronę +z, kierunek = (sin kąt, cos kąt).
import { ARENA, FILARY, BRAMY, RYCERZ, CEL_FALI, BRONIE, RZUT, GRAWITACJA_STRZALY, GLOWA, WROGOWIE, SZARZA, SKOK, GARDA, CIECIE, ASYSTA, FALA, LUPY, BLOK, MOCNY, KOPNIAK, SZAL, SERIA, BECZKI, DARY, skladFali, bossFali } from './dane.js';

const { sin, cos, atan2, min, max, sqrt, abs, PI } = Math;
const odl = (a, b) => sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const roznica = (a, b) => atan2(sin(a - b), cos(a - b));
const katDo = (a, b) => atan2(b.x - a.x, b.z - a.z);

export function nowySwiat(los = Math.random) {
  const s = {
    los, id: 1, czas: 0, fala: 0, stan: 'przerwa', licznik: 9, punkty: 0, pokonani: 0, kolejka: [], wejscie: 0,
    wrogowie: [], pociski: [], lezace: [], beczki: [], zdarzenia: [], dary: null, seria: 0, seriaCzas: 0,
    gracz: { x: 0, z: 0, kat: 0, r: RYCERZ.r, hp: RYCERZ.hp, bronie: [], wybrana: 0, strzaly: RYCERZ.strzaly, akcja: null, naciag: 0, unik: 0, przerwaUniku: 0, katUniku: 0, predkosc: 0, bol: 0, seria: 0, hpMax: RYCERZ.hp, kondycja: RYCERZ.kondycja, kondMax: RYCERZ.kondycja, oddech: 0, blok: 0, ogluszony: 0, szal: 0, szalCzas: 0,
      mod: { rany: 1, oddech: 1, kradziez: 0, krytyk: 0, pancerz: 1, tempo: 1, parowanie: 0, blok: 1, pociski: 1, szal: 1 } },
  };
  for (const [typ, x, z] of [['miecz', 0, 4], ['maczuga', -3.5, 3], ['luk', 3.5, 3]]) poloz(s, typ, x, z);
  poloz(s, 'strzaly', 4.6, 4, 12);
  dostawBeczki(s);
  return s;
}
export const bronGracza = (g) => g.bronie[g.wybrana] ?? 'piesc';

function dostawBeczki(s) { // stoją między filarami, brakujące wracają co falę
  for (let i = 0; i < BECZKI.ile; i++) if (!s.beczki.some((b) => b.nr === i)) { const k = (i * PI) / 2 + 0.75, r = 14.5; s.beczki.push({ id: s.id++, nr: i, x: sin(k) * r, z: cos(k) * r, r: BECZKI.r, lont: -1 }); }
}
const odBeczek = (s, o) => { for (const b of s.beczki) { const d = odl(o, b), m = b.r + o.r; if (d < m && d > 0.001) { o.x = b.x + ((o.x - b.x) / d) * m; o.z = b.z + ((o.z - b.z) / d) * m; } } };
const podpal = (b) => { if (b.lont < 0) b.lont = BECZKI.lont; };
function krokBeczek(s, dt) {
  for (const b of s.beczki) {
    if (b.lont < 0 || (b.lont -= dt) > 0) continue;
    b.koniec = true; s.zdarzenia.push({ typ: 'wybuch', x: b.x, z: b.z });
    for (const w of s.wrogowie) if (odl(w, b) < BECZKI.zasieg + w.r) zranWroga(s, w, BECZKI.rany * (w.boss ? 0.8 : 1), katDo(b, w), 14, 1, false, 'wybuch');
    if (odl(s.gracz, b) < BECZKI.zasieg) zranGracza(s, BECZKI.graczowi, katDo(b, s.gracz), null, false);
    for (const q of s.beczki) if (q !== b && odl(q, b) < BECZKI.zasieg + 1) podpal(q);
  }
  if (s.beczki.some((b) => b.koniec)) s.beczki = s.beczki.filter((b) => !b.koniec);
}
export function wybierzDar(s, i) {
  const id = s.dary?.[i]; if (!id) return;
  DARY[id].daj(s.gracz); s.dary = null; s.zdarzenia.push({ typ: 'dar', id });
}

function poloz(s, typ, x, z, ile = 1, znika = 0) {
  const d = sqrt(x * x + z * z), m = d > ARENA - 1.5 ? (ARENA - 1.5) / d : 1;
  const p = { id: s.id++, typ, x: x * m, z: z * m, r: 0.3, ile, znika };
  odepchnij(p);
  s.lezace.push(p);
  const bronie = s.lezace.filter((l) => BRONIE[l.typ]);
  if (bronie.length > LUPY.limitBroni) s.lezace.splice(s.lezace.indexOf(bronie[0]), 1);
}
function odepchnij(o) { // ściana areny i filary
  for (const f of FILARY) { const d = odl(o, f), m = f.r + o.r; if (d < m) { const k = d > 0.001 ? 1 / d : 0; o.x = f.x + (k ? (o.x - f.x) * k : 1) * m; o.z = f.z + (o.z - f.z) * k * m; } }
  const d = sqrt(o.x * o.x + o.z * o.z), m = ARENA - o.r;
  if (d > m) { o.x *= m / d; o.z *= m / d; }
}

// Punkt, w który patrzy celownik: pierwszy wróg, filar, ziemia albo ściana na drodze promienia.
export function punktCelu(s, o, k, zasieg = 50) {
  for (let t = 1; t < zasieg; t += 0.2) {
    const p = { x: o.x + k.x * t, y: o.y + k.y * t, z: o.z + k.z * t };
    // Pomijamy to, co jest między kamerą a plecami rycerza.
    const przed = (p.x - s.gracz.x) * k.x + (p.z - s.gracz.z) * k.z > 0.8;
    if (p.y <= 0.02 || (przed && (p.x * p.x + p.z * p.z > ARENA * ARENA || FILARY.some((f) => p.y < 5 && odl(p, f) < f.r) || s.wrogowie.some((w) => w.hp > 0 && p.y < w.wys && odl(p, w) < w.r + 0.1)))) return p;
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
  for (const w of s.wrogowie) { const d = odl(w, s.gracz) - (w.id === poprzedni?.id ? 1.2 : 0); if (d < o) { o = d; naj = w; } }
  return naj;
}

// we: { dx, dz: kierunek w świecie, kat, cel: {x,y,z}, atak i blok: trzymane, mocny, kop, szal, rzut, podnies, unik, miejsce }
export function krok(s, dt, we = {}) {
  s.zdarzenia = [];
  if (s.stan === 'koniec') return;
  s.czas += dt;
  krokGracza(s, dt, we);
  krokWrogow(s, dt);
  krokPociskow(s, dt);
  krokBeczek(s, dt);
  if ((s.seriaCzas -= dt) <= 0) s.seria = 0;
  if (s.zdarzenia.some((e) => e.typ === 'smierc')) s.wrogowie = s.wrogowie.filter((w) => w.hp > 0);
  for (const l of s.lezace) if (l.znika > 0 && (l.znika -= dt) <= 0) l.koniec = true;
  if (s.lezace.some((l) => l.koniec)) s.lezace = s.lezace.filter((l) => !l.koniec);
  krokFali(s, dt);
}

function krokFali(s, dt) {
  if (s.stan === 'przerwa') {
    if ((s.licznik -= dt) > 0) return;
    s.fala++;
    s.stan = 'walka';
    s.kolejka = skladFali(s.fala);
    s.wejscie = 0;
    s.zdarzenia.push({ typ: 'fala', nr: s.fala, boss: bossFali(s.fala) });
  } else {
    if (s.kolejka.length && s.wrogowie.length < FALA.naraz && (s.wejscie -= dt) <= 0) { s.wejscie = 0.8; dodajWroga(s, s.kolejka.shift()); }
    if (s.kolejka.length || s.wrogowie.length) return;
    s.stan = 'przerwa';
    s.licznik = FALA.przerwa;
    s.gracz.hp = min(s.gracz.hpMax, s.gracz.hp + FALA.leczenie);
    const pula = Object.keys(DARY); s.dary = Array.from({ length: 3 }, () => pula.splice(Math.floor(s.los() * pula.length), 1)[0]);
    dostawBeczki(s);
    const typy = ['miecz', 'maczuga', 'luk', 'wlocznia', 'topor'], kat = s.los() * 2 * PI;
    poloz(s, typy[Math.floor(s.los() * typy.length)], sin(kat) * 5, cos(kat) * 5);
    poloz(s, 'strzaly', sin(kat + 1) * 5, cos(kat + 1) * 5, 8);
    poloz(s, 'mikstura', sin(kat + 2) * 5, cos(kat + 2) * 5);
    s.zdarzenia.push({ typ: 'poFali', nr: s.fala, korona: s.fala === CEL_FALI });
  }
}
export function dodajWroga(s, rodzaj, miejsce) {
  const w = WROGOWIE[rodzaj], b = miejsce ?? BRAMY[Math.floor(s.los() * BRAMY.length)], n = s.fala - 1;
  const o = { ...w, id: s.id++, rodzaj, x: b.x + s.los() * 0.5, z: b.z + s.los() * 0.5, kat: katDo(b, s.gracz), maxHp: w.hp * (1 + FALA.hp * max(0, n)), rany: w.rany * (1 + FALA.rany * max(0, n)), odnowa: 0.6 + s.los(), atak: 0, ogluszony: 0, vx: 0, vz: 0, predkosc: 0, strona: s.los() < 0.5 ? 1 : -1, szarza: 0, doSzarzy: SZARZA.co, garda: GARDA, odslona: 0, ciosNr: 0, grozny: false };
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
  if (we.szal && g.szal >= 100) { g.szal = 0; g.szalCzas = SZAL.czas; g.kondycja = g.kondMax; s.zdarzenia.push({ typ: 'szal' }); }
  if ((g.oddech -= dt) <= 0) g.kondycja = min(g.kondMax, g.kondycja + RYCERZ.regeneracja * g.mod.oddech * (g.blok > 0 ? 0.35 : 1) * dt);
  if (g.ogluszony > 0) { g.ogluszony -= dt; g.akcja = null; g.blok = g.naciag = g.predkosc = 0; return; }
  const d = sqrt((we.dx || 0) ** 2 + (we.dz || 0) ** 2);
  if (we.unik && g.przerwaUniku <= 0 && g.unik <= 0 && g.kondycja > 5) {
    zmecz(g, RYCERZ.unik.koszt); g.blok = 0;
    g.unik = RYCERZ.unik.czas; g.przerwaUniku = RYCERZ.unik.przerwa; g.akcja = null; g.naciag = 0;
    g.katUniku = d ? atan2(we.dx, we.dz) : g.kat + PI;
    s.zdarzenia.push({ typ: 'unik' });
  }
  let vx = 0, vz = 0;
  if (g.unik > 0) { g.unik -= dt; vx = sin(g.katUniku) * RYCERZ.unik.predkosc; vz = cos(g.katUniku) * RYCERZ.unik.predkosc; }
  else if (d) { const v = RYCERZ.szybkosc * (g.naciag ? 0.45 : g.blok > 0 ? 0.5 : g.akcja ? (g.akcja.mocny ? 0.55 : 0.85) : 1) * (g.szalCzas > 0 ? 1.15 : 1) / d; vx = we.dx * v; vz = we.dz * v; }
  g.x += vx * dt; g.z += vz * dt;
  g.predkosc = sqrt(vx * vx + vz * vz);
  g.ruchKat = atan2(vx, vz);
  odBeczek(s, g); odepchnij(g);

  if (we.miejsce != null && we.miejsce < g.bronie.length && !g.akcja && we.miejsce !== g.wybrana) { g.wybrana = we.miejsce; g.naciag = 0; }
  zbieraj(s, we.podnies);

  const typ = bronGracza(g), b = BRONIE[typ];
  if (we.blok && g.akcja?.wykonana) g.akcja = null; // tarczę można podnieść zaraz po trafieniu
  if (g.akcja) {
    const a = g.akcja; a.t += dt;
    if (!a.wykonana && a.t >= a.zamach) { a.wykonana = true; (a.rodzaj === 'rzut' ? rzuc : a.rodzaj === 'kop' ? kopnij : uderz)(s, we.cel); }
    if (a.t >= a.czas) g.akcja = null;
    return;
  }
  if (g.unik > 0) return;
  if (we.blok && typ !== 'luk' && g.kondycja > 0) { g.blok += dt; g.naciag = 0; return; }
  g.blok = 0;
  const tempo = g.mod.tempo * (g.szalCzas > 0 ? SZAL.tempo : 1);
  if (we.kop && g.kondycja > 0) { zmecz(g, KOPNIAK.koszt); g.naciag = 0; g.akcja = { rodzaj: 'kop', t: 0, zamach: KOPNIAK.zamach, czas: KOPNIAK.czas }; s.zdarzenia.push({ typ: 'zamach', bron: 'kop' }); return; }
  if (we.rzut && b.rzut) { g.naciag = 0; g.akcja = { rodzaj: 'rzut', t: 0, zamach: RZUT.zamach, czas: RZUT.czas }; return; }
  if (typ === 'luk') {
    if (we.atak && g.strzaly > 0) g.naciag = min(1, g.naciag + dt / b.naciag);
    else if (g.naciag > 0) {
      if (g.naciag > 0.2) { g.strzaly--; wystrzel(s, { typ: 'strzala', sila: b.rany * g.naciag * g.mod.pociski * mnoznik(s), moj: true }, we.cel, b.predkosc * (0.45 + 0.55 * g.naciag), GRAWITACJA_STRZALY); s.zdarzenia.push({ typ: 'strzal' }); }
      g.naciag = 0;
    } else if (we.atak && !s.brakStrzal) s.zdarzenia.push({ typ: 'brakStrzal' });
    s.brakStrzal = we.atak && !g.strzaly;
  } else if ((we.atak || we.mocny) && g.kondycja > 0) {
    const m = !!we.mocny; g.seria++; zmecz(g, b.koszt * (m ? MOCNY.koszt : 1));
    g.akcja = { rodzaj: 'cios', bron: typ, mocny: m, seria: g.seria, t: 0, zamach: (b.zamach * (m ? MOCNY.zamach : 1)) / tempo, czas: (b.czas * (m ? MOCNY.czas : 1)) / tempo }; s.zdarzenia.push({ typ: 'zamach', bron: typ, mocny: m });
  }
}
function zmecz(g, ile) { if (g.szalCzas > 0) return; g.kondycja = max(0, g.kondycja - ile); g.oddech = RYCERZ.oddech * (g.kondycja <= 0 ? 2 : 1); }
export function najblizszaBron(s) {
  let naj = null, o = 2;
  for (const l of s.lezace) if (BRONIE[l.typ] && odl(l, s.gracz) < o) { o = odl(l, s.gracz); naj = l; }
  return naj;
}
function zbieraj(s, podnies) {
  const g = s.gracz;
  for (const l of s.lezace) if (!BRONIE[l.typ] && !l.koniec && odl(l, g) < 1.1) {
    if (l.typ === 'mikstura') { if (g.hp >= g.hpMax) continue; g.hp = min(g.hpMax, g.hp + LUPY.leczy); } else g.strzaly += l.ile;
    l.koniec = true; s.zdarzenia.push({ typ: 'zebrano', co: l.typ, ile: l.ile });
  }
  // Do wolnego miejsca broń wpada sama, E służy do zamiany i do sięgania dalej.
  const l = !g.akcja && najblizszaBron(s), b = l && (podnies || (g.bronie.length < RYCERZ.miejsca && odl(l, g) < 1.1)) ? l : null;
  if (!b) return;
  b.koniec = true;
  g.naciag = 0;
  if (g.bronie.length < RYCERZ.miejsca) { g.bronie.push(b.typ); if (podnies || g.bronie.length === 1) g.wybrana = g.bronie.length - 1; }
  else { const stara = g.bronie[g.wybrana]; g.bronie[g.wybrana] = b.typ; poloz(s, stara, g.x, g.z); }
  s.zdarzenia.push({ typ: 'zebrano', co: b.typ, ile: 1 });
}
function uderz(s) {
  const g = s.gracz, b = BRONIE[g.akcja.bron], m = g.akcja.mocny;
  for (const q of s.beczki) if (odl(q, g) < b.zasieg + q.r && abs(roznica(katDo(g, q), g.kat)) < b.luk) podpal(q);
  for (const w of s.wrogowie) {
    const o = odl(w, g);
    if (o < b.zasieg + w.r && (o < w.r + 0.6 || abs(roznica(katDo(g, w), g.kat)) < b.luk)) zranWroga(s, w, b.rany * (m ? MOCNY.rany : 1) * mnoznik(s) * (0.9 + s.los() * 0.2), katDo(g, w), b.odrzut * (m ? MOCNY.odrzut : 1), m ? max(0.7, b.ogluszenie) : b.ogluszenie, false, g.akcja.bron, m);
  }
}
const mnoznik = (s) => s.gracz.mod.rany * (s.gracz.szalCzas > 0 ? SZAL.rany : 1) * (s.gracz.mod.krytyk && s.los() < s.gracz.mod.krytyk ? 2 : 1);
function kopnij(s) {
  const g = s.gracz;
  for (const w of s.wrogowie) if (odl(w, g) < KOPNIAK.zasieg + w.r && abs(roznica(katDo(g, w), g.kat)) < KOPNIAK.luk) { w.pchniety = 0.5; zranWroga(s, w, KOPNIAK.rany * g.mod.rany, katDo(g, w), KOPNIAK.odrzut, KOPNIAK.ogluszenie, false, 'kop', true); }
  for (const q of s.beczki) if (odl(q, g) < KOPNIAK.zasieg + q.r && abs(roznica(katDo(g, q), g.kat)) < KOPNIAK.luk) podpal(q);
}
function rzuc(s, cel) {
  const g = s.gracz, typ = bronGracza(g);
  g.bronie.splice(g.wybrana, 1);
  g.wybrana = max(0, min(g.wybrana, g.bronie.length - 1));
  wystrzel(s, { typ, sila: BRONIE[typ].rzut * g.mod.pociski * mnoznik(s), moj: true }, cel, RZUT.predkosc, RZUT.grawitacja);
  s.zdarzenia.push({ typ: 'rzut' });
}
function wystrzel(s, p, cel, v, graw, skad = s.gracz) {
  const x = skad.x + sin(skad.kat) * 0.5, z = skad.z + cos(skad.kat) * 0.5, y = 1.45;
  cel ??= { x: skad.x + sin(skad.kat) * 20, y: 1.2, z: skad.z + cos(skad.kat) * 20 };
  const dx = cel.x - x, dy = cel.y - y, dz = cel.z - z, poz = sqrt(dx * dx + dz * dz) || 0.01, t = sqrt(poz * poz + dy * dy) / v;
  // Poprawka na opadanie, żeby pocisk trafiał tam, gdzie wskazuje celownik.
  s.pociski.push({ id: s.id++, ...p, x, y, z, vx: dx / t, vy: dy / t + (graw * t) / 2, vz: dz / t, graw, t: 0 });
}

function zranWroga(s, w, ile, kat, odrzut, ogluszenie, glowa, bron, lamie) {
  if (w.hp <= 0) return;
  const m = w.boss ? 0.15 : w.twardy ? 0.5 : 1, g = s.gracz;
  // Tarcza zatrzymuje ciosy i pociski z przodu, dopóki wróg nie atakuje i nie jest ogłuszony.
  if (w.tarcza && w.ogluszony <= 0 && w.atak <= 0 && bron !== 'wybuch' && abs(roznica(kat + PI, w.kat)) < 1.1) {
    w.garda -= lamie ? GARDA : ile > 45 ? 2 : 1;
    if (w.garda > 0) { w.vx += sin(kat) * odrzut * 0.5; w.vz += cos(kat) * odrzut * 0.5; s.zdarzenia.push({ typ: 'zablokowane', x: w.x, y: 1.2, z: w.z, id: w.id }); return; }
    w.garda = GARDA; w.ogluszony = w.odslona = 1.5; ile *= 0.5; s.zdarzenia.push({ typ: 'przelamanie', id: w.id, x: w.x, y: 1.2, z: w.z });
  }
  if (w.odslona > 0) ile *= BLOK.premia;
  w.hp -= ile;
  s.seria = min(SERIA.max, s.seria + 1); s.seriaCzas = SERIA.czas;
  if (g.szalCzas > 0) g.hp = min(g.hpMax, g.hp + SZAL.leczy); else g.szal = min(100, g.szal + ile * SZAL.zaRany * g.mod.szal);
  w.vx += sin(kat) * odrzut * m; w.vz += cos(kat) * odrzut * m;
  // Twardym wrogom atak przerywa tylko mocne ogłuszenie, bossowi nic.
  if (!w.boss && (!w.twardy || ogluszenie >= 0.6)) { w.ogluszony = max(w.ogluszony, ogluszenie * m); w.atak = 0; }
  s.zdarzenia.push({ typ: 'trafienie', id: w.id, x: w.x, y: glowa ? w.wys * 0.9 : w.wys * 0.65, z: w.z, ile, glowa, kat, bron, mocny: lamie });
  const tnie = BRONIE[bron]?.tnie;
  if (w.hp > 0) { if (tnie && !w.boss && !w.brak && w.hp < w.maxHp * CIECIE.ponizej && s.los() < CIECIE.szansa) odetnijReke(s, w, kat); return; }
  if (tnie) {
    const czesci = ['glowa', 'lokiecP', 'lokiecL', 'ramieP', 'ramieL', 'kolanoP', 'kolanoL'].filter((c) => !w.brak || !c.endsWith(w.brak) || c.startsWith('kolano'));
    s.zdarzenia.push({ typ: 'uciecie', id: w.id, czesc: glowa || w.boss ? 'glowa' : czesci[Math.floor(s.los() * czesci.length)], kat });
  }
  padl(s, w, kat, glowa);
}
function odetnijReke(s, w, kat) {
  w.brak = s.los() < 0.5 ? 'P' : 'L';
  if (w.brak === 'L') w.tarcza = false;
  s.zdarzenia.push({ typ: 'uciecie', id: w.id, czesc: 'lokiec' + w.brak, kat });
  // Bez prawej ręki nie ma czym walczyć, a z łuku nie strzeli się jedną.
  if (w.brak === 'P' || w.bron === 'luk') { poloz(s, w.bron, w.x, w.z); Object.assign(w, { bron: 'piesc', rany: w.rany * CIECIE.rany, zasieg: CIECIE.zasieg, zamach: 0.45, przerwa: 1, atak: 0, skok: false }); }
}
function padl(s, w, kat, glowa) {
  w.hp = 0;
  const g = s.gracz;
  s.punkty += w.punkty * (glowa ? 1.5 : 1) * (1 + s.seria * SERIA.premia); s.pokonani++;
  if (g.hp > 0) g.hp = min(g.hpMax, g.hp + g.mod.kradziez);
  if (g.szalCzas <= 0) g.szal = min(100, g.szal + SZAL.zaZabicie * g.mod.szal);
  s.zdarzenia.push({ typ: 'smierc', id: w.id, kat, boss: w.boss });
  if (BRONIE[w.bron].rzut && (w.boss || s.los() < LUPY.bron)) poloz(s, w.bron, w.x, w.z);
  if (w.bron === 'luk') poloz(s, 'strzaly', w.x + 0.6, w.z, LUPY.strzaly);
  if (w.boss || s.los() < LUPY.mikstura) poloz(s, 'mikstura', w.x - 0.6, w.z);
}
// kto: wróg zadający cios (null dla pocisku lub wybuchu); mozna: czy tarcza to zatrzyma
function zranGracza(s, ile, kat, kto = null, mozna = true) {
  const g = s.gracz;
  if (g.unik > 0 || g.hp <= 0) return false;
  ile *= g.mod.pancerz;
  if (g.blok > 0 && mozna && abs(roznica(kat + PI, g.kat)) < BLOK.kat) {
    if (g.blok < BLOK.parowanie + g.mod.parowanie) {
      g.kondycja = min(g.kondMax, g.kondycja + 18); g.szal = min(100, g.szal + 9 * g.mod.szal);
      if (kto) { kto.ogluszony = BLOK.odslona * (kto.boss ? 0.6 : 1); kto.odslona = kto.ogluszony; kto.atak = 0; kto.ciosNr = 0; }
      s.zdarzenia.push({ typ: 'parowanie', id: kto?.id, kat }); return true;
    }
    zmecz(g, ile * BLOK.koszt * g.mod.blok); g.oddech = RYCERZ.oddech;
    if (g.kondycja > 0 || g.szalCzas > 0) { s.zdarzenia.push({ typ: 'blok', kat }); return true; }
    g.ogluszony = BLOK.przelamanie; g.blok = 0; ile *= 0.5; s.zdarzenia.push({ typ: 'gardaGracza' });
  }
  s.seria = 0;
  g.hp -= ile; g.bol = 0.35;
  s.zdarzenia.push({ typ: 'bol', ile, kat });
  if (g.hp <= 0) { g.hp = 0; s.stan = 'koniec'; s.zdarzenia.push({ typ: 'koniec' }); }
  return true;
}

// ---------- wrogowie ----------
function krokWrogow(s, dt) {
  const g = s.gracz;
  // Naraz naciera tylko kilku, reszta krąży i czeka na swoją kolej.
  const wrecz = s.wrogowie.filter((w) => w.bron !== 'luk').sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || odl(a, g) - odl(b, g));
  const ilu = 2 + Math.floor(s.fala / 3);
  wrecz.forEach((w, i) => { w.naciera = i < ilu; });
  for (const w of s.wrogowie) { w.odslona = max(0, w.odslona - dt); w.pchniety = max(0, (w.pchniety ?? 0) - dt); }
  for (const w of s.wrogowie) {
    w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - 7 * dt; w.vz *= 1 - 7 * dt;
    w.predkosc = 0;
    if (w.brak && w.hp > 0 && (w.hp -= CIECIE.krwawienie * dt) <= 0) padl(s, w, w.kat + PI, false);
    if (w.hp <= 0) continue;
    if (w.ogluszony > 0) w.ogluszony -= dt; else mysl(s, w, dt);
    for (const q of s.wrogowie) if (q !== w) { const o = odl(w, q), m = w.r + q.r + 0.15; if (o < m && o > 0.001) { w.x += ((w.x - q.x) / o) * (m - o) * 0.4; w.z += ((w.z - q.z) / o) * (m - o) * 0.4; } }
    const o = odl(w, g), m = w.r + g.r; if (o < m && o > 0.001) { w.x += ((w.x - g.x) / o) * (m - o); w.z += ((w.z - g.z) / o) * (m - o); }
    const x0 = w.x, z0 = w.z; odBeczek(s, w); odepchnij(w);
    // Kopnięty w mur albo filar dostaje dodatkowo.
    if (w.pchniety > 0 && (w.x - x0) ** 2 + (w.z - z0) ** 2 > 1e-5) { w.pchniety = 0; s.zdarzenia.push({ typ: 'oMur', x: w.x, z: w.z }); zranWroga(s, w, KOPNIAK.oMur * g.mod.rany, w.kat + PI, 0, 1.2, false, 'mur'); }
  }
}
function idz(w, kat, v, dt) {
  // Omijanie filarów: skręt w bok, gdy filar jest tuż na drodze.
  for (const f of FILARY) { const o = odl(w, f), r = roznica(katDo(w, f), kat); if (o < f.r + w.r + 1.2 && abs(r) < 1) kat += r > 0 ? r - 1.4 : r + 1.4; }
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
    if (o < w.r + g.r + 0.7 && !w.szarzaTrafila) w.szarzaTrafila = zranGracza(s, w.rany * 1.2, w.kat, w, !w.boss);
    return;
  }
  w.kat += roznica(kat, w.kat) * min(1, dt * (w.atak > 0 ? 2.5 : 9));
  if (w.atak > 0) {
    if ((w.atak -= dt) > 0) return;
    // Seria ciosów: kolejny pada szybciej niż pierwszy.
    const dalej = w.ciosow > 1 && ++w.ciosNr < w.ciosow && !w.grozny; if (dalej) w.atak = w.zamach * 0.75; else { w.ciosNr = 0; w.odnowa = w.przerwa * (0.8 + s.los() * 0.5); }
    s.zdarzenia.push({ typ: 'ciosWroga', id: w.id });
    if (w.bron === 'luk') wystrzel(s, { typ: 'strzala', sila: w.rany, moj: false }, { x: g.x + (s.los() - 0.5) * 0.8, y: 1.1, z: g.z + (s.los() - 0.5) * 0.8 }, 24, GRAWITACJA_STRZALY, w);
    else if (o < w.zasieg + g.r + 0.2 && abs(roznica(kat, w.kat)) < 1) zranGracza(s, w.rany * (w.grozny ? 1.4 : 1), kat, w, !w.grozny);
    w.grozny = false; return;
  }
  if (w.boss && (w.doSzarzy -= dt) <= 0 && o > 4) { w.doSzarzy = SZARZA.co; w.szarza = SZARZA.zapowiedz + SZARZA.czas; w.szarzaTrafila = false; s.zdarzenia.push({ typ: 'szarza', id: w.id }); return; }
  if (w.skok && w.odnowa <= 0 && o > 3 && o < 6.5 && w.naciera) { w.odnowa = w.przerwa + 1.2; w.szarza = SKOK.zapowiedz + SKOK.czas; w.szarzaTrafila = false; return; }
  if (w.bron === 'luk') {
    if (o < 6) idz(w, kat + PI, w.szyb, dt);
    else if (o > w.zasieg) idz(w, kat, w.szyb, dt);
    else if (w.odnowa <= 0) w.atak = w.zamach;
    else idz(w, kat + (PI / 2) * w.strona, w.szyb * 0.35, dt);
  } else if (!w.naciera && o < 5.5) idz(w, kat + (o < 4 ? PI : (PI / 2) * w.strona), w.szyb * 0.5, dt);
  else if (o > w.zasieg * 0.85) idz(w, kat, w.szyb, dt);
  else if (w.odnowa <= 0) { w.atak = w.zamach; if (w.grozne && s.los() < w.grozne) { w.grozny = true; w.atak *= 1.35; s.zdarzenia.push({ typ: 'grozba', id: w.id }); } }
}

// ---------- pociski ----------
function krokPociskow(s, dt) {
  for (const p of s.pociski) for (let i = 0; i < 2 && !p.koniec; i++) {
    const h = dt / 2;
    p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.vy -= p.graw * h; p.t += h;
    const kat = atan2(p.vx, p.vz), bron = p.typ !== 'strzala';
    if (p.moj) {
      const w = s.wrogowie.find((q) => q.hp > 0 && p.y > 0 && p.y < q.wys + 0.1 && odl(p, q) < q.r + (bron ? 0.3 : 0.12));
      if (w) { const glowa = p.y > w.wys * 0.8; zranWroga(s, w, p.sila * (glowa ? GLOWA : 1), kat, bron ? 6 : 3, bron ? 0.8 : 0.35, glowa, p.typ); p.koniec = true; if (bron) poloz(s, p.typ, p.x, p.z); }
      const q = !p.koniec && p.y < 1.1 && s.beczki.find((b) => odl(p, b) < b.r + 0.15); if (q) { podpal(q); p.koniec = true; if (bron) poloz(s, p.typ, p.x, p.z); }
    } else if (p.y > 0 && p.y < 1.8 && odl(p, s.gracz) < s.gracz.r && s.gracz.unik <= 0) { p.koniec = true; zranGracza(s, p.sila, kat); }
    if (p.koniec) break;
    if (p.y <= 0.05 || p.x * p.x + p.z * p.z > (ARENA - 0.2) ** 2 || FILARY.some((f) => p.y < 5 && odl(p, f) < f.r)) {
      p.koniec = true;
      s.zdarzenia.push({ typ: 'uderzenie', x: p.x, y: max(0.05, p.y), z: p.z });
      if (bron) poloz(s, p.typ, p.x, p.z); else if (p.moj && s.los() < 0.6) poloz(s, 'strzaly', p.x, p.z, 1, 25);
    }
  }
  if (s.pociski.some((p) => p.koniec)) s.pociski = s.pociski.filter((p) => !p.koniec);
}
