// Wiadomości wspólnej gry. Gospodarz liczy walkę i wysyła obraz areny, gość wysyła swoje wejścia.
// Dane przychodzą z cudzego komputera, więc z każdej wiadomości bierzemy tylko znane pola o dobrym typie.
import { nowyGracz, przewiduj } from './logika.js';
import { BRONIE, WROGOWIE, DARY, RUCHY } from './dane.js';
import { PULAPKI } from './swiat.js';
const { min, max, round, hypot, sin, cos, atan2 } = Math, LAD = 4; // LAD: tyle miejsc po przecinku
const l = (x, d = 0) => (Number.isFinite(x) ? x : d), lista = (x, ile) => (Array.isArray(x) ? x.slice(0, ile) : []), z = (x, tab, d = null) => (typeof x === 'string' && Object.hasOwn(tab, x) ? x : d);
const tekst = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(LAD) : v));

// ---------- wejścia gościa ----------
const FLAGI = ['atak', 'blok', 'mocny', 'kop', 'rzut', 'unik', 'skok', 'szal', 'podnies'];
export const pakujWe = (we) => [we.dx, we.dz, we.kat, we.cel.x, we.cel.y, we.cel.z].map((x) => +x.toFixed(LAD)).concat(FLAGI.reduce((s, f, i) => s | (we[f] ? 1 << i : 0), 0), we.miejsce ?? -1);
export function czytajWe(t) {
  if (!Array.isArray(t) || t.length !== 8 || !t.every((x) => Number.isFinite(x) && Math.abs(x) < 1000)) return null;
  const we = { dx: t[0], dz: t[1], kat: t[2], cel: { x: t[3], y: t[4], z: t[5] } }; FLAGI.forEach((f, i) => { we[f] = !!(t[6] & (1 << i)); });
  if (t[7] === 0 || t[7] === 1 || t[7] === 2) we.miejsce = t[7];
  return we;
}
// Ile wejść znajomego policzyć w tym kroku. Krótka kolejka wygładza nierówną sieć, za długą nadganiamy.
export function wezWejscia(k) {
  if (k.we.length > 40) k.we.splice(0, k.we.length - 10);
  if (!k.we.length) return ++k.pusto < 15 ? [] : [{}];
  k.pusto = 0; const q = k.we.splice(0, k.we.length > (k.zapas ?? 4) ? 2 : 1); k.ack = q.at(-1).n; return q.map((x) => x.we);
}
export function dodajWejscia(k, d) { lista(d.l, 60).forEach((t, i) => { const we = czytajWe(t), n = l(d.n, -1) + i; if (we && n > (k.we.at(-1)?.n ?? k.ack)) k.we.push({ n, we }); }); }

// ---------- obraz areny ----------
const POLA_W = ['id', 'x', 'y', 'z', 'kat', 'hp', 'maxHp', 'atak', 'ogluszony', 'szarza', 'lezy', 'predkosc', 'nrCiosu', 'ciosNr', 'cofa', 'uskok', 'dol'], POLA_P = ['id', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'graw', 'grot'], POLA_L = ['id', 'x', 'z', 'y', 'ile'], POLA_WB = ['x', 'y', 'z', 'dx', 'dy', 'dz'];
const wyjmij = (o, pola) => pola.map((k) => o[k] ?? 0), wloz = (t, pola) => Object.fromEntries(pola.map((k, i) => [k, l(t[i])]));
export const pakujStan = (s, { ack, gra, stoi, zdarzenia }) => tekst({ r: 'stan', a: ack, gra, stoi, c: s.czas, f: s.fala, st: s.stan, li: s.licznik, pk: s.punkty, po: s.pokonani, ko: s.kolejka.length, se: s.seria, d: s.dary, g: s.gracze,
  w: s.wrogowie.map((w) => [w.rodzaj, w.bron, w.brak ?? '', (w.grozny ? 1 : 0) + (w.tarcza ? 2 : 0), ...wyjmij(w, POLA_W)]), o: s.pociski.map((p) => [p.typ, ...wyjmij(p, POLA_P)]), i: s.lezace.map((p) => [p.typ, p.pion ? 1 : 0, p.wbita ? wyjmij(p.wbita, POLA_WB) : 0, ...wyjmij(p, POLA_L)]), b: s.beczki.map((b) => [b.id, b.nr, b.x, b.z, b.lont]), t: s.pulapki.map((p) => [p.stan, p.t]), e: zdarzenia });

const AKCJA = { nr: 0, t: 0, zamach: 0.2, czas: 0.5, koniec: 0.6, wykrok: 0, razy: 1, odstep: 0, co: 0 }, ANIM = { prawo: 1, lewo: 1, gora: 1, mlyn: 1, sztych: 1, podrzut: 1, zeskok: 1, kop: 1, oszczep: 1 }, INNE = { mikstura: 1, strzaly: 1 }, KONCZYNY = { P: 1, L: 1 };
function czytajGracza(d, nr) {
  const wg = (wzor, q) => Object.fromEntries(Object.entries(wzor).map(([k, w]) => [k, typeof w === 'number' ? l(q?.[k], w) : typeof w === 'boolean' ? !!q?.[k] : typeof w === 'string' ? (/^[JUO]{0,9}$/.test(q?.[k]) ? q[k] : '') : w]));
  const g = wg(nowyGracz(nr), d), a = d?.akcja; g.nr = nr; g.mod = wg(g.mod, d?.mod); g.bronie = lista(d?.bronie, 3).filter((b) => z(b, BRONIE)); g.akcja = null;
  if (a && ['cios', 'kop', 'rzut'].includes(a.rodzaj)) g.akcja = { ...wg(AKCJA, a), rodzaj: a.rodzaj, ruch: z(a.ruch, RUCHY, a.rodzaj === 'cios' ? 'prawo' : a.ruch === 'kop' ? 'kop' : undefined), anim: z(a.anim, ANIM), bron: z(a.bron, BRONIE, 'piesc'), mocny: !!a.mocny, wykonana: !!a.wykonana };
  return g;
}
export function czytajStan(d) {
  if (d?.r !== 'stan' || lista(d.g, 2).length !== 2) return null;
  return { ack: l(d.a), gra: l(d.gra), stoi: typeof d.stoi === 'string' ? d.stoi.slice(0, 20) : '', czas: l(d.c), fala: l(d.f), stan: ['przerwa', 'walka', 'koniec'].includes(d.st) ? d.st : 'przerwa', licznik: l(d.li), punkty: l(d.pk), pokonani: l(d.po), kolejka: max(0, min(500, round(l(d.ko)))), seria: l(d.se),
    dary: Array.isArray(d.d) ? d.d.slice(0, 3).filter((x) => z(x, DARY)) : null, gracze: d.g.slice(0, 2).map(czytajGracza),
    wrogowie: lista(d.w, 40).filter((t) => Array.isArray(t) && z(t[0], WROGOWIE)).map((t) => ({ ...WROGOWIE[t[0]], rodzaj: t[0], bron: z(t[1], BRONIE, 'piesc'), brak: z(t[2], KONCZYNY, undefined), grozny: !!(t[3] & 1), tarcza: !!(t[3] & 2), ...wloz(t.slice(4), POLA_W) })),
    pociski: lista(d.o, 60).filter((t) => t?.[0] === 'strzala' || z(t?.[0], BRONIE)).map((t) => ({ typ: t[0], ...wloz(t.slice(1), POLA_P) })),
    lezace: lista(d.i, 80).filter((t) => z(t?.[0], BRONIE) || z(t?.[0], INNE)).map((t) => ({ typ: t[0], pion: !!t[1], wbita: Array.isArray(t[2]) ? wloz(t[2], POLA_WB) : undefined, r: 0.3, ...wloz(t.slice(3), POLA_L) })),
    beczki: lista(d.b, 20).filter(Array.isArray).map((t) => ({ ...wloz(t, ['id', 'nr', 'x', 'z', 'lont']), r: 0.42 })),
    pulapki: PULAPKI.map((p, i) => ({ ...p, stan: l(d.t?.[i]?.[0]), t: l(d.t?.[i]?.[1]) })), zdarzenia: lista(d.e, 200).filter((e) => e && typeof e.typ === 'string') };
}

// Serwer zapasowy nie przyjmuje dłuższych wiadomości niż 14 000 znaków. Nadmiar zdarzeń zostaje na następny raz; zwraca [tekst, ile zdarzeń weszło].
export function zmiesc(s, o, limit = 13500) { let ile = o.zdarzenia.length; for (;;) { const t = pakujStan(s, { ...o, zdarzenia: o.zdarzenia.slice(0, ile) }); if (t.length < limit || !ile) return [t, ile]; ile >>= 1; } }

// ---------- gość: płynny obraz i przewidywanie własnego ruchu ----------
const PLYNNE = ['x', 'y', 'z', 'kat', 'atak'];
// Obraz przychodzi 30 razy na sekundę, a przez serwer 8. Postacie dochodzą do nowego miejsca przez czas, zamiast przeskakiwać.
function plynnie(stary, nowy) {
  if (!stary || hypot(stary.x - nowy.x, stary.z - nowy.z) > 4) return nowy;
  nowy.od = PLYNNE.map((k) => stary[k] ?? 0); nowy.do = PLYNNE.map((k) => nowy[k] ?? 0); nowy.u = 0;
  nowy.od[3] = nowy.do[3] + atan2(sin(nowy.od[3] - nowy.do[3]), cos(nowy.od[3] - nowy.do[3])); if (nowy.do[4] > nowy.od[4] || !nowy.do[4]) nowy.od[4] = nowy.do[4];
  PLYNNE.forEach((k, i) => { nowy[k] = nowy.od[i]; }); return nowy;
}
// historia: wejścia, których gospodarz jeszcze nie policzył. Nakładamy je na nowo na jego wersję naszego rycerza.
export function wpiszStan(s, d, historia, dt) {
  const byli = new Map(s.wrogowie.map((w) => [w.id, w])), { ack, gra, stoi, zdarzenia, kolejka, gracze, ...reszta } = d, kolega = plynnie(s.gracze[0], gracze[0]);
  Object.assign(s, reszta, { gosc: true, ja: 1, kolejka: Array(kolejka).fill(0), gracze: [kolega, gracze[1]], gracz: gracze[1], wrogowie: d.wrogowie.map((w) => plynnie(byli.get(w.id), w)) });
  while (historia[0]?.n <= ack) historia.shift();
  for (const h of historia) przewiduj(s, dt, h.we);
}
export function plyn(s, dt, czas = 0.05) {
  s.czas += dt; s.licznik -= dt;
  for (const o of [s.gracze[0], ...s.wrogowie]) if (o.u < 1) { o.u = min(1, o.u + dt / czas); PLYNNE.forEach((k, i) => { o[k] = o.od[i] + (o.do[i] - o.od[i]) * o.u; }); }
  const g = s.gracze[0]; if (g.akcja) g.akcja.t += dt; if (g.unik > 0) g.unik = max(0.001, g.unik - dt);
  for (const p of s.pociski) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= p.graw * dt; }
}
