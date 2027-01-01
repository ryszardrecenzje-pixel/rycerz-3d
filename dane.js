// Wszystkie liczby do balansu. Odległości w metrach, czas w sekundach.
export const ARENA = 38;
export const FILARY = Array.from({ length: 6 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 3 + 0.5) * 11.5, z: Math.cos((i * Math.PI) / 3 + 0.5) * 11.5, r: 0.95 }));
export const BRAMY = [0, 1, 2, 3].map((i) => ({ x: Math.sin((i * Math.PI) / 2) * (ARENA - 1), z: Math.cos((i * Math.PI) / 2) * (ARENA - 1) }));

export const RYCERZ = { hp: 100, szybkosc: 5.4, r: 0.45, strzaly: 0, miejsca: 3, unik: { czas: 0.36, predkosc: 12, przerwa: 0.65, koszt: 20 }, kondycja: 100, regeneracja: 36, oddech: 0.8 };
export const FIZYKA = { graw: 17, skok: 6.1, koszt: 9, pikowanie: 2.6, upadek: 5, ranyUpadku: 5, lezenie: 0.95 }; // skok w m/s; upadek szybszy niż 5 m/s boli wroga
// Ruchy walki. Liczby mnożą wartości broni, wykrok jest w metrach, wyrzut to prędkość w górę.
export const RUCHY = {
  prawo:   { anim: 'prawo', wykrok: 0.5 },
  lewo:    { anim: 'lewo', wykrok: 0.5 },
  gora:    { anim: 'gora', rany: 1.25, wykrok: 0.65, czas: 1.1 },
  mlyn:    { anim: 'mlyn', rany: 1.5, luk: 3.2, zamach: 1.5, czas: 1.45, wykrok: 0.3, nazwa: 'Cios z obrotu', koniec: true },
  sztych:  { anim: 'sztych', wykrok: 0.7 },
  mocny:   { anim: 'gora', mocny: true, rany: 2.1, zamach: 1.9, czas: 1.45, odrzut: 1.8, koszt: 1.9, wykrok: 0.8 },
  przeszycie: { anim: 'sztych', mocny: true, rany: 2, zasieg: 0.9, zamach: 1.6, czas: 1.35, odrzut: 2, koszt: 1.5, wykrok: 2.1, nazwa: 'Przeszycie', koniec: true },
  podrzut: { anim: 'podrzut', mocny: true, rany: 1.4, zamach: 1.5, czas: 1.15, odrzut: 0.1, koszt: 1.4, wykrok: 0.6, wyrzut: 7.4, nazwa: 'Podrzut' },
  wir:     { anim: 'mlyn', mocny: true, rany: 1.15, luk: 3.2, zamach: 1.6, czas: 2.3, odrzut: 0.6, koszt: 2, wykrok: 1, razy: 3, nazwa: 'Wir śmierci', koniec: true },
  zryw:    { anim: 'sztych', rany: 1.6, zasieg: 0.5, wykrok: 2, nazwa: 'Cios z uniku' },
  grom:    { anim: 'zeskok', mocny: true, rany: 2, luk: 3.2, zasieg: 0.5, czas: 1.5, odrzut: 2, koszt: 1.5, wyrzut: 4.6, nazwa: 'Grom z nieba', koniec: true },
  kopObrot: { anim: 'kop', rany: 3.2, odrzut: 1.5, wyrzut: 4.2, nazwa: 'Kop z obrotu', koniec: true },
};
// J: cios, U: mocny cios, O: kopniak
export const COMBO = { JU: 'przeszycie', JJU: 'podrzut', JJJU: 'wir', JJO: 'kopObrot', UU: 'mlyn' };
export const CIAG = 0.5; // tyle sekund po ciosie można dołożyć następny
export const BLOK = { parowanie: 0.22, kat: 1.25, koszt: 1.15, odslona: 1.4, premia: 1.6, przelamanie: 0.7 }; // parowanie: tyle sekund od podniesienia tarczy odbija cios
export const KOPNIAK = { rany: 8, zasieg: 1.7, luk: 0.9, zamach: 0.16, czas: 0.44, odrzut: 13, ogluszenie: 0.7, koszt: 14, oMur: 24 };
export const SZAL = { czas: 7, rany: 1.6, tempo: 1.35, leczy: 3, zaRany: 0.16, zaZabicie: 7 };
export const SERIA = { czas: 4, premia: 0.05, max: 20 };
export const BECZKI = { gdzie: [[9.9, 10.6], [10.6, -9.9], [-9.9, -10.6], [-10.6, 9.9], [21.4, 19.6], [23.6, -22.8], [-15.4, -23.6], [-16.6, 19.8]], zasieg: 3.4, rany: 95, graczowi: 30, lont: 0.55, r: 0.42 };
export const CEL_FALI = 15; // po tylu falach zdobywasz koronę, potem grasz o rekord

// luk: połowa kąta ciosu; zamach: czas do trafienia; czas: cały cios
export const BRONIE = {
  piesc:   { nazwa: 'Pięści',  rany: 9,  zasieg: 1.5, luk: 0.8, zamach: 0.12, czas: 0.38, koszt: 5, odrzut: 3,  ogluszenie: 0.2 },
  miecz:   { nazwa: 'Miecz',   rany: 24, zasieg: 2.4, luk: 1.2, zamach: 0.15, czas: 0.46, koszt: 10, odrzut: 3,  ogluszenie: 0.25, rzut: 60, tnie: true },
  wlocznia: { nazwa: 'Włócznia', rany: 29, zasieg: 3.4, luk: 0.42, zamach: 0.2, czas: 0.56, koszt: 11, odrzut: 5, ogluszenie: 0.3, rzut: 105 },
  topor:   { nazwa: 'Topór',   rany: 45, zasieg: 2.7, luk: 1.5, zamach: 0.34, czas: 0.88, koszt: 18, odrzut: 6, ogluszenie: 0.5, rzut: 90, tnie: true },
  maczuga: { nazwa: 'Maczuga', rany: 52, zasieg: 2.3, luk: 0.95, zamach: 0.36, czas: 0.9, koszt: 18, odrzut: 10, ogluszenie: 0.9, rzut: 85 },
  luk:     { nazwa: 'Łuk',     rany: 62, naciag: 0.8, predkosc: 44, rzut: 18 },
};
export const RZUT = { zamach: 0.16, czas: 0.45, predkosc: 23, grawitacja: 13 };
// Włócznia leci grotem do przodu; grot: odległość od dłoni do ostrza, przebija: ile prędkości zostaje po zabiciu wroga.
export const OSZCZEP = { zamach: 0.42, czas: 0.85, predkosc: 29, grawitacja: 9, wykrok: 0.8, grot: 1.75, przebija: 0.5 };
export const GRAWITACJA_STRZALY = 7;
export const GLOWA = 2; // mnożnik za trafienie w głowę pociskiem

export const WROGOWIE = {
  piechur: { nazwa: 'Piechur',      hp: 60,  rany: 13, szyb: 3.5, r: 0.45, wys: 1.8, zasieg: 2,   zamach: 0.5,  przerwa: 1.1, bron: 'miecz',   punkty: 10 },
  lucznik: { nazwa: 'Łucznik',      hp: 42,  rany: 11, szyb: 3,   r: 0.42, wys: 1.8, zasieg: 15,  zamach: 0.9,  przerwa: 1.8, bron: 'luk',     punkty: 15 },
  osilek:  { nazwa: 'Osiłek',       hp: 170, rany: 28, szyb: 2.5, r: 0.6,  wys: 2.1, zasieg: 2.4, zamach: 0.8,  przerwa: 1.5, bron: 'maczuga', punkty: 30, twardy: true, grozne: 0.35 },
  tarczownik: { nazwa: 'Tarczownik', hp: 75, rany: 14, szyb: 3.1, r: 0.48, wys: 1.84, zasieg: 2, zamach: 0.55, przerwa: 1.3, bron: 'miecz', punkty: 20, tarcza: true },
  wlocznik: { nazwa: 'Włócznik',    hp: 58,  rany: 15, szyb: 3.4, r: 0.44, wys: 1.82, zasieg: 3.3, zamach: 0.6, przerwa: 1.4, bron: 'wlocznia', punkty: 18 },
  berserk: { nazwa: 'Berserker',    hp: 85,  rany: 12, szyb: 4.7, r: 0.48, wys: 1.88, zasieg: 2,   zamach: 0.36, przerwa: 1,  bron: 'topor',   punkty: 25, ciosow: 2, skok: true },
  czarny:  { nazwa: 'Czarny Rycerz', hp: 620, rany: 30, szyb: 3.8, r: 0.65, wys: 2.3, zasieg: 2.8, zamach: 0.55, przerwa: 1,   bron: 'miecz',   punkty: 200, twardy: true, boss: true, ciosow: 2, grozne: 0.25 },
  kat:     { nazwa: 'Kat z Popielnej', hp: 950, rany: 40, szyb: 3.3, r: 0.72, wys: 2.45, zasieg: 3.1, zamach: 0.75, przerwa: 1.1, bron: 'topor', punkty: 350, twardy: true, boss: true, grozne: 0.45 },
  krol:    { nazwa: 'Król Popiołów', hp: 1250, rany: 34, szyb: 4.2, r: 0.66, wys: 2.35, zasieg: 2.9, zamach: 0.45, przerwa: 0.8, bron: 'miecz', punkty: 600, twardy: true, boss: true, ciosow: 3, grozne: 0.3 },
};
// Sposób walki wrogów: prędkości to wielokrotność szybkości wroga, szanse 0..1, czasy w sekundach.
export const WALKA = { rozped: 9, doskok: 1.2, odKiedy: 0.45, krazenie: 0.42, odstep: 1, czekaj: 4.3, riposta: 0.3, krokWTyl: 0.5, czasKroku: 0.4, uskok: 0.2, czasUskoku: 0.28, predkoscUskoku: 1.9 };
// Pułapki ranią każdego. wrog: obrażenia zadawane wrogom, boss dostaje ulamekBossa z nich.
export const PULAPKA = { ulamekBossa: 0.35, kolce: { gracz: 20, wrog: 60, zwloka: 0.55, czas: 0.9, odnowa: 1.8 }, ogien: { gracz: 9, wrog: 24, okres: 6, czas: 1.5, ostrzega: 0.9, co: 0.4 }, wahadlo: { gracz: 30, wrog: 95, tempo: 2.1, wychyl: 1.1, ramie: 2.5, odrzut: 11 }, bagno: 0.5,
  zapadnia: { gracz: 24, wrog: 170, zwloka: 0.55, czas: 2.2, odnowa: 2.5, gleb: 2.6, lezy: 0.6, wspina: 1.1 } }; // gleb: głębokość dołu; lezy i wspina: ile trwa leżenie na dnie i wychodzenie
export const SZARZA = { co: 6, zapowiedz: 0.8, czas: 0.9, predkosc: 14 };
export const SKOK = { zapowiedz: 0.4, czas: 0.32, predkosc: 13 };
export const GARDA = 3; // tyle lekkich ciosów wytrzymuje tarcza wroga; mocny cios i kopniak łamią ją od razu
// Miecz (cięty lub rzucony) może odciąć rękę osłabionemu wrogowi; śmiertelne cięcie zawsze coś odcina.
export const CIECIE = { ponizej: 0.6, szansa: 0.45, krwawienie: 6, rany: 0.4, zasieg: 1.5 };
export const ASYSTA = { kat: 0.16, zasieg: 9 }; // o ile radianów celownik może minąć wroga
export const FALA = { przerwa: 11, naraz: 9, coBoss: 5, hp: 0.08, rany: 0.05, leczenie: 20 };
// Gra we dwoje: więcej wrogów, twardsi bossowie; poległego podnosi się, stojąc obok niego.
export const RAZEM = { wrogow: 1.5, hpBossa: 1.6, zasieg: 1.8, czas: 3, wstaje: 0.4 };
export const LUPY = { bron: 0.35, mikstura: 0.14, leczy: 30, strzaly: 4, limitBroni: 10 };

const BOSSOWIE = ['czarny', 'kat', 'krol'];
export function skladFali(n, osob = 1) {
  const l = [], ile = Math.round((3 + Math.floor(n * 1.6)) * (osob > 1 ? RAZEM.wrogow : 1));
  for (let i = 0; i < ile; i++) l.push(n >= 4 && i % 5 === 4 ? 'osilek' : n >= 2 && i % 3 === 2 ? 'lucznik' : n >= 3 && i % 4 === 1 ? 'tarczownik' : n >= 5 && i % 4 === 3 ? 'wlocznik' : n >= 6 && i % 6 === 0 ? 'berserk' : 'piechur');
  if (n % FALA.coBoss === 0) { const k = n / FALA.coBoss; l.splice(2, 0, BOSSOWIE[(k - 1) % 3]); if (k > 3) l.push(BOSSOWIE[k % 3]); }
  return l;
}
export const bossFali = (n) => (n % FALA.coBoss ? null : WROGOWIE[BOSSOWIE[(n / FALA.coBoss - 1) % 3]].nazwa);
// Pora dnia i pogoda zmieniają się co dwie fale.
export const pogodaFali = (n) => ['zachod', 'noc', 'burza', 'swit'][Math.floor(Math.max(0, n - 1) / 2) % 4];

// Po każdej fali gracz wybiera jeden z trzech darów. Wszystkie się sumują.
export const DARY = {
  sila:      { nazwa: 'Siła olbrzyma',     opis: '+18% obrażeń wszystkich ciosów',        daj: (g) => { g.mod.rany += 0.18; } },
  zdrowie:   { nazwa: 'Serce dębu',        opis: '+25 maksymalnego życia i pełne leczenie', daj: (g) => { g.hpMax += 25; g.hp = g.hpMax; } },
  kondycja:  { nazwa: 'Płuca konia',       opis: '+25 kondycji, szybszy oddech',           daj: (g) => { g.kondMax += 25; g.mod.oddech += 0.2; } },
  krew:      { nazwa: 'Krwawa przysięga',  opis: 'Zabicie wroga leczy 5 życia',            daj: (g) => { g.mod.kradziez += 5; } },
  krytyk:    { nazwa: 'Oko sokoła',        opis: '+12% szans na podwójne obrażenia',       daj: (g) => { g.mod.krytyk += 0.12; } },
  pancerz:   { nazwa: 'Hartowana stal',    opis: 'Otrzymujesz o 12% mniej obrażeń',        daj: (g) => { g.mod.pancerz *= 0.88; } },
  tempo:     { nazwa: 'Szybkie dłonie',    opis: 'Ciosy szybsze o 12%',                    daj: (g) => { g.mod.tempo += 0.12; } },
  parowanie: { nazwa: 'Mistrz tarczy',     opis: 'Dłuższe okno parowania, tańszy blok',    daj: (g) => { g.mod.parowanie += 0.07; g.mod.blok *= 0.75; } },
  kolczan:   { nazwa: 'Pełny kołczan',     opis: '+15 strzał, strzały i rzuty +25%',       daj: (g) => { g.strzaly += 15; g.mod.pociski += 0.25; } },
  szal:      { nazwa: 'Gniew przodków',    opis: 'Szał ładuje się o 35% szybciej',         daj: (g) => { g.mod.szal += 0.35; } },
};
