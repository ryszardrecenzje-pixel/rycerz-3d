// Skany prawdziwych materiałów (Poly Haven, CC0). Gra rusza na wzorach z grafika.js, a skany podmieniają je po pobraniu.
import * as THREE from 'three';
const PLIKI = { niebo: ['niebo'], piasek: ['piasek_kolor', 'piasek_normalne', 'piasek_arm'], mur: ['mur_kolor', 'mur_normalne', 'mur_arm'], drewno: ['drewno_kolor', 'drewno_normalne', 'drewno_arm'], metal: ['metal_kolor', 'metal_normalne', 'metal_arm'], skora: ['skora_normalne', 'skora_arm'] };
const gotowe = {}, czeka = {};
// Wywołuje fn({ kolor, normalne, arm }) od razu albo po pobraniu skanu. arm: R zacienienie, G szorstkość, B metal.
export const gdySkan = (nazwa, fn) => { if (gotowe[nazwa]) fn(gotowe[nazwa]); else (czeka[nazwa] ??= []).push(fn); };
export function wczytajSkany(rysownik) {
  const lad = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  for (const [nazwa, pliki] of Object.entries(PLIKI)) Promise.all(pliki.map((p) => lad.loadAsync(`./skany/${p}.jpg`))).then(async (obrazy) => {
    const s = {};
    for (const [i, o] of obrazy.entries()) {
      const co = pliki[i].split('_')[1] ?? 'kolor', t = (s[co] = new THREE.Texture(o)); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
      if (nazwa === 'niebo') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else { t.wrapT = THREE.RepeatWrapping; if (co === 'kolor') t.colorSpace = THREE.SRGBColorSpace; }
      rysownik.initTexture(t); await new Promise((r) => setTimeout(r, 40)); // po jednej teksturze, żeby gra się nie zacięła
    }
    gotowe[nazwa] = s; for (const fn of czeka[nazwa] ?? []) fn(s); delete czeka[nazwa];
  }).catch((e) => console.warn('Skan niedostępny, zostaje wzór:', nazwa, e));
}
