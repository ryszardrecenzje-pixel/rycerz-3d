// Zasady gry bez grafiki. Kąt 0 patrzy w stronę +z, kierunek = (sin kąt, cos kąt).
import { ARENA, FILARY, BRAMY, RYCERZ, CEL_FALI, BRONIE, RZUT, GRAWITACJA_STRZALY, GLOWA, WROGOWIE, SZARZA, CIECIE, ASYSTA, FALA, LUPY, skladFali } from './dane.js';

const { sin, cos, atan2, min, max, sqrt, abs, PI } = Math;
const odl = (a, b) => sqrt((a.x - b.x) ** 2 + (a.z - b.z) ** 2);
const roznica = (a, b) => atan2(sin(a - b), cos(a - b));
const katDo = (a, b) => atan2(b.x - a.x, b.z - a.z);

export function nowySwiat(los = Math.random) {
  const s = {
    los, id: 1, czas: 0, fala: 0, stan: 'przerwa', licznik: 9, punkty: 0, pokonani: 0, kolejka: [], wejscie: 0,
    wrogowie: [], pociski: [], lezace: [], zdarzenia: [],
    gracz: { x: 0, z: 0, kat: 0, r: RYCERZ.r, hp: RYCERZ.hp, bronie: [], wybrana: 0, strzaly: RYCERZ.strzaly, akcja: null, naciag: 0, unik: 0, przerwaUniku: 0, katUniku: 0, predkosc: 0, bol: 0, seria: 0 },
  };
  for (const [typ, x, z] of [['miecz', 0, 4], ['maczuga', -3.5, 3], ['luk', 3.5, 3]]) poloz(s, typ, x, z);
  poloz(s, 'strzaly', 4.6, 4, 12);
  return s;
}
export const bronGracza = (g) => g.bronie[g.wybrana] ?? 'piesc';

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

// we: { dx, dz: kierunek w świecie, kat, cel: {x,y,z}, atak: trzymany, rzut, podnies, unik, miejsce }
export function krok(s, dt, we = {}) {
  s.zdarzenia = [];
  if (s.stan === 'koniec') return;
  s.czas += dt;
  krokGracza(s, dt, we);
  krokWrogow(s, dt);
  krokPociskow(s, dt);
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
    s.zdarzenia.push({ typ: 'fala', nr: s.fala, boss: s.fala % FALA.coBoss === 0 });
  } else {
    if (s.kolejka.length && s.wrogowie.length < FALA.naraz && (s.wejscie -= dt) <= 0) { s.wejscie = 0.8; dodajWroga(s, s.kolejka.shift()); }
    if (s.kolejka.length || s.wrogowie.length) return;
    s.stan = 'przerwa';
    s.licznik = FALA.przerwa;
    s.gracz.hp = min(RYCERZ.hp, s.gracz.hp + FALA.leczenie);
    const typy = ['miecz', 'maczuga', 'luk'], kat = s.los() * 2 * PI;
    poloz(s, typy[Math.floor(s.los() * 3)], sin(kat) * 5, cos(kat) * 5);
    poloz(s, 'strzaly', sin(kat + 1) * 5, cos(kat + 1) * 5, 8);
    poloz(s, 'mikstura', sin(kat + 2) * 5, cos(kat + 2) * 5);
    s.zdarzenia.push({ typ: 'poFali', nr: s.fala, korona: s.fala === CEL_FALI });
  }
}
export function dodajWroga(s, rodzaj, miejsce) {
  const w = WROGOWIE[rodzaj], b = miejsce ?? BRAMY[Math.floor(s.los() * BRAMY.length)], n = s.fala - 1;
  const o = { ...w, id: s.id++, rodzaj, x: b.x + s.los() * 0.5, z: b.z + s.los() * 0.5, kat: katDo(b, s.gracz), maxHp: w.hp * (1 + FALA.hp * max(0, n)), rany: w.rany * (1 + FALA.rany * max(0, n)), odnowa: 0.6 + s.los(), atak: 0, ogluszony: 0, vx: 0, vz: 0, predkosc: 0, strona: s.los() < 0.5 ? 1 : -1, szarza: 0, doSzarzy: SZARZA.co };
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
  const d = sqrt((we.dx || 0) ** 2 + (we.dz || 0) ** 2);
  if (we.unik && g.przerwaUniku <= 0 && g.unik <= 0) {
    g.unik = RYCERZ.unik.czas; g.przerwaUniku = RYCERZ.unik.przerwa; g.akcja = null; g.naciag = 0;
    g.katUniku = d ? atan2(we.dx, we.dz) : g.kat + PI;
    s.zdarzenia.push({ typ: 'unik' });
  }
  let vx = 0, vz = 0;
  if (g.unik > 0) { g.unik -= dt; vx = sin(g.katUniku) * RYCERZ.unik.predkosc; vz = cos(g.katUniku) * RYCERZ.unik.predkosc; }
  else if (d) { const v = RYCERZ.szybkosc * (g.naciag ? 0.45 : g.akcja ? 0.85 : 1) / d; vx = we.dx * v; vz = we.dz * v; }
  g.x += vx * dt; g.z += vz * dt;
  g.predkosc = sqrt(vx * vx + vz * vz);
  g.ruchKat = atan2(vx, vz);
  odepchnij(g);

  if (we.miejsce != null && we.miejsce < g.bronie.length && !g.akcja && we.miejsce !== g.wybrana) { g.wybrana = we.miejsce; g.naciag = 0; }
  zbieraj(s, we.podnies);

  const typ = bronGracza(g), b = BRONIE[typ];
  if (g.akcja) {
    const a = g.akcja; a.t += dt;
    if (!a.wykonana && a.t >= a.zamach) { a.wykonana = true; (a.rodzaj === 'rzut' ? rzuc : uderz)(s, we.cel); }
    if (a.t >= a.czas) g.akcja = null;
    return;
  }
  if (g.unik > 0) return;
  if (we.rzut && b.rzut) { g.naciag = 0; g.akcja = { rodzaj: 'rzut', t: 0, zamach: RZUT.zamach, czas: RZUT.czas }; return; }
  if (typ === 'luk') {
    if (we.atak && g.strzaly > 0) g.naciag = min(1, g.naciag + dt / b.naciag);
    else if (g.naciag > 0) {
      if (g.naciag > 0.2) { g.strzaly--; wystrzel(s, { typ: 'strzala', sila: b.rany * g.naciag, moj: true }, we.cel, b.predkosc * (0.45 + 0.55 * g.naciag), GRAWITACJA_STRZALY); s.zdarzenia.push({ typ: 'strzal' }); }
      g.naciag = 0;
    } else if (we.atak && !s.brakStrzal) s.zdarzenia.push({ typ: 'brakStrzal' });
    s.brakStrzal = we.atak && !g.strzaly;
  } else if (we.atak) { g.seria++; g.akcja = { rodzaj: 'cios', bron: typ, seria: g.seria, t: 0, zamach: b.zamach, czas: b.czas }; s.zdarzenia.push({ typ: 'zamach', bron: typ }); }
}
export function najblizszaBron(s) {
  let naj = null, o = 2;
  for (const l of s.lezace) if (BRONIE[l.typ] && odl(l, s.gracz) < o) { o = odl(l, s.gracz); naj = l; }
  return naj;
}
function zbieraj(s, podnies) {
  const g = s.gracz;
  for (const l of s.lezace) if (!BRONIE[l.typ] && !l.koniec && odl(l, g) < 1.1) {
    if (l.typ === 'mikstura') { if (g.hp >= RYCERZ.hp) continue; g.hp = min(RYCERZ.hp, g.hp + LUPY.leczy); } else g.strzaly += l.ile;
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
  const g = s.gracz, b = BRONIE[g.akcja.bron];
  for (const w of s.wrogowie) {
    const o = odl(w, g);
    if (o < b.zasieg + w.r && (o < w.r + 0.6 || abs(roznica(katDo(g, w), g.kat)) < b.luk)) zranWroga(s, w, b.rany * (0.9 + s.los() * 0.2), katDo(g, w), b.odrzut, b.ogluszenie, false, g.akcja.bron);
  }
}
function rzuc(s, cel) {
  const g = s.gracz, typ = bronGracza(g);
  g.bronie.splice(g.wybrana, 1);
  g.wybrana = max(0, min(g.wybrana, g.bronie.length - 1));
  wystrzel(s, { typ, sila: BRONIE[typ].rzut, moj: true }, cel, RZUT.predkosc, RZUT.grawitacja);
  s.zdarzenia.push({ typ: 'rzut' });
}
function wystrzel(s, p, cel, v, graw, skad = s.gracz) {
  const x = skad.x + sin(skad.kat) * 0.5, z = skad.z + cos(skad.kat) * 0.5, y = 1.45;
  cel ??= { x: skad.x + sin(skad.kat) * 20, y: 1.2, z: skad.z + cos(skad.kat) * 20 };
  const dx = cel.x - x, dy = cel.y - y, dz = cel.z - z, poz = sqrt(dx * dx + dz * dz) || 0.01, t = sqrt(poz * poz + dy * dy) / v;
  // Poprawka na opadanie, żeby pocisk trafiał tam, gdzie wskazuje celownik.
  s.pociski.push({ id: s.id++, ...p, x, y, z, vx: dx / t, vy: dy / t + (graw * t) / 2, vz: dz / t, graw, t: 0 });
}

function zranWroga(s, w, ile, kat, odrzut, ogluszenie, glowa, bron) {
  if (w.hp <= 0) return;
  w.hp -= ile;
  const m = w.boss ? 0.15 : w.twardy ? 0.5 : 1;
  w.vx += sin(kat) * odrzut * m; w.vz += cos(kat) * odrzut * m;
  // Twardym wrogom atak przerywa tylko mocne ogłuszenie, bossowi nic.
  if (!w.boss && (!w.twardy || ogluszenie >= 0.6)) { w.ogluszony = max(w.ogluszony, ogluszenie * m); w.atak = 0; }
  s.zdarzenia.push({ typ: 'trafienie', id: w.id, x: w.x, y: glowa ? w.wys * 0.9 : w.wys * 0.65, z: w.z, ile, glowa, kat, bron });
  if (w.hp > 0) { if (bron === 'miecz' && !w.boss && !w.brak && w.hp < w.maxHp * CIECIE.ponizej && s.los() < CIECIE.szansa) odetnijReke(s, w, kat); return; }
  if (bron === 'miecz') {
    const czesci = ['glowa', 'lokiecP', 'lokiecL', 'ramieP', 'ramieL', 'kolanoP', 'kolanoL'].filter((c) => !w.brak || !c.endsWith(w.brak) || c.startsWith('kolano'));
    s.zdarzenia.push({ typ: 'uciecie', id: w.id, czesc: glowa || w.boss ? 'glowa' : czesci[Math.floor(s.los() * czesci.length)], kat });
  }
  padl(s, w, kat, glowa);
}
function odetnijReke(s, w, kat) {
  w.brak = s.los() < 0.5 ? 'P' : 'L';
  s.zdarzenia.push({ typ: 'uciecie', id: w.id, czesc: 'lokiec' + w.brak, kat });
  // Bez prawej ręki nie ma czym walczyć, a z łuku nie strzeli się jedną.
  if (w.brak === 'P' || w.bron === 'luk') { poloz(s, w.bron, w.x, w.z); Object.assign(w, { bron: 'piesc', rany: w.rany * CIECIE.rany, zasieg: CIECIE.zasieg, zamach: 0.45, przerwa: 1, atak: 0 }); }
}
function padl(s, w, kat, glowa) {
  w.hp = 0;
  s.punkty += w.punkty * (glowa ? 1.5 : 1); s.pokonani++;
  s.zdarzenia.push({ typ: 'smierc', id: w.id, kat, boss: w.boss });
  if (BRONIE[w.bron].rzut && (w.boss || s.los() < LUPY.bron)) poloz(s, w.bron, w.x, w.z);
  if (w.bron === 'luk') poloz(s, 'strzaly', w.x + 0.6, w.z, LUPY.strzaly);
  if (w.boss || s.los() < LUPY.mikstura) poloz(s, 'mikstura', w.x - 0.6, w.z);
}
function zranGracza(s, ile, kat) {
  const g = s.gracz;
  if (g.unik > 0 || g.hp <= 0) return false;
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
  const ilu = 2 + Math.floor(s.fala / 4);
  wrecz.forEach((w, i) => { w.naciera = i < ilu; });
  for (const w of s.wrogowie) {
    w.x += w.vx * dt; w.z += w.vz * dt; w.vx *= 1 - 7 * dt; w.vz *= 1 - 7 * dt;
    w.predkosc = 0;
    if (w.brak && w.hp > 0 && (w.hp -= CIECIE.krwawienie * dt) <= 0) padl(s, w, w.kat + PI, false);
    if (w.hp <= 0) continue;
    if (w.ogluszony > 0) w.ogluszony -= dt; else mysl(s, w, dt);
    for (const q of s.wrogowie) if (q !== w) { const o = odl(w, q), m = w.r + q.r + 0.15; if (o < m && o > 0.001) { w.x += ((w.x - q.x) / o) * (m - o) * 0.4; w.z += ((w.z - q.z) / o) * (m - o) * 0.4; } }
    const o = odl(w, g), m = w.r + g.r; if (o < m && o > 0.001) { w.x += ((w.x - g.x) / o) * (m - o); w.z += ((w.z - g.z) / o) * (m - o); }
    odepchnij(w);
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
    if (w.szarza > SZARZA.czas) { w.kat = kat; return; }
    idz(w, w.kat, SZARZA.predkosc, dt);
    if (o < w.r + g.r + 0.7 && !w.szarzaTrafila) w.szarzaTrafila = zranGracza(s, w.rany * 1.2, w.kat);
    return;
  }
  w.kat += roznica(kat, w.kat) * min(1, dt * (w.atak > 0 ? 2.5 : 9));
  if (w.atak > 0) {
    if ((w.atak -= dt) > 0) return;
    w.odnowa = w.przerwa * (0.8 + s.los() * 0.5);
    s.zdarzenia.push({ typ: 'ciosWroga', id: w.id });
    if (w.bron === 'luk') wystrzel(s, { typ: 'strzala', sila: w.rany, moj: false }, { x: g.x + (s.los() - 0.5) * 0.8, y: 1.1, z: g.z + (s.los() - 0.5) * 0.8 }, 24, GRAWITACJA_STRZALY, w);
    else if (o < w.zasieg + g.r + 0.2 && abs(roznica(kat, w.kat)) < 1) zranGracza(s, w.rany, kat);
    return;
  }
  if (w.boss && (w.doSzarzy -= dt) <= 0 && o > 4) { w.doSzarzy = SZARZA.co; w.szarza = SZARZA.zapowiedz + SZARZA.czas; w.szarzaTrafila = false; s.zdarzenia.push({ typ: 'szarza', id: w.id }); return; }
  if (w.bron === 'luk') {
    if (o < 6) idz(w, kat + PI, w.szyb, dt);
    else if (o > w.zasieg) idz(w, kat, w.szyb, dt);
    else if (w.odnowa <= 0) w.atak = w.zamach;
    else idz(w, kat + (PI / 2) * w.strona, w.szyb * 0.35, dt);
  } else if (!w.naciera && o < 5.5) idz(w, kat + (o < 4 ? PI : (PI / 2) * w.strona), w.szyb * 0.5, dt);
  else if (o > w.zasieg * 0.85) idz(w, kat, w.szyb, dt);
  else if (w.odnowa <= 0) w.atak = w.zamach;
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
