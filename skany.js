// Skany prawdziwych materiałów (Poly Haven, CC0). Gra rusza na wzorach z grafika.js, a skany podmieniają je po pobraniu.
import * as THREE from 'three';
const trzy = (n) => ['kolor', 'normalne', 'arm'].map((c) => `${n}_${c}`);
const PLIKI = { niebo: ['niebo'], piasek: ['piasek_kolor', 'piasek_normalne', 'piasek_arm'], mur: ['mur_kolor', 'mur_normalne', 'mur_arm'], drewno: ['drewno_kolor', 'drewno_normalne', 'drewno_arm'], metal: ['metal_kolor', 'metal_normalne', 'metal_arm'], skora: ['skora_normalne', 'skora_arm'], dachowka: trzy('dachowka'), len: ['len_normalne', 'len_arm'], kij: trzy('kij'), miecz: trzy('miecz'), maczuga: trzy('maczuga'), topor: trzy('topor'), beczka: trzy('beczka'), tarcza: trzy('tarcza'), tarczaOkucie: trzy('tarczaOkucie'), drzwi: trzy('drzwi'), cera1: ['cera1_kolor'], cera2: ['cera2_kolor'], cera3: ['cera3_kolor'], twarz: ['twarz_kolor.webp'], long01: ['long01_kolor.webp'] };
const gotowe = {}, czeka = {};
// Wywołuje fn({ kolor, normalne, arm }) od razu albo po pobraniu skanu. arm: R zacienienie, G szorstkość, B metal.
export const gdySkan = (nazwa, fn) => { if (gotowe[nazwa]) fn(gotowe[nazwa]); else if (PLIKI[nazwa]) (czeka[nazwa] ??= []).push(fn); };
// Bryły modeli 3D leżą w jednym pliku: pozycje, normalne, uv i indeksy jedne za drugimi.
async function wczytajBryly() {
  const [opis, dane] = await Promise.all([fetch('./skany/modele.json').then((r) => r.json()), fetch('./skany/modele.bin').then((r) => r.arrayBuffer())]), g = {};
  for (const [n, o] of Object.entries(opis)) { const b = (g[n] = new THREE.BufferGeometry()); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(dane, o.p, o.ile * 3), 3)); b.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(dane, o.n, o.ile * 4), 4, true)); b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(dane, o.u, o.ile * 2), 2)); b.setIndex(new THREE.BufferAttribute(new Uint16Array(dane, o.i, o.ind), 1)); }
  return g;
}
// oszczednie: tekstury, których z bliska nie widać w pełnej ostrości, mają połowę boku, czyli ćwierć pamięci karty.
export function wczytajSkany(rysownik, oszczednie) {
  const MALE = new Set(['drewno', 'metal', 'skora']), lad = (obrot, male) => new THREE.ImageBitmapLoader().setOptions({ imageOrientation: obrot, premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(male ? { resizeWidth: 1024, resizeHeight: 1024, resizeQuality: 'high' } : {}) });
  const bryly = wczytajBryly(), model = new Set(['miecz', 'maczuga', 'topor', 'beczka', 'tarcza', 'tarczaOkucie', 'drzwi']);
  return Promise.all(Object.entries(PLIKI).map(([nazwa, pliki]) => Promise.all(pliki.map((p) => lad(model.has(nazwa) ? 'from-image' : 'flipY', oszczednie && MALE.has(nazwa)).loadAsync(`./skany/${p.includes('.') ? p : p + '.jpg'}`))).then(async (obrazy) => {
    const s = {};
    for (const [i, o] of obrazy.entries()) {
      const co = pliki[i].split(/[_.]/)[1] ?? 'kolor', t = (s[co] = new THREE.Texture(o)); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true;
      if (nazwa === 'niebo') { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else { t.wrapT = THREE.RepeatWrapping; if (co === 'kolor') t.colorSpace = THREE.SRGBColorSpace; }
      rysownik.initTexture(t); o.close(); await new Promise((r) => setTimeout(r, 40)); // po jednej teksturze, żeby gra się nie zacięła
    }
    if (model.has(nazwa)) { s.geo = (await bryly)[nazwa]; s.mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, map: s.kolor, normalMap: s.normalne, roughnessMap: s.arm, metalnessMap: s.arm, aoMap: s.arm, roughness: 1, metalness: 1, normalScale: new THREE.Vector2(1, -1) }); } // uv glTF rośnie w dół, stąd -1
    gotowe[nazwa] = s; for (const fn of czeka[nazwa] ?? []) fn(s); delete czeka[nazwa];
  }).catch((e) => { console.warn('Skan niedostępny, zostaje wzór:', nazwa, e); delete PLIKI[nazwa]; delete czeka[nazwa]; })));
}
