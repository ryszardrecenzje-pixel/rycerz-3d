import test from 'node:test';
import assert from 'node:assert/strict';
import { nowySwiat, krok, dodajWroga, bronGracza, punktCelu, celZPomoca, namierz } from './logika.js';
import { ARENA, FILARY, BRONIE } from './dane.js';

const DT = 1 / 60, ziarno = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
function pojedynek(bronie, rodzaj = 'osilek', z = 2) {
  const s = nowySwiat(ziarno(5));
  Object.assign(s, { stan: 'walka', fala: 1, kolejka: [], lezace: [] });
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

test('bot: pierwsze fale da się przejść, ale gra nie jest za łatwa', () => {
  const fale = [1, 2, 3, 4, 5].map((nr) => {
    const s = nowySwiat(ziarno(nr * 991)), g = s.gracz;
    for (let i = 0; i < 60 * 1200 && s.stan !== 'koniec'; i++) {
      const o = (p) => Math.hypot(p.x - g.x, p.z - g.z), blisko = (l) => l.sort((a, b) => o(a) - o(b))[0];
      const w = blisko([...s.wrogowie]), l = blisko(s.lezace.filter((q) => (q.typ === 'mikstura' ? g.hp < 70 : q.typ === 'miecz' || q.typ === 'maczuga' ? g.bronie.length < 2 : false)));
      const c = !w || (l && o(l) < 5 && o(w) > 5) ? l : w;
      if (!c) { krok(s, DT); continue; }
      const kat = Math.atan2(c.x - g.x, c.z - g.z), zagrozenie = w && (w.atak > 0 && w.atak < 0.2) && o(w) < 3 && w.bron !== 'luk', d = o(c) > (c === w ? 1.9 : 0.5) ? 1 : 0;
      krok(s, DT, { dx: Math.sin(kat) * (zagrozenie ? -1 : d), dz: Math.cos(kat) * (zagrozenie ? -1 : d), kat, cel: { x: c.x, y: 1.1, z: c.z }, atak: c === w && o(w) < 2.6, unik: zagrozenie && i % 3 === 0, podnies: c === l, miejsce: Math.max(0, g.bronie.findIndex((b) => b !== 'luk')), rzut: c === w && g.bronie.length === 2 && o(w) > 6 && o(w) < 9 });
    }
    return s.fala;
  });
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
