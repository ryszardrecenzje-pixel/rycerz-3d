// Plan areny: przeszkody, pułapki, kolizje i szukanie drogi. Bez grafiki.
import { ARENA, FILARY, PULAPKA } from './dane.js';
const { sin, cos, min, max, abs, sqrt, floor, hypot, atan2 } = Math;

export const DZIELNICE = [
  { nazwa: 'Ruiny kaplicy', x: 19, z: 22 }, { nazwa: 'Obóz najemników', x: 22.3, z: -24 },
  { nazwa: 'Kuźnia ognia', x: -20.5, z: -20.5 }, { nazwa: 'Głazowisko', x: -22, z: 23 },
];
// Przeszkoda to walec (r) albo ściana (a, b: połowa długości i grubości, kat: obrót). h: wysokość; przez niskie można przeskoczyć.
const walec = (typ, r, h, ...gdzie) => gdzie.map(([x, z, r1, h1]) => ({ typ, x, z, r: r1 ?? r, h: h1 ?? h }));
const sciana = (x0, z0, x1, z1, h) => ({ typ: 'mur', x: (x0 + x1) / 2, z: (z0 + z1) / 2, a: hypot(x1 - x0, z1 - z0) / 2, b: 0.35, kat: atan2(z0 - z1, x1 - x0), h });
const skrzynki = (typ, a, b, h, ...gdzie) => gdzie.map(([x, z, kat]) => ({ typ, x, z, a, b, kat, h }));
export const PRZESZKODY = [
  ...FILARY.map((f) => ({ typ: 'filar', ...f, h: 5.7 })),
  // Ruiny kaplicy: dwa wolne wejścia, trzecie pod wahadłem
  sciana(12.5, 13, 16.5, 13, 2.7), sciana(21.5, 13, 25.5, 13, 2.2), sciana(13, 13, 13, 16.3, 2.4), sciana(13, 20, 13, 25, 2.9), sciana(13, 25, 17.6, 25, 2.5), sciana(20.6, 25, 25.5, 25, 0.8), sciana(25.5, 13, 25.5, 16.6, 0.8), sciana(25.5, 20, 25.5, 25, 2.6),
  ...walec('kolumna', 0.45, 2.9, [16, 22], [22, 22, 0.45, 1.3], [16.2, 16.2, 0.45, 2.1], [22, 16]),
  // Obóz najemników
  ...walec('namiot', 1.9, 2.7, [26.5, -18.5], [18.5, -28], [25.8, -25.5]), ...skrzynki('woz', 1.5, 0.8, 1.45, [14.5, -21.5, 0.6], [22.5, -13.8, -0.3]), ...skrzynki('skrzynia', 0.5, 0.5, 1, [18, -22.6, 0.2], [19.15, -22.3, 0.5], [23.3, -20.6, 0.9], [13.5, -27, 0.3]), ...skrzynki('zasieka', 1.8, 0.4, 1.05, [13.4, -15.2, 0.78], [18.5, -11, 0.2], [10.5, -25.5, 1.3], [29, -11.5, -0.9]), ...walec('ognisko', 0.6, 0.5, [20.8, -18.6]),
  // Kuźnia ognia
  ...skrzynki('piec', 2, 1.4, 3, [-23.3, -23.3, 0.785]), ...skrzynki('glazCiosany', 1, 0.6, 1.25, [-14.6, -20.5, 0.3], [-20.5, -14, 0.1], [-29, -17, 1.2], [-17, -29, 0.4]),
  // Głazowisko
  ...walec('glaz', 1.5, 2.2, [-15, 16.5], [-20, 13.6, 1.2, 1.5], [-25, 18.5, 2, 3], [-17.5, 23.5, 1.7, 2.4], [-25.5, 26, 1.6, 2], [-12.5, 24.5, 1.3, 1.6], [-30, 12.5]), ...walec('drzewo', 0.3, 5, [-21.5, 20.6], [-16, 29], [-30.5, 18], [-10.5, 19.5]),
  ...[[19, 13, 0], [-14, -14, 0.785]].flatMap(([x, z, k]) => [-2.5, 2.5].map((d) => ({ typ: 'slup', x: x + cos(k) * d, z: z - sin(k) * d, r: 0.18, h: 3.7 }))),
];
// Kolce i ogień mają obszar (r), wahadło wisi na słupach ustawionych wzdłuż kat. f: przesunięcie w czasie.
export const PULAPKI = [
  ...[[19, 18.6], [16.5, -17.6], [23.4, -17.2], [-21.3, 25.8], [-14.2, 20.3], [7, 18], [-7, -18], [18, -6], [-18, 6]].map(([x, z]) => ({ typ: 'kolce', x, z, r: 1.3 })),
  ...[[-18, -18], [-23, -18.5], [-18.5, -23], [-27, -13], [-13, -27]].map(([x, z], i) => ({ typ: 'ogien', x, z, r: 1.2, f: i * 1.25 })),
  { typ: 'wahadlo', x: 19, z: 13, kat: 0, r: 2.2, f: 0 }, { typ: 'wahadlo', x: -14, z: -14, kat: 0.785, r: 2.2, f: 1.5 },
  ...[[12, 5], [-12, -5], [-5, 15], [5, -15], [24, 4], [-24, -3], [-4, 27], [4, -27]].map(([x, z]) => ({ typ: 'zapadnia', x, z, r: 1.25 })),
  { typ: 'bagno', x: -20, z: 17.2, r: 2.7 }, { typ: 'bagno', x: -26, z: 13.5, r: 2.5 },
];
// Kąt wahadła w danej chwili.
export const wychylenie = (p, czas) => sin(czas * PULAPKA.wahadlo.tempo + p.f) * PULAPKA.wahadlo.wychyl;
const BAGNA = PULAPKI.filter((p) => p.typ === 'bagno');
export const wBagnie = (o) => !(o.y > 0) && BAGNA.some((b) => hypot(o.x - b.x, o.z - b.z) < b.r);
export function wPulapce(p, o, mar = 0) {
  const x = o.x - p.x, z = o.z - p.z;
  if (p.typ === 'kolce' || p.typ === 'zapadnia') return max(abs(x), abs(z)) < p.r + mar;
  if (p.typ === 'wahadlo') return abs(x * cos(p.kat) - z * sin(p.kat)) < p.r + mar && abs(x * sin(p.kat) + z * cos(p.kat)) < 0.5 + mar;
  return hypot(x, z) < p.r + mar;
}

export const ZAPADNIE = PULAPKI.filter((p) => p.typ === 'zapadnia');
export const zapadniaW = (x, z, mar = 0) => ZAPADNIE.find((p) => wPulapce(p, { x, z }, mar));
// Przesuwa z dołu na najbliższy brzeg.
export function zaBrzeg(p, o, mar) {
  const x = o.x - p.x, z = o.z - p.z, m = p.r + mar; if (max(abs(x), abs(z)) >= m) return;
  if (abs(x) > abs(z)) o.x = p.x + (x < 0 ? -m : m); else o.z = p.z + (z < 0 ? -m : m);
}

// ---------- kolizje ----------
// Siatka co 2 m: pytamy tylko przeszkody z okolicy.
const OCZKO = 2, ILE = Math.ceil((ARENA + 2) / OCZKO) * 2, KRATA = Array.from({ length: ILE * ILE }, () => []), PUSTO = [];
for (const p of PRZESZKODY) { const R = (p.r ?? hypot(p.a, p.b)) + 2.3; for (let i = 0; i < ILE * ILE; i++) if (hypot(((i % ILE) + 0.5 - ILE / 2) * OCZKO - p.x, (floor(i / ILE) + 0.5 - ILE / 2) * OCZKO - p.z) < R + 1.42) KRATA[i].push(p); }
const okolica = (x, z) => KRATA[floor(x / OCZKO + ILE / 2) + ILE * floor(z / OCZKO + ILE / 2)] ?? PUSTO;
// Wektor od najbliższego punktu przeszkody i odległość od jej brzegu (ujemna w środku).
function odBrzegu(p, x, z) {
  const dx = x - p.x, dz = z - p.z; if (p.r) { const d = hypot(dx, dz); return d > 0.001 ? [dx / d, dz / d, d - p.r] : [1, 0, -p.r]; }
  const c = cos(p.kat), s = sin(p.kat), u = dx * c - dz * s, v = dx * s + dz * c, qu = max(-p.a, min(p.a, u)), qv = max(-p.b, min(p.b, v)); let nu = u - qu, nv = v - qv, d = hypot(nu, nv);
  if (d > 0.001) { nu /= d; nv /= d; } else if (p.a - abs(u) < p.b - abs(v)) { nu = u < 0 ? -1 : 1; nv = 0; d = abs(u) - p.a; } else { nu = 0; nv = v < 0 ? -1 : 1; d = abs(v) - p.b; }
  return [nu * c + nv * s, nv * c - nu * s, d];
}
// Wypycha okrąg o promieniu r z przeszkód i do środka areny. Kto jest wyżej niż przeszkoda, przelatuje nad nią.
export function odsun(o, r = o.r, y = o.y ?? 0) {
  for (let i = 0; i < 2; i++) for (const p of okolica(o.x, o.z)) if (y < p.h - 0.1) { const [x, z, d] = odBrzegu(p, o.x, o.z); if (d < r) { o.x += x * (r - d); o.z += z * (r - d); } }
  const d = hypot(o.x, o.z), m = ARENA - r; if (d > m) { o.x *= m / d; o.z *= m / d; }
}
export const przeszkodaW = (x, y, z, mar = 0) => okolica(x, z).some((p) => y < p.h && odBrzegu(p, x, z)[2] < mar);
// Czy między dwiema postaciami stoi coś, co zatrzyma cios, wzrok i podmuch.
export function zaslona(a, b, y = 1.2) { const d = hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.25); for (let i = 1; i < n; i++) if (przeszkodaW(a.x + ((b.x - a.x) * i) / n, y, a.z + ((b.z - a.z) * i) / n)) return true; return false; }

// ---------- droga ----------
// Mapa co metr. 1: ściana z zapasem na szerokość wroga, 2: pułapka, którą ostrożni omijają.
const B = Math.ceil(ARENA) * 2, POLA = B * B, MAPA = new Uint8Array(POLA), SX = (i) => (i % B) + 0.5 - B / 2, SZ = (i) => floor(i / B) + 0.5 - B / 2, nrPola = (x, z) => max(0, min(B - 1, floor(x + B / 2))) + B * max(0, min(B - 1, floor(z + B / 2)));
for (let i = 0; i < POLA; i++) { const q = { x: SX(i), z: SZ(i) }; MAPA[i] = hypot(q.x, q.z) > ARENA - 0.7 || przeszkodaW(q.x, 0, q.z, 0.62) ? 1 : PULAPKI.some((p) => p.typ !== 'bagno' && wPulapce(p, q, 0.5)) ? 2 : 0; }
const SASIEDZI = [[1, 0, 2], [-1, 0, 2], [0, 1, 2], [0, -1, 2], [1, 1, 3], [1, -1, 3], [-1, 1, 3], [-1, -1, 3]];
export function wolnaDroga(a, b, smialy, pocz = 0.7, kon = 1) { const d = hypot(b.x - a.x, b.z - a.z); for (let t = pocz; t < d - kon; t += 0.5) { const m = MAPA[nrPola(a.x + ((b.x - a.x) * t) / d, a.z + ((b.z - a.z) * t) / d)]; if (m === 1 || (m === 2 && !smialy)) return false; } return true; }
// Odległości od gracza po wolnych polach. Kolejka z poprawkami wystarcza przy tak małej mapie.
function policzPole(g, smialy) {
  const dal = new Uint16Array(POLA).fill(65535), kol = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const n = nrPola(g.x + i, g.z + j), q = { x: SX(n), z: SZ(n) }; if (MAPA[n] !== 1 && !zaslona(g, q, 0.5)) { dal[n] = Math.round(hypot(q.x - g.x, q.z - g.z) * 2); kol.push(n); } }
  for (let k = 0; k < kol.length; k++) { const c = kol[k], x = c % B; for (const [dx, dz, ile] of SASIEDZI) {
    if (x + dx < 0 || x + dx >= B) continue; const n = c + dx + dz * B; if (!(n >= 0 && n < POLA) || MAPA[n] === 1 || (MAPA[n] === 2 && !smialy && MAPA[c] !== 2)) continue;
    if (ile === 3 && (MAPA[c + dx] === 1 || MAPA[c + dz * B] === 1)) continue; if (dal[c] + ile < dal[n]) { dal[n] = dal[c] + ile; kol.push(n); } } }
  return dal;
}
const przeszkodaNaLinii = (a, b) => [0.35, 0.7, 1].some((t) => przeszkodaW(a.x + (b.x - a.x) * t, 0, a.z + (b.z - a.z) * t, 0.38));
// Kąt, w którym trzeba iść, żeby dojść do gracza. Pole odświeża się cztery razy na sekundę.
export function kierunek(s, w, smialy) {
  const g = s.gracz, prosto = atan2(g.x - w.x, g.z - w.z); if (wolnaDroga(w, g, smialy)) return prosto;
  const k = (smialy ? 'smiale' : 'ostrozne') + (g.nr ?? 0), p = ((s.pola ??= {})[k] ??= { do: -1 }); if (s.czas >= p.do) { p.dal = policzPole(g, smialy); p.do = s.czas + 0.25; }
  let c = nrPola(w.x, w.z), cel = -1;
  for (let i = 0; i < 6; i++) { let naj = i ? p.dal[c] : 65535, n = -1; // pierwszy krok nie może ścinać rogu, drogę dalej skracamy po prostej
    for (const [dx, dz] of SASIEDZI) { const q = c + dx + dz * B; if (q >= 0 && q < POLA && p.dal[q] < naj && (i || !przeszkodaNaLinii(w, { x: SX(q), z: SZ(q) }))) { naj = p.dal[q]; n = q; } } if (n < 0 || (i > 0 && !wolnaDroga(w, { x: SX(n), z: SZ(n) }, smialy, 0.4, 0))) break; c = cel = n; }
  if (cel < 0) return smialy ? prosto : kierunek(s, w, true); // bezpiecznej drogi nie ma
  return atan2(SX(cel) - w.x, SZ(cel) - w.z);
}
