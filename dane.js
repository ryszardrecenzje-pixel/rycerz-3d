// Wszystkie liczby do balansu. Odległości w metrach, czas w sekundach.
export const ARENA = 22;
export const FILARY = Array.from({ length: 6 }, (_, i) => ({ x: Math.sin((i * Math.PI) / 3 + 0.5) * 11.5, z: Math.cos((i * Math.PI) / 3 + 0.5) * 11.5, r: 0.95 }));
export const BRAMY = [0, 1, 2, 3].map((i) => ({ x: Math.sin((i * Math.PI) / 2) * (ARENA - 1), z: Math.cos((i * Math.PI) / 2) * (ARENA - 1) }));

export const RYCERZ = { hp: 100, szybkosc: 5.4, r: 0.45, strzaly: 0, miejsca: 3, unik: { czas: 0.36, predkosc: 12, przerwa: 0.9 } };
export const CEL_FALI = 15; // po tylu falach zdobywasz koronę, potem grasz o rekord

// luk: połowa kąta ciosu; zamach: czas do trafienia; czas: cały cios
export const BRONIE = {
  piesc:   { nazwa: 'Pięści',  rany: 9,  zasieg: 1.5, luk: 0.8, zamach: 0.12, czas: 0.38, odrzut: 3,  ogluszenie: 0.2 },
  miecz:   { nazwa: 'Miecz',   rany: 27, zasieg: 2.4, luk: 1.2, zamach: 0.15, czas: 0.46, odrzut: 3,  ogluszenie: 0.25, rzut: 60 },
  maczuga: { nazwa: 'Maczuga', rany: 58, zasieg: 2.3, luk: 0.95, zamach: 0.36, czas: 0.9, odrzut: 10, ogluszenie: 0.9, rzut: 85 },
  luk:     { nazwa: 'Łuk',     rany: 62, naciag: 0.8, predkosc: 44, rzut: 18 },
};
export const RZUT = { zamach: 0.16, czas: 0.45, predkosc: 23, grawitacja: 13 };
export const GRAWITACJA_STRZALY = 7;
export const GLOWA = 2; // mnożnik za trafienie w głowę pociskiem

export const WROGOWIE = {
  piechur: { nazwa: 'Piechur',      hp: 60,  rany: 13, szyb: 3.5, r: 0.45, wys: 1.8, zasieg: 2,   zamach: 0.5,  przerwa: 1.1, bron: 'miecz',   punkty: 10 },
  lucznik: { nazwa: 'Łucznik',      hp: 42,  rany: 11, szyb: 3,   r: 0.42, wys: 1.8, zasieg: 15,  zamach: 0.9,  przerwa: 1.8, bron: 'luk',     punkty: 15 },
  osilek:  { nazwa: 'Osiłek',       hp: 170, rany: 28, szyb: 2.5, r: 0.6,  wys: 2.1, zasieg: 2.4, zamach: 0.8,  przerwa: 1.5, bron: 'maczuga', punkty: 30, twardy: true },
  czarny:  { nazwa: 'Czarny Rycerz', hp: 620, rany: 30, szyb: 3.8, r: 0.65, wys: 2.3, zasieg: 2.8, zamach: 0.55, przerwa: 1,   bron: 'miecz',   punkty: 200, twardy: true, boss: true },
};
export const SZARZA = { co: 6, zapowiedz: 0.8, czas: 0.9, predkosc: 14 };
// Miecz (cięty lub rzucony) może odciąć rękę osłabionemu wrogowi; śmiertelne cięcie zawsze coś odcina.
export const CIECIE = { ponizej: 0.6, szansa: 0.45, krwawienie: 6, rany: 0.4, zasieg: 1.5 };
export const ASYSTA = { kat: 0.16, zasieg: 9 }; // o ile radianów celownik może minąć wroga
export const FALA = { przerwa: 7, naraz: 9, coBoss: 5, hp: 0.07, rany: 0.045, leczenie: 25 };
export const LUPY = { bron: 0.35, mikstura: 0.14, leczy: 30, strzaly: 4, limitBroni: 10 };

export function skladFali(n) {
  const l = [], ile = 3 + Math.floor(n * 1.6);
  for (let i = 0; i < ile; i++) l.push(n >= 4 && i % 5 === 4 ? 'osilek' : n >= 2 && i % 3 === 2 ? 'lucznik' : 'piechur');
  if (n % FALA.coBoss === 0) for (let i = 0; i < n / FALA.coBoss; i++) l.push('czarny');
  return l;
}
