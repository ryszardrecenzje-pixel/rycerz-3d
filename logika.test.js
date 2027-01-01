import test from 'node:test';
import assert from 'node:assert/strict';
import { nowySwiat, krok, dodajWroga, bronGracza, punktCelu, celZPomoca, namierz, wybierzDar, dodajGracza, przewiduj } from './logika.js';
import { pakujWe, czytajWe, wezWejscia, dodajWejscia, pakujStan, zmiesc, czytajStan, wpiszStan, plyn } from './pakiet.js';
import { domyslne, przypisz, odczytaj, akcjaKodu, zajety } from './klawisze.js';
import { PRZESZKODY, PULAPKI, DZIELNICE, przeszkodaW, zaslona, wPulapce, odsun } from './swiat.js';
import { BECZKI, BRAMY, PULAPKA, ARENA, FILARY, BRONIE, DARY, skladFali } from './dane.js';

const DT = 1 / 60, ziarno = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function pojedynek(bronie, rodzaj = 'osilek', z = 2) {
  const s = nowySwiat(ziarno(5));
  Object.assign(s, { stan: 'walka', fala: 1, kolejka: [], lezace: [], beczki: [] });
  s.gracz.bronie = [...bronie]; s.gracz.strzaly = 5;
  const w = dodajWroga(s, rodzaj, { x: 0, z }); Object.assign(w, { x: 0, z, szyb: 0, odnowa: 1e9, hp: 1e4 });
  return { s, w, g: s.gracz, cel: { x: 0, y: 1.2, z } };
}
const biegnij = (s, n, we = {}) => { for (let i = 0; i < n; i++) krok(s, DT, we); };

test('podnoszenie: trzy miejsca, czwarta broń zamienia trzymaną', () => {
  const s = nowySwiat(ziarno(1)), g = s.gracz;
  s.lezace = ['miecz', 'maczuga', 'luk', 'miecz'].map((typ, i) => ({ id: 90 + i, typ, x: 0, z: 0.1 * (i + 1), r: 0.3 }));
  for (let i = 0; i < 4; i++) krok(s, DT, { podnies: true });
  assert.deepEqual(g.bronie, ['miecz', 'maczuga', 'miecz']);
  assert.deepEqual(s.lezace.map((l) => l.typ), ['luk']);
});

test('miecz, maczuga i pięści ranią, maczuga najmocniej', () => {
  const rany = (b) => { const { s, w } = pojedynek(b); krok(s, DT, { atak: true, kat: 0 }); biegnij(s, 30, { kat: 0 }); return 1e4 - w.hp; };
  const [p, m, k] = [rany([]), rany(['miecz']), rany(['maczuga'])];
  assert.ok(p > 0 && m > p && k > m, `${p} ${m} ${k}`);
});

test('cios nie sięga wroga za plecami', () => {
  const { s, w } = pojedynek(['miecz']); krok(s, DT, { atak: true, kat: Math.PI }); biegnij(s, 30, { kat: Math.PI });
  assert.equal(w.hp, 1e4);
});

test('łuk: naciągnięta strzała trafia z daleka i zużywa się', () => {
  for (const z of [6, 12, 18]) {
    const { s, w, g, cel } = pojedynek(['luk'], 'osilek', z);
    biegnij(s, 60, { atak: true, cel, kat: 0 }); biegnij(s, 90, { cel, kat: 0 });
    assert.ok(w.hp < 1e4, `z=${z}`); assert.equal(g.strzaly, 4);
  }
});

test('każdą bronią można rzucić, zadaje rany i leży potem na ziemi', () => {
  for (const b of ['miecz', 'maczuga', 'luk']) {
    const { s, w, g, cel } = pojedynek([b], 'osilek', 9);
    krok(s, DT, { rzut: true, cel, kat: 0 }); biegnij(s, 90, { cel, kat: 0 });
    assert.ok(w.hp <= 1e4 - BRONIE[b].rzut, b); assert.equal(bronGracza(g), 'piesc'); assert.ok(s.lezace.some((l) => l.typ === b), b);
  }
});

test('trafienie w głowę boli podwójnie', () => {
  const rany = (y) => { const { s, w, cel } = pojedynek(['miecz'], 'osilek', 6); krok(s, DT, { rzut: true, cel: { ...cel, y }, kat: 0 }); biegnij(s, 60, { cel: { ...cel, y } }); return 1e4 - w.hp; };
  assert.ok(Math.abs(rany(1.95) - 2 * rany(1)) < 1e-6);
});

test('celownik wskazuje wroga, a nie ziemię za nim', () => {
  const { s, w } = pojedynek([], 'osilek', 8), p = punktCelu(s, { x: 0, y: 2, z: -4 }, { x: 0, y: -0.05, z: 1 });
  assert.ok(Math.hypot(p.x - w.x, p.z - w.z) < 1);
});

test('nikt nie wychodzi z areny ani nie wchodzi w filar', () => {
  const s = nowySwiat(ziarno(3)); let k = 0;
  for (let i = 0; i < 6000; i++) {
    if (i % 90 === 0) k = s.los() * 6.28;
    s.gracz.hp = 100; krok(s, DT, { dx: Math.sin(k), dz: Math.cos(k), unik: i % 60 === 0 });
    for (const o of [s.gracz, ...s.wrogowie]) { assert.ok(Math.hypot(o.x, o.z) < ARENA); for (const f of FILARY) assert.ok(Math.hypot(o.x - f.x, o.z - f.z) > f.r); }
  }
});

// Bot gra jak przeciętny gracz: bije, unika, czasem blokuje, bierze dary.
export function bot(nr, minuty = 20) {
  const s = nowySwiat(ziarno(nr * 991)), g = s.gracz;
  for (let i = 0; i < 3600 * minuty && s.stan !== 'koniec'; i++) {
    if (s.dary) wybierzDar(s, nr % 3);
    const o = (p) => Math.hypot(p.x - g.x, p.z - g.z), blisko = (l) => l.sort((a, b) => o(a) - o(b))[0];
    const w = blisko([...s.wrogowie]), dobra = (t) => BRONIE[t] && t !== 'luk', l = blisko(s.lezace.filter((q) => (q.typ === 'mikstura' ? g.hp < 70 : dobra(q.typ) && g.bronie.length < 2)));
    const c = !w || (l && o(l) < 5 && o(w) > 5) ? l : w;
    if (!c) { krok(s, DT); continue; }
    const kat = Math.atan2(c.x - g.x, c.z - g.z), grozi = s.wrogowie.find((q) => q.bron !== 'luk' && q.atak > 0 && q.atak < 0.2 && o(q) < q.zasieg + 0.8), d = o(c) > (c === w ? 1.9 : 0.5) ? 1 : 0, blok = grozi && !grozi.grozny && grozi.id % 3 === 0;
    krok(s, DT, { dx: Math.sin(kat) * (grozi ? -1 : d), dz: Math.cos(kat) * (grozi ? -1 : d), kat: blok ? Math.atan2(grozi.x - g.x, grozi.z - g.z) : kat, cel: { x: c.x, y: 1.1, z: c.z }, atak: c === w && !grozi && o(w) < 2.6, blok, unik: grozi && !blok && i % 3 === 0, kop: w?.tarcza && w.ogluszony <= 0 && o(w) < 1.9, szal: g.szal >= 100 && o(c) < 4, podnies: c === l, miejsce: Math.max(0, g.bronie.findIndex(dobra)), rzut: c === w && g.bronie.filter(dobra).length === 2 && o(w) > 6 && o(w) < 9 });
  }
  return s;
}
test('bot: pierwsze fale da się przejść, ale gra nie jest za łatwa', () => {
  const fale = [1, 2, 3, 4, 5, 6].map((nr) => bot(nr).fala);
  console.log('bot doszedł do fal:', fale.join(', '));
  assert.ok(Math.min(...fale) >= 3 && Math.max(...fale) < 40);
});

test('miecz odcina rękę osłabionemu wrogowi: traci broń, słabnie i się wykrwawia', () => {
  let ile = 0;
  for (let nr = 1; nr < 40; nr++) {
    const { s, w } = pojedynek(['miecz'], 'piechur'); s.los = ziarno(nr * 97); Object.assign(w, { hp: 55, maxHp: 100 });
    krok(s, DT, { atak: true, kat: 0 }); biegnij(s, 12, { kat: 0 });
    if (!w.brak) continue;
    ile++;
    if (w.brak === 'P') { assert.equal(w.bron, 'piesc'); assert.ok(w.rany < 10 && s.lezace.some((l) => l.typ === 'miecz')); }
    s.gracz.x = 15; biegnij(s, 60 * 9);
    assert.ok(w.hp <= 0 && s.pokonani === 1);
  }
  assert.ok(ile > 5 && ile < 35, String(ile));
});

test('śmiertelne cięcie coś odcina, maczuga i strzała nie', () => {
  const uciete = (bron) => { const { s, w } = pojedynek([bron], 'piechur'); w.hp = 5; let u = 0; for (let i = 0; i < 40; i++) { krok(s, DT, { atak: i === 0, kat: 0 }); u += s.zdarzenia.filter((e) => e.typ === 'uciecie').length; } assert.equal(s.pokonani, 1); return u; };
  assert.equal(uciete('miecz'), 1); assert.equal(uciete('maczuga'), 0);
});

test('unik przerywa cios, a cios można zadać zaraz po uniku', () => {
  const { s, g } = pojedynek(['maczuga']);
  krok(s, DT, { atak: true, kat: 0 }); assert.ok(g.akcja);
  krok(s, DT, { unik: true, atak: true, kat: 0, dx: 1, dz: 0 }); assert.ok(g.unik > 0 && !g.akcja);
  biegnij(s, 24, { atak: true, kat: 0 }); assert.ok(g.akcja && g.unik <= 0);
});

test('pomoc w celowaniu łapie wroga obok celownika, ale nie za plecami', () => {
  const { s, w } = pojedynek([], 'osilek', 8), o = { x: 0, y: 2, z: -4 };
  const c = celZPomoca(s, o, { x: Math.sin(0.12), y: -0.05, z: Math.cos(0.12) });
  assert.ok(Math.hypot(c.x - w.x, c.z - w.z) < 0.01);
  assert.ok(celZPomoca(s, o, { x: 0, y: -0.05, z: -1 }).z < -4);
  assert.equal(namierz(s, null), w);
});

test('broń sama wpada do wolnego miejsca i nie zmienia trzymanej', () => {
  const s = nowySwiat(ziarno(1)); s.gracz.bronie = ['luk']; s.lezace = [{ id: 1, typ: 'miecz', x: 0.5, z: 0, r: 0.3 }];
  krok(s, DT); assert.deepEqual(s.gracz.bronie, ['luk', 'miecz']); assert.equal(bronGracza(s.gracz), 'luk');
});

test('blok zatrzymuje cios kosztem kondycji, parowanie odsłania wroga, groźnego ciosu nie zatrzyma nic', () => {
  const cios = (blokOd, grozny) => { const { s, g, w } = pojedynek(['miecz'], 'piechur', 1.6); w.atak = 0.5; w.grozny = grozny; const typy = []; for (let i = 0; i < 40; i++) { krok(s, DT, { kat: 0, blok: i / 60 > blokOd }); typy.push(...s.zdarzenia.map((e) => e.typ)); } return { g, w, typy }; };
  const b = cios(0.05); assert.ok(b.typy.includes('blok') && b.g.hp === 100);
  const p = cios(0.4); assert.ok(p.typy.includes('parowanie') && p.g.hp === 100 && p.w.ogluszony > 0.5 && p.w.odslona > 0);
  assert.ok(cios(0.05, true).g.hp < 100); assert.ok(cios(9).g.hp < 100);
});

test('tarczownik zatrzymuje lekkie ciosy z przodu, mocny cios i kopniak łamią gardę', () => {
  const rany = (we) => { const { s, w } = pojedynek(['miecz'], 'tarczownik', 1.8); w.kat = Math.PI; krok(s, DT, { ...we, kat: 0 }); biegnij(s, 45, { kat: 0 }); return { ile: 1e4 - w.hp, w }; };
  assert.equal(rany({ atak: true }).ile, 0);
  assert.ok(rany({ mocny: true }).ile > 0); const k = rany({ kop: true }); assert.ok(k.ile > 0 && k.w.ogluszony > 0.5);
});

test('bez kondycji nie ma ciosu ani uniku, po odpoczynku wraca', () => {
  const { s, g } = pojedynek(['maczuga'], 'osilek', 15); biegnij(s, 60 * 8, { atak: true, kat: 0 });
  const n = g.seria; assert.ok(n < 9 && g.kondycja < 40, String(n)); g.akcja = null; g.kondycja = 0; g.oddech = 0.5;
  krok(s, DT, { unik: true, atak: true, kat: 0 }); assert.ok(g.unik <= 0 && !g.akcja);
  biegnij(s, 200); assert.ok(g.kondycja > 90);
});

test('beczka wybucha od strzały, rani wrogów i wraca po fali', () => {
  const { s, g, w } = pojedynek(['luk'], 'piechur', 6); s.beczki = [{ id: 999, nr: 0, x: 0, z: 5, r: 0.42, lont: -1 }]; let w1 = 0;
  for (let i = 0; i < 160; i++) { krok(s, DT, { atak: i < 50, kat: 0, cel: { x: 0, y: 0.5, z: 5 } }); w1 += s.zdarzenia.filter((e) => e.typ === 'wybuch').length; }
  assert.equal(w1, 1); assert.ok(1e4 - w.hp > 80); assert.equal(g.hp, 100); assert.equal(s.beczki.length, 0);
});

test('szał ładuje się walką i wzmacnia ciosy, dary działają', () => {
  const cios = (szal, dar) => { const { s, g, w } = pojedynek(['miecz']); s.los = () => 0.5; if (dar) { s.dary = [dar]; wybierzDar(s, 0); assert.equal(s.dary, null); } g.szal = szal; krok(s, DT, { szal: true, kat: 0 }); krok(s, DT, { atak: true, kat: 0 }); biegnij(s, 30, { kat: 0 }); return { ile: 1e4 - w.hp, g }; };
  const z = cios(0); assert.ok(z.g.szal > 0);
  assert.ok(Math.abs(cios(100).ile / z.ile - 1.6) < 1e-6); assert.ok(Math.abs(cios(0, 'sila').ile / z.ile - 1.18) < 1e-6);
  for (const id in DARY) { const s = nowySwiat(ziarno(2)); s.dary = [id]; const przed = JSON.stringify(s.gracz); wybierzDar(s, 0); assert.notEqual(JSON.stringify(s.gracz), przed, id); }
});

test('kopnięty w mur dostaje dodatkowe rany', () => {
  const { s, w } = pojedynek([], 'piechur', ARENA - 0.8); s.gracz.z = ARENA - 2; krok(s, DT, { kop: true, kat: 0 }); biegnij(s, 40, { kat: 0 }); assert.ok(1e4 - w.hp > 25, String(1e4 - w.hp));
});

test('każdy wróg z każdej fali do 30 ma dane i da się go postawić', () => {
  const s = nowySwiat(ziarno(4)); for (let n = 1; n <= 30; n++) for (const r of skladFali(n)) assert.ok(dodajWroga(s, r).hp > 0);
});

const zagraj = (klawisze, rodzaj = 'piechur', z = 1.9) => { // naciska kolejne klawisze tak szybko, jak gra pozwala
  const { s, g, w } = pojedynek(['miecz'], rodzaj, z), ruchy = []; let i = 0, max = 0;
  for (let n = 0; n < 360; n++) {
    const k = klawisze[i], nr = g.seria; krok(s, DT, { kat: 0, atak: k === 'J', mocny: k === 'U', kop: k === 'O' });
    if (g.seria !== nr) { ruchy.push(g.akcja.ruch); i++; } max = Math.max(max, w.y); g.kondycja = 100;
  }
  return { ruchy, max, w, g, s };
};
test('combo: kolejność klawiszy wybiera ruch, a przerwa zaczyna od nowa', () => {
  assert.deepEqual(zagraj('JJJJJ').ruchy, ['prawo', 'lewo', 'gora', 'mlyn', 'prawo']);
  assert.deepEqual(zagraj('JU').ruchy, ['prawo', 'przeszycie']);
  assert.deepEqual(zagraj('JJJU').ruchy.at(-1), 'wir'); assert.deepEqual(zagraj('JJO').ruchy.at(-1), 'kopObrot'); assert.deepEqual(zagraj('UJJU').ruchy, ['mocny', 'prawo', 'lewo', 'podrzut']);
  const { s, g } = pojedynek(['miecz']); krok(s, DT, { atak: true, kat: 0 }); biegnij(s, 100, { kat: 0 }); krok(s, DT, { atak: true, kat: 0 }); assert.equal(g.akcja.ruch, 'prawo');
});
test('podrzut wynosi wroga w powietrze, a grawitacja sprowadza go na ziemię i kładzie', () => {
  const { max, w } = zagraj('JJU'); assert.ok(max > 1 && max < 4, String(max)); assert.equal(w.y, 0);
  assert.equal(zagraj('JJU', 'kat').max, 0);
});
test('wir trafia kilka razy', () => {
  const { s, w, g } = pojedynek(['miecz'], 'piechur', 1.5); g.ciag = 'JJJ'; g.ciagCzas = 1; let n = 0;
  for (let i = 0; i < 120; i++) { krok(s, DT, { mocny: i === 0, kat: 0 }); w.x = w.vx = w.vz = 0; w.z = 1.5; n += s.zdarzenia.filter((e) => e.typ === 'trafienie').length; } assert.equal(n, 3);
});
test('skok: rycerz wraca na ziemię, w powietrzu cios wroga go mija, a uderzenie spada przy lądowaniu', () => {
  const { s, g, w } = pojedynek(['miecz'], 'piechur', 1.6); w.atak = 0.3; krok(s, DT, { skok: true, kat: 0 }); let max = 0; for (let i = 0; i < 70; i++) { krok(s, DT, { kat: 0 }); max = Math.max(max, g.y); }
  assert.ok(max > 0.8 && max < 1.5); assert.equal(g.y, 0); assert.equal(g.hp, 100);
  krok(s, DT, { skok: true, kat: 0 }); biegnij(s, 10, { kat: 0 }); krok(s, DT, { atak: true, kat: 0 }); assert.equal(g.akcja.ruch, 'grom'); const h = w.hp; let y = 9; for (let i = 0; i < 60 && w.hp === h; i++) { krok(s, DT, { kat: 0 }); y = g.y; } assert.ok(w.hp < h); assert.equal(y, 0);
});

test('rzucona włócznia: wbija się grotem w ziemię, a zabitego przebija i trafia następnego', () => {
  const { s, g, w } = pojedynek(['wlocznia'], 'piechur', 6); w.x = 9; krok(s, DT, { rzut: true, cel: { x: 0, y: 0, z: 9 }, kat: 0 }); biegnij(s, 100, { cel: { x: 0, y: 0, z: 9 }, kat: 0 });
  const l = s.lezace.find((q) => q.typ === 'wlocznia'); assert.ok(l?.wbita); assert.ok(l.wbita.dy < 0 && l.wbita.y > 0.05); assert.equal(bronGracza(g), 'piesc');
  const p = pojedynek(['wlocznia'], 'piechur', 4); p.w.hp = 1; const d = dodajWroga(p.s, 'piechur', { x: 0, z: 7 }); Object.assign(d, { x: 0, z: 7, hp: 1e4, maxHp: 1e4, tarcza: false, ogluszony: 99 });
  krok(p.s, DT, { rzut: true, cel: { x: 0, y: 1.2, z: 4 }, kat: 0 }); biegnij(p.s, 80, { cel: { x: 0, y: 1.2, z: 4 }, kat: 0 }); assert.ok(p.w.hp <= 0); assert.ok(d.hp < 1e4);
});

test('wróg doskakuje w trakcie zamachu, rusza z rozpędem i zmienia ciosy', () => {
  const { s, g, w } = pojedynek(['miecz'], 'piechur', 8); Object.assign(w, { szyb: 3.5, odnowa: 0 }); krok(s, DT, { kat: 0 }); assert.ok(w.predkosc < 1.5, 'start stopniowy');
  let doskok = 0, zStart = null, boki = 0; const ruchy = new Set();
  for (let i = 0; i < 60 * 14; i++) { const byl = w.atak; krok(s, DT, { kat: 0 }); g.hp = 100; const o = Math.hypot(w.x - g.x, w.z - g.z); if (w.atak > 0) { if (byl <= 0) zStart = o; doskok = Math.max(doskok, zStart - o); ruchy.add(w.nrCiosu); } else if (w.odnowa > 0) boki += w.predkosc * DT; }
  assert.ok(doskok > 0.3, 'doskok ' + doskok); assert.ok(ruchy.size >= 4, 'ciosy ' + ruchy.size); assert.ok(boki > 3, 'krążenie ' + boki);
});

test('własne przyciski: zajęty zamienia się miejscami, uszkodzony zapis nie psuje sterowania', () => {
  const d = domyslne(), m = przypisz(d, 'kop', 0, 'KeyJ');
  assert.equal(akcjaKodu(m, 'KeyJ'), 'kop'); assert.equal(akcjaKodu(m, 'KeyO'), 'atak'); assert.equal(akcjaKodu(d, 'KeyJ'), 'atak');
  assert.deepEqual(przypisz(d, 'atak', 0, 'Mysz0').atak, ['Mysz0', 'KeyJ']);
  assert.deepEqual(odczytaj(JSON.stringify(m)), m);
  for (const zly of [null, '{', '[]', '{"atak":5}', '{"atak":[1,{}]}']) assert.equal(akcjaKodu(odczytaj(zly), 'KeyW'), 'przod');
  const czesc = odczytaj('{"kop":["KeyW","KeyW"]}'); assert.deepEqual(czesc.kop, ['KeyW', '']); assert.equal(akcjaKodu(czesc, 'KeyW'), 'kop');
  assert.ok(zajety('Escape') && zajety('ControlLeft') && zajety('F5') && !zajety('KeyF'));
  const kody = Object.values(d).flat().filter(Boolean); assert.equal(new Set(kody).size, kody.length);
});

test('plan areny: skarby, beczki, bramy, start i pułapki stoją na wolnym miejscu', () => {
  for (const [x, z, r] of [[0, 0, 4], ...DZIELNICE.map((d) => [d.x, d.z, 0.9]), ...BECZKI.gdzie.map(([x, z]) => [x, z, 0.5]), ...BRAMY.map((b) => [b.x, b.z, 0.8]), ...PULAPKI.filter((p) => p.typ === 'kolce' || p.typ === 'ogien' || p.typ === 'zapadnia').map((p) => [p.x, p.z, 1])]) assert.ok(!przeszkodaW(x, 0, z, r), x + ' ' + z);
  for (const p of PRZESZKODY) assert.ok(Math.hypot(p.x, p.z) < ARENA - 1);
});

test('wrogowie znajdują drogę do gracza w każdej dzielnicy i nie wchodzą w ściany', () => {
  const miejsca = [...DZIELNICE.map((d) => [d.x, d.z]), [24.5, 24], [14.2, 14.2], [-25.5, -25.5], [-19, 10.5]];
  for (const [x, z] of miejsca) for (const b of BRAMY) for (const rodzaj of ['piechur', 'osilek', 'lucznik']) {
    const s = nowySwiat(ziarno(7)), g = s.gracz; Object.assign(s, { stan: 'walka', fala: 1, kolejka: [], lezace: [], beczki: [] }); const w = dodajWroga(s, rodzaj, b); let t = 0, doszedl = false; w.odnowa = 1e9; w.hp = 1e9;
    while (t < 60 && !doszedl) { Object.assign(g, { x, z, hp: 100 }); krok(s, DT); t += DT; const u = { x: w.x, z: w.z, r: w.r }; odsun(u); assert.ok(w.y > 0 || Math.hypot(u.x - w.x, u.z - w.z) < 0.05, 'w ścianie'); doszedl = Math.hypot(w.x - g.x, w.z - g.z) < (rodzaj === 'lucznik' ? 16 : 4.5) && !zaslona(w, g); }
    assert.ok(doszedl, `${rodzaj} z bramy ${b.x.toFixed(0)},${b.z.toFixed(0)} nie doszedł do ${x},${z}: stoi w ${w.x.toFixed(1)},${w.z.toFixed(1)}`);
  }
});

test('pułapki ranią gracza i wrogów, unik i skok ratują, osłona zatrzymuje cios i wybuch', () => {
  const p = PULAPKI.find((q) => q.typ === 'kolce'), na = (we, wrog) => { const { s, g, w } = pojedynek(['miecz'], 'piechur', 5); Object.assign(g, { x: wrog ? 0 : p.x, z: wrog ? 0 : p.z }); if (wrog) Object.assign(w, { x: p.x, z: p.z }); for (let i = 0; i < 50; i++) krok(s, DT, we(i)); return { g, w }; };
  assert.equal(na(() => ({})).g.hp, 100 - PULAPKA.kolce.gracz); assert.equal(na((i) => ({ dx: 1, dz: 0, unik: i === 20 })).g.hp, 100); assert.ok(1e4 - na(() => ({}), true).w.hp >= PULAPKA.kolce.wrog);
  for (const typ of ['ogien', 'wahadlo']) { const q = PULAPKI.find((r) => r.typ === typ), { s, g } = pojedynek(['miecz']); let min = 100; for (let i = 0; i < 60 * 7; i++) { Object.assign(g, { x: q.x, z: q.z }); krok(s, DT); min = Math.min(min, g.hp); } assert.ok(min < 100, typ); }
  const m = PRZESZKODY.find((q) => q.typ === 'mur' && q.h > 2 && q.kat === 0), za = (z) => { const { s, g, w } = pojedynek(['miecz'], 'piechur', 5); Object.assign(g, { x: m.x, z: m.z - 0.9 }); Object.assign(w, { x: m.x, z: m.z + z }); krok(s, DT, { atak: true, kat: 0 }); biegnij(s, 30, { kat: 0 }); return 1e4 - w.hp; };
  assert.equal(za(0.9), 0); assert.ok(za(-0.2) > 0 || m.b);
  const wyb = (x) => { const { s, g } = pojedynek(['miecz']); Object.assign(g, { x: m.x, z: m.z - 0.9 }); s.beczki = [{ id: 9, nr: 0, x: m.x + x, z: m.z + (x ? -0.9 : 1), r: 0.42, lont: 0.01 }]; biegnij(s, 5); return g.hp; };
  assert.equal(wyb(0), 100); assert.ok(wyb(1.5) < 100);
});

test('szarża bossa w mur ogłusza go i odsłania', () => {
  const { s, g, w } = pojedynek(['miecz'], 'czarny', 5), f = PRZESZKODY[0], k = Math.atan2(f.x, f.z), R = Math.hypot(f.x, f.z) - 4; Object.assign(w, { x: Math.sin(k) * R, z: Math.cos(k) * R, kat: k, szarza: 0.85 }); Object.assign(g, { x: -5, z: -5 });
  biegnij(s, 30); assert.ok(w.ogluszony > 0.5 && w.odslona > 0 && w.szarza === 0);
});

// ---------- gra we dwoje ----------
test('we dwoje: poległego podnosi towarzysz, koniec dopiero gdy padną obaj', () => {
  const { s, w, g } = pojedynek(['miecz'], 'piechur', 20), k = dodajGracza(s); w.x = w.z = 0; w.hp = 1e9; g.x = 10; g.z = 5; k.x = 10; k.z = 6; k.hp = 0;
  biegnij(s, 60); assert.equal(s.stan, 'walka'); assert.ok(k.ratunek > 0.2 && k.hp === 0); biegnij(s, 150); assert.ok(k.hp > 0); assert.equal(s.gracz, g);
  k.hp = g.hp = 0; krok(s, DT); assert.equal(s.stan, 'koniec'); assert.ok(s.zdarzenia.some((e) => e.typ === 'koniec'));
});
test('we dwoje: wrogowie dzielą się między rycerzy, każdy dostaje własny dar', () => {
  const s = nowySwiat(ziarno(3)), k = dodajGracza(s); Object.assign(s, { stan: 'walka', fala: 1, kolejka: [], lezace: [], beczki: [] }); s.gracz.x = -8; k.x = 8; k.hp = s.gracz.hp = 1e6;
  for (const x of [-7, -6, 6, 7]) dodajWroga(s, 'piechur', { x, z: 1 }); krok(s, DT); assert.deepEqual(s.wrogowie.map((w) => w.cel.nr), [0, 0, 1, 1]);
  const h = k.hp; biegnij(s, 300); assert.ok(k.hp < h && s.gracz.hp < 1e6);
  s.dary = ['sila', 'zdrowie', 'krew']; wybierzDar(s, 0); wybierzDar(s, 0); assert.ok(s.dary); assert.ok(Math.abs(s.gracz.mod.rany - 1.18) < 1e-9); wybierzDar(s, 2, k); assert.equal(s.dary, null); assert.equal(k.mod.kradziez, 5);
  assert.ok(skladFali(6, 2).length > skladFali(6).length);
});
for (const wolna of [false, true]) test(`sieć${wolna ? ' przez serwer' : ''}: gość z opóźnieniem widzi siebie tam, gdzie gospodarz`, () => {
  const co = wolna ? 8 : 2, zwloka = wolna ? 9 : 5; let paczka = [];
  const s = nowySwiat(ziarno(9)), q = nowySwiat(ziarno(9)), kol = { we: [], ack: 0, pusto: 0, zapas: wolna ? 14 : 4 }, historia = [], doG = [], odG = []; dodajGracza(s); s.licznik = 0.2; for (const g of s.gracze) g.hp = g.hpMax = 1e6;
  wpiszStan(q, czytajStan(JSON.parse(pakujStan(s, { ack: 0, gra: 1, stoi: '', zdarzenia: [] }))), historia, DT);
  let n = 0, naj = 0, zd = [], trafienia = 0; const poz = [];
  for (let i = 0; i < 1500; i++) {
    const t = pakujWe({ dx: Math.sin(i / 60), dz: Math.cos(i / 47), kat: i / 50, cel: { x: 0, y: 1, z: 0 }, atak: i % 9 === 0, unik: i % 140 === 0, skok: i % 200 === 50, miejsce: 0 }), we = czytajWe(t);
    n++; historia.push({ n, we }); przewiduj(q, DT, we); poz[n] = [q.gracz.x, q.gracz.z]; paczka.push(t); if (!wolna || paczka.length === 8) { doG.push([i + zwloka - 1 + (i % 7), { n: n - paczka.length + 1, l: paczka }]); paczka = []; } plyn(q, DT, wolna ? 0.16 : 0.05);
    while (doG[0]?.[0] <= i) dodajWejscia(kol, doG.shift()[1]);
    krok(s, DT, {}, wezWejscia(kol)); zd.push(...s.zdarzenia); trafienia += s.zdarzenia.filter((e) => e.typ === 'trafienie').length;
    if (i % co === 1) { odG.push([i + zwloka, pakujStan(s, { ack: kol.ack, gra: 1, stoi: '', zdarzenia: zd })]); zd = []; }
    if (kol.ack) naj = Math.max(naj, Math.hypot(poz[kol.ack][0] - s.gracze[1].x, poz[kol.ack][1] - s.gracze[1].z));
    while (odG[0]?.[0] <= i) wpiszStan(q, czytajStan(JSON.parse(odG.shift()[1])), historia, DT);
  }
  assert.ok(naj < 0.6, `rozjazd ${naj}`); assert.ok(historia.length < (wolna ? 60 : 30), String(historia.length)); assert.ok(trafienia > 0); assert.equal(q.wrogowie.length > 0, true); assert.ok(pakujStan(s, { ack: 0, gra: 1, stoi: '', zdarzenia: [] }).length < 9000);
});
test('sieć: za długa wiadomość dzieli zdarzenia', () => {
  const s = nowySwiat(ziarno(1)); dodajGracza(s); const zd = Array.from({ length: 180 }, (_, i) => ({ typ: 'trafienie', x: i, y: 1.2345, z: 2.3456, kat: 1.2345, bron: 'miecz', ile: 20.1234, id: i })), [t, ile] = zmiesc(s, { ack: 0, gra: 1, stoi: '', zdarzenia: zd });
  assert.ok(t.length < 13500 && ile > 20 && ile < 180); assert.equal(JSON.parse(t).e.length, ile);
});
test('sieć: śmieci z cudzego komputera nie psują gry', () => {
  for (const d of [null, 5, {}, { r: 'stan' }, { r: 'stan', g: [1] }]) assert.equal(czytajStan(d), null);
  const d = czytajStan({ r: 'stan', g: [null, { x: 'a', hp: null, bronie: ['<b>', 'miecz', '__proto__'], akcja: { rodzaj: 'cios', ruch: 'constructor', t: {} }, mod: 7 }], w: [['toString'], 3, ['piechur', 'x']], i: [[], ['miecz', 1, 0, 'x']], o: [null], b: [1], t: 'x', e: [null, 4], d: ['constructor'], ko: 1e12 });
  assert.deepEqual(d.gracze[1].bronie, ['miecz']); assert.equal(d.gracze[1].akcja.ruch, 'prawo'); assert.equal(d.wrogowie.length, 1); assert.deepEqual(d.dary, []); assert.equal(d.kolejka, 500);
  const q = nowySwiat(ziarno(1)); wpiszStan(q, d, [{ n: 1, we: czytajWe([0, 1, 0, 0, 0, 0, 1, 0]) }], DT); plyn(q, DT); assert.ok(Number.isFinite(q.gracz.x));
  assert.equal(czytajWe([1, NaN, 0, 0, 0, 0, 0, 0]), null); assert.equal(czytajWe('x'), null); const k = { we: [], ack: 0, pusto: 0 }; dodajWejscia(k, { n: 'x', l: [1, {}] }); assert.equal(k.we.length, 0);
});

test('zapadnia: kto stoi, wpada i wychodzi, skok ratuje, zwykły wróg ginie, boss wychodzi', () => {
  const p = PULAPKI.find((q) => q.typ === 'zapadnia'), Z = PULAPKA.zapadnia;
  const gracz = (we) => { const { s, g } = pojedynek(['miecz'], 'piechur', -20); Object.assign(g, { x: p.x + 0.3, z: p.z }); let dno = 0; for (let i = 0; i < 300; i++) { krok(s, DT, we(i)); dno = Math.min(dno, g.y); } return { g, dno, s }; };
  const a = gracz(() => ({})); assert.equal(a.g.hp, 100 - Z.gracz); assert.equal(a.dno, -Z.gleb); assert.equal(a.g.y, 0); assert.equal(a.g.dol, 0); assert.ok(!wPulapce(p, a.g), 'stoi na brzegu');
  assert.equal(gracz((i) => ({ dx: i < 40 ? 1 : 0, dz: 0 })).g.hp, 100, 'ucieczka po trzasku');
  const wrog = (rodzaj) => { const { s, w, g } = pojedynek(['miecz'], rodzaj, 0); g.x = -20; Object.assign(w, { x: p.x, z: p.z, hp: w.maxHp }); for (let i = 0; i < 300; i++) krok(s, DT, {}); return { s, w }; };
  assert.equal(wrog('piechur').s.wrogowie.length, 0); const b = wrog('czarny').w; assert.ok(b.hp > 0 && b.hp < b.maxHp); assert.equal(b.dol, 0); assert.ok(!wPulapce(p, b));
  const { s, g } = pojedynek(['miecz'], 'piechur', -20); Object.assign(g, { x: p.x - 2.2, z: p.z }); const q = s.pulapki.find((o) => o.x === p.x && o.z === p.z); q.stan = 2; q.t = 2; for (let i = 0; i < 70; i++) krok(s, DT, { dx: 1, dz: 0, skok: i === 0 }); assert.equal(g.hp, 100, 'przeskok nad dołem');
});
