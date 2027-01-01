// Przypisanie klawiszy i przycisków myszy do akcji. Bez przeglądarki, żeby dało się testować.
// akcja: [opis, pierwszy przycisk, drugi przycisk]
export const AKCJE = {
  przod: ['do przodu', 'KeyW', ''], tyl: ['do tyłu', 'KeyS', ''], lewo: ['w lewo', 'KeyA', ''], prawo: ['w prawo', 'KeyD', ''],
  atak: ['cios; łuk: przytrzymaj i puść', 'KeyJ', 'Mysz0'], mocny: ['mocny cios, łamie tarcze', 'KeyU', 'KeyR'],
  kop: ['kopniak, łamie gardę', 'KeyO', 'KeyC'], rzut: ['rzut trzymaną bronią', 'KeyK', 'Mysz2'],
  blok: ['tarcza (przytrzymaj)', 'KeyI', 'KeyF'], unik: ['unik', 'KeyL', 'Shift'], skok: ['skok', 'Space', ''],
  szal: ['szał, gdy pasek jest pełny', 'KeyP', 'KeyX'], podnies: ['podniesienie lub zamiana broni', 'KeyE', ''],
  bron1: ['broń 1 (też kółko myszy)', 'Digit1', ''], bron2: ['broń 2', 'Digit2', ''], bron3: ['broń 3', 'Digit3', ''],
  kamLewo: ['kamera w lewo', 'ArrowLeft', ''], kamPrawo: ['kamera w prawo', 'ArrowRight', ''], kamGora: ['kamera w górę', 'ArrowUp', ''], kamDol: ['kamera w dół', 'ArrowDown', ''],
  autoKam: ['kamera podąża za wrogiem', 'KeyQ', ''], dzwiek: ['dźwięk', 'KeyM', ''],
};
export const domyslne = () => Object.fromEntries(Object.entries(AKCJE).map(([a, [, x, y]]) => [a, [x, y]]));
// Lewy i prawy Shift oraz Alt to jeden przycisk.
export const kodKlawisza = (e) => e.code.replace(/^(Shift|Alt)(Left|Right)$/, '$1');
// Esc to zawsze pauza, a Ctrl, Windows i F1–F12 należą do przeglądarki: Ctrl+W zamknąłby grę.
export const zajety = (kod) => !kod || /^(Escape|Control|Meta|OS|F\d+$)/.test(kod);
export const akcjaKodu = (mapa, kod) => Object.keys(mapa).find((a) => kod && mapa[a].includes(kod));
// Przycisk ma zawsze jedną akcję: jeśli był zajęty, obie akcje zamieniają się przyciskami.
export function przypisz(mapa, akcja, nr, kod) {
  const m = structuredClone(mapa), inna = akcjaKodu(m, kod), stary = m[akcja][nr];
  if (inna) m[inna][m[inna].indexOf(kod)] = stary;
  m[akcja][nr] = kod; return m;
}
// Zapis z poprzedniej wizyty może być uszkodzony albo ze starszej wersji gry.
export function odczytaj(tekst) {
  let z; try { z = JSON.parse(tekst); } catch { /* uszkodzony zapis */ }
  const d = domyslne(), m = {}, byly = new Set(), wez = (k) => { if (typeof k !== 'string' || zajety(k) || byly.has(k)) return ''; byly.add(k); return k; };
  for (const a in d) if (Array.isArray(z?.[a])) m[a] = [wez(z[a][0]), wez(z[a][1])];
  for (const a in d) m[a] ??= d[a].map(wez);
  return m;
}
const NAZWY = { Mysz0: 'lewy myszy', Mysz1: 'środkowy myszy', Mysz2: 'prawy myszy', Mysz3: 'mysz 4', Mysz4: 'mysz 5', Space: 'spacja', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
// uklad: mapa znaków klawiatury gracza, jeśli przeglądarka ją zna
export const nazwaKodu = (kod, uklad) => NAZWY[kod] ?? uklad?.get(kod)?.toUpperCase() ?? kod.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
