# Arena Rycerza

Średniowieczna gra 3D w przeglądarce: rycerz na arenie, 15 fal wrogów, trzech bossów i korona.

Graj: https://ryszardrecenzje-pixel.github.io/rycerz-3d/

## Uruchomienie u siebie

`npm start`, potem http://127.0.0.1:5190. Testy zasad: `npm test`.

## Pliki

- `dane.js`: wszystkie liczby do balansu, wrogowie, bronie, dary
- `logika.js`: zasady gry bez grafiki
- `gra.js`: sterowanie, kamera, efekty, interfejs
- `grafika.js`: materiały, niebo i pogoda, obraz HDR
- `postac.js`: postacie, fizyka pancerza i tkanin, odcinanie
- `ruch.js`: krzywe ciosów, stawianie stóp, ragdoll, smuga za ostrzem
- `arena.js`, `bronie.js`, `czastki.js`, `dzwiek.js`: arena, broń, cząstki, dźwięk
- `vendor/`: Three.js (licencja MIT)
