# Arena Rycerza

Średniowieczna gra 3D w przeglądarce: rycerz na arenie, 15 fal wrogów, trzech bossów i korona.

Graj: https://ryszardrecenzje-pixel.github.io/rycerz-3d/

## Uruchomienie u siebie

`npm start`, potem http://127.0.0.1:5190. Testy zasad: `npm test`.

## Pliki

- `dane.js`: wszystkie liczby do balansu, wrogowie, bronie, dary
- `logika.js`: zasady gry bez grafiki
- `gra.js`: sterowanie, kamera, efekty, interfejs
- `swiat.js`: plan areny, przeszkody, pułapki, kolizje i szukanie drogi; `dekoracje.js`: ich wygląd
- `siec.js`: gra ze znajomym przez kod zaproszenia (Firebase tylko do zapoznania, potem WebRTC); `pakiet.js`: wiadomości i przewidywanie ruchu gościa
- `klawisze.js`: przypisanie przycisków do akcji, zmieniane przez gracza w menu
- `grafika.js`: materiały, niebo i pogoda, obraz HDR
- `postac.js`: postacie, fizyka pancerza i tkanin, odcinanie
- `ruch.js`: krzywe ciosów, stawianie stóp, ragdoll, smuga za ostrzem
- `arena.js`, `bronie.js`, `czastki.js`, `dzwiek.js`: arena, broń, cząstki, dźwięk
- `skany.js`, `skany/`: skany materiałów i nieba z [Poly Haven](https://polyhaven.com) (CC0): medieval_blocks_02, dry_ground_01, medieval_wood, rusty_metal_02, brown_leather, kloofendal_48d_partly_cloudy_puresky, clay_roof_tiles_02, rough_linen, wood_table_001; modele 3D (w `modele.bin`): antique_estoc, ornate_medieval_mace, wooden_axe, kite_shield, wine_barrel_01, large_castle_door
- `ludzie.js`, `modele/`, `skany/cera*`, `skany/twarz*`, `skany/long01*`: ciała, skóry, oczy i włosy z [MakeHuman](https://www.makehumancommunity.org) (CC0), przygotowane skryptem `narzedzia/piecz.mjs`
- `vendor/`: Three.js (licencja MIT)
