// Grafika: materiały pieczone na karcie, niebo i pogoda, obraz HDR z bloomem, cieniowaniem kontaktowym i smugami słońca.
import * as THREE from 'three';
import { gdySkan } from './skany.js';
const SZUM = `
  float los2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float szum(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(los2(i), los2(i+vec2(1,0)), f.x), mix(los2(i+vec2(0,1)), los2(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++) { s += a * szum(p); p = mat2(1.6,1.2,-1.2,1.6) * p; a *= .5; } return s; }
  float fbm3(vec2 p){ return szum(p) * .57 + szum(p * 2.1 + 4.) * .29 + szum(p * 4.3 + 9.) * .14; }
  // Szum, który powtarza się co 'o', żeby kafelki nie miały szwów.
  float losO(vec2 p, float o){ return los2(mod(p, o)); }
  float szumO(vec2 p, float o){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(losO(i,o), losO(i+vec2(1,0),o), f.x), mix(losO(i+vec2(0,1),o), losO(i+vec2(1,1),o), f.x), f.y); }
  float fbmO(vec2 u, float o){ float a = .5, s = 0.; for (int i = 0; i < 7; i++) { s += a * szumO(u * o, o); o *= 2.; a *= .5; } return s; }`;
export const SZUM_GLSL = SZUM;
const pelny = new THREE.PlaneGeometry(2, 2), kamP = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
class Przebieg {
  constructor(fs, uniforms, reszta = {}) { this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, ...reszta }); this.sc = new THREE.Scene(); const m = new THREE.Mesh(pelny, this.mat); m.frustumCulled = false; this.sc.add(m); this.u = uniforms; }
  rysuj(r, cel) { r.setRenderTarget(cel); r.render(this.sc, kamP); }
}

// ---------- materiały ----------
// Każdy wzór liczy wysokość h, kolor k, szorstkość s; z wysokości powstaje mapa normalnych i zacienienie szczelin.
const WZORY = {
  piasek: `float w(vec2 u){ float a = fbmO(u, 5.), f = sin((u.y * 11. + fbmO(u + .3, 3.) * 2.6) * 6.2832); return a * .75 + f * .035 * smoothstep(.45, .62, fbmO(u + .7, 3.)) + szumO(u * 380., 380.) * .05 + pow(szumO(u * 90., 90.), 9.) * .16; }
    vec4 k(vec2 u, float h){ vec3 c = mix(vec3(.31,.235,.155), vec3(.58,.475,.34), smoothstep(.2, .62, h)); c *= .82 + .36 * szumO(u * 420., 420.); c = mix(c, vec3(.3,.25,.2), smoothstep(.72, .9, szumO(u * 90., 90.)) * .7); return vec4(c, .93); }`,
  mur: `vec4 ceg(vec2 u){ float rz = floor(u.y * 8.); vec2 p = vec2(u.x * 4. + mod(rz, 2.) * .5, u.y * 8.); vec2 i = vec2(mod(floor(p.x), 4.), rz), f = fract(p); f += (vec2(szumO(u * 24., 24.), szumO(u * 24. + 9., 24.)) - .5) * vec2(.07, .12); vec2 d = min(f, 1. - f) * vec2(1.9, 1.); float r = min(d.x, d.y); return vec4(smoothstep(.02, .16, r), los2(i + 3.), los2(i + 17.), r); }
    float w(vec2 u){ vec4 c = ceg(u); float n = fbmO(u, 8.); return c.x * (.52 + c.y * .2) + n * .32 + (1. - c.x) * szumO(u * 200., 200.) * .05 - smoothstep(.62, .75, fbmO(u + .4, 12.)) * .16 * c.x; }
    vec4 k(vec2 u, float h){ vec4 c = ceg(u); vec3 b = mix(mix(vec3(.31,.27,.22), vec3(.47,.42,.34), c.y), vec3(.36,.34,.33), c.z * .6); b *= .65 + .7 * fbmO(u + .2, 16.); vec3 z = vec3(.17,.145,.115) * (.7 + .6 * szumO(u * 160., 160.)); vec3 o = mix(z, b, c.x); o = mix(o, vec3(.13,.17,.07), smoothstep(.56, .74, fbmO(u + .6, 5.)) * (.35 + .5 * (1. - c.x))); return vec4(o, .88 - .12 * c.y); }`,
  drewno: `float des(vec2 u){ float x = fract(u.x * 5.); return smoothstep(0., .035, min(x, 1. - x)); }
    float w(vec2 u){ float i = floor(u.x * 5.), g = fbmO(vec2(u.x, u.y * .12 + los2(vec2(i, 2.)) ) + vec2(0., i * .17), 24.); return des(u) * .6 + abs(sin(g * 34. + szumO(u * 8., 8.) * 2.)) * .13 + szumO(vec2(u.x * 220., u.y * 10.), 220.) * .12; }
    vec4 k(vec2 u, float h){ float i = floor(u.x * 5.); vec3 c = mix(vec3(.12,.066,.033), vec3(.36,.215,.115), smoothstep(.45, .85, h)); c *= .7 + .55 * los2(vec2(i, 5.)); return vec4(c * (.3 + .7 * des(u)), .78); }`,
  dachowka: `vec3 lus(vec2 u){ float rz = floor(u.y * 12.); vec2 p = vec2(u.x * 10. + mod(rz, 2.) * .5, u.y * 12.); vec2 f = fract(p); float x = f.x - .5; return vec3(smoothstep(.0, .12, f.y - .28 * (1. - sqrt(max(0., 1. - 4. * x * x)))) * (1. - f.y * .75), los2(vec2(mod(floor(p.x), 10.), rz)), f.y); }
    float w(vec2 u){ vec3 l = lus(u); return l.x * .8 + fbmO(u, 16.) * .2; }
    vec4 k(vec2 u, float h){ vec3 l = lus(u); vec3 c = mix(vec3(.24,.075,.045), vec3(.4,.15,.085), l.y) * (.35 + .8 * l.x) * (.6 + .8 * fbmO(u, 10.)); return vec4(mix(c, vec3(.1,.12,.05), smoothstep(.55, .75, fbmO(u + .5, 6.)) * .6), .85); }`,
};
export function upiecz(rysownik, nazwa, n = 2048, sila = 3) {
  const cele = ['k', 'n', 's'].map((t) => { const c = new THREE.WebGLRenderTarget(n, n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, colorSpace: t === 'k' ? THREE.SRGBColorSpace : THREE.NoColorSpace }); c.texture.wrapS = c.texture.wrapT = THREE.RepeatWrapping; c.texture.anisotropy = 16; return c; });
  const wspolne = `precision highp float; varying vec2 u; uniform float e; uniform float sila; ${SZUM} ${WZORY[nazwa]}`, un = () => ({ e: { value: 1 / n }, sila: { value: sila } });
  const sRGB = 'vec3 sR(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1./2.4)) - .055, step(.0031308, c)); }';
  // Szczeliny są ciemniejsze: porównanie wysokości z otoczeniem.
  new Przebieg(`${wspolne} void main(){ float h = w(u); vec4 c = k(u, h); float o = 0.; for (int i = 0; i < 8; i++) { float a = float(i) * .785; o += max(0., w(fract(u + vec2(cos(a), sin(a)) * e * 9.)) - h); } gl_FragColor = vec4(c.rgb * clamp(1. - o * .55, .25, 1.), 1.); }`, un()).rysuj(rysownik, cele[0]);
  new Przebieg(`${wspolne} void main(){ float x = w(fract(u + vec2(e, 0.))) - w(fract(u - vec2(e, 0.))), y = w(fract(u + vec2(0., e))) - w(fract(u - vec2(0., e))); vec3 q = normalize(vec3(-x * sila * 24., -y * sila * 24., 1.)); gl_FragColor = vec4(q * .5 + .5, 1.); }`, un()).rysuj(rysownik, cele[1]);
  new Przebieg(`${wspolne} void main(){ float h = w(u); gl_FragColor = vec4(1., k(u, h).a * (.86 + .28 * szumO(u * 60., 60.)), 0., 1.); }`, un()).rysuj(rysownik, cele[2]);
  rysownik.setRenderTarget(null);
  return { k: cele[0].texture, n: cele[1].texture, s: cele[2].texture, zwolnij: () => cele.forEach((c) => c.dispose()) };
}
export const MOKRO = { value: 0 };
// Powtarzanie i rozmaitość: skala UV w shaderze, plamy w skali świata, a w deszczu mokre kałuże.
export function material(t, px, py, o = {}) {
  const { grunt, doly, skan, barwa = [1, 1, 1], ...reszta } = o, kol = { value: new THREE.Vector3(1, 1, 1) }, wzor = { pK: { value: t.k }, pN: { value: t.n } }, m = new THREE.MeshStandardMaterial({ map: t.k, normalMap: t.n, roughnessMap: t.s, ...reszta }), skala = { value: new THREE.Vector2(px, py) };
  // Skan zastępuje wzór; na gruncie wzór piasku zostaje i przysypuje spękaną ziemię.
  if (skan) gdySkan(skan, (q) => { m.map = q.kolor; m.normalMap = q.normalne; m.roughnessMap = q.arm; kol.value.set(...barwa); });
  m.onBeforeCompile = (s) => {
    s.uniforms.barwa = kol; if (doly) s.uniforms.doly = { value: doly.map((p) => new THREE.Vector3(p.x, p.z, p.r)) }; if (grunt) Object.assign(s.uniforms, wzor);
    s.uniforms.skala = skala; s.uniforms.mokro = MOKRO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 skala; varying vec3 vSw;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv *= skala; vNormalMapUv *= skala; vRoughnessMapUv *= skala;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 sw4 = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        sw4 = instanceMatrix * sw4;
      #endif
      vSw = (modelMatrix * sw4).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float mokro; uniform vec3 barwa; varying vec3 vSw; float kaluza, nawiane; ${grunt ? 'uniform sampler2D pK, pN;' : ''} ${doly ? `uniform vec3 doly[${doly.length}];` : ''} ${SZUM}`)
      .replace('#include <map_fragment>', `${doly ? `for (int i = 0; i < ${doly.length}; i++) { vec2 wd = abs(vSw.xz - doly[i].xy); if (max(wd.x, wd.y) < doly[i].z) discard; }` : ''}
        #include <map_fragment>
        diffuseColor.rgb *= barwa;
        ${grunt ? `vec4 drugi = texture2D(map, mat2(.8,.6,-.6,.8) * vMapUv * .37 + .31); diffuseColor.rgb = mix(diffuseColor.rgb, drugi.rgb * barwa, smoothstep(.35, .65, szum(vSw.xz * .35)) * .35); nawiane = smoothstep(.36, .58, fbm3(vSw.xz * .33 + 11.) + (szum(vSw.xz * 6.) - .5) * .12) * .8 + .2; diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(pK, vMapUv).rgb, nawiane);
        float rr = length(vSw.xz), udep = fbm3(vSw.xz * .28 + 3.); diffuseColor.rgb *= mix(.72, 1.18, udep) * mix(1., .62, smoothstep(17., 22., rr)); kaluza = 0.; if (mokro > .01) kaluza = mokro * smoothstep(.5, .6, fbm3(vSw.xz * .22 + 7.));` : `diffuseColor.rgb *= .72 + .64 * fbm3(vec2(vSw.x + vSw.z, vSw.y) * .45); diffuseColor.rgb *= mix(.6, 1., smoothstep(-.1, 1.1, vSw.y)); kaluza = 0.;`}
        diffuseColor.rgb *= 1. - mokro * .38 - kaluza * .25;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\ndiffuseColor.rgb *= mix(1., texelRoughness.r, .85); roughnessFactor = mix(roughnessFactor * (1. - mokro * .42), .04, kaluza);')
      .replace('#include <normal_fragment_maps>', (grunt ? THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN = mix(mapN, texture2D(pN, vNormalMapUv).xyz * 2. - 1., nawiane); mapN.xy *= normalScale;') : '#include <normal_fragment_maps>') + '\nif (kaluza > 0.) normal = normalize(mix(normal, normalize(vNormal), kaluza * .96));');
  };
  m.customProgramCacheKey = () => (grunt ? 'grunt' : 'mur'); return m;
}

// ---------- niebo i pogoda ----------
const K = (h) => new THREE.Color(h);
export const POGODY = {
  zachod: { zenit: K('#24477f'), horyzont: K('#f2a869'), chmury: K('#ffc79a'), cien: K('#5b4a63'), pokrycie: 0.52, kolor: K('#ffd3a3'), moc: 5, kier: [-0.62, 0.36, 0.5], pole: K('#8fa6d8'), ziemia: K('#7a5434'), polMoc: 0.55, mgla: K('#d79a6a'), gestosc: 0.0042, eksp: 1, smugi: 0.85, deszcz: 0, gwiazdy: 0, ognie: 1, odb: 0.75, mokro: 0 },
  noc:    { zenit: K('#050b1c'), horyzont: K('#1c2f57'), chmury: K('#33466f'), cien: K('#0a1022'), pokrycie: 0.4, kolor: K('#9fbcff'), moc: 1.7, kier: [0.45, 0.62, 0.42], pole: K('#4a68ad'), ziemia: K('#1c1a24'), polMoc: 1, mgla: K('#16223f'), gestosc: 0.007, eksp: 1.4, smugi: 0.4, deszcz: 0, gwiazdy: 1, ognie: 1.9, odb: 0.9, mokro: 0 },
  burza:  { zenit: K('#20262f'), horyzont: K('#66727f'), chmury: K('#7f8a96'), cien: K('#1b2028'), pokrycie: 0.86, kolor: K('#c5d4e6'), moc: 1.5, kier: [-0.4, 0.7, 0.35], pole: K('#8fa3bb'), ziemia: K('#3a332c'), polMoc: 1.15, mgla: K('#59646f'), gestosc: 0.014, eksp: 1.15, smugi: 0, deszcz: 1, gwiazdy: 0, ognie: 1.8, odb: 1, mokro: 1 },
  swit:   { zenit: K('#5c86bd'), horyzont: K('#ffd9b8'), chmury: K('#fff0e2'), cien: K('#8b93ad'), pokrycie: 0.46, kolor: K('#ffe2bd'), moc: 4.4, kier: [0.68, 0.3, 0.42], pole: K('#b6cdf0'), ziemia: K('#8a6b4a'), polMoc: 0.7, mgla: K('#e4c9b4'), gestosc: 0.012, eksp: 0.92, smugi: 1, deszcz: 0, gwiazdy: 0, ognie: 0.8, odb: 0.8, mokro: 0.25 },
};
export class Niebo {
  constructor(rysownik, scena) {
    this.rysownik = rysownik; this.scena = scena; this.pmrem = new THREE.PMREMGenerator(rysownik); this.stan = {}; for (const [k, v] of Object.entries(POGODY.zachod)) this.stan[k] = v.isColor ? v.clone() : Array.isArray(v) ? [...v] : v;
    const u = (this.u = { czas: { value: 0 }, odbicie: { value: 0 }, blysk: { value: 0 }, slonce: { value: new THREE.Vector3() }, tarcza: { value: K('#fff') }, foto: { value: null }, maFoto: { value: 0 } }); gdySkan('niebo', (q) => { u.foto.value = q.kolor; u.maFoto.value = 1; this.odbicia(); }); for (const k of ['zenit', 'horyzont', 'chmury', 'cien']) u[k] = { value: this.stan[k] }; for (const k of ['pokrycie', 'gwiazdy', 'moc']) u[k] = { value: 0 };
    this.kopula = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 k; void main(){ k = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `precision highp float; varying vec3 k; uniform vec3 slonce, tarcza, zenit, horyzont, chmury, cien; uniform float czas, odbicie, pokrycie, gwiazdy, moc, blysk, maFoto; uniform sampler2D foto; ${SZUM}
      void main(){ vec3 d = normalize(k); float h = max(d.y, 0.), o = max(dot(d, slonce), 0.);
        vec3 c = mix(horyzont, zenit, pow(smoothstep(0., .62, h), .62)); c += tarcza * (pow(o, 7.) * .22 + pow(o, 60.) * .5) * min(moc * .3, 1.2);
        if (gwiazdy > .01) { vec2 g = vec2(atan(d.x, d.z) * 90., d.y * 130.); float g1 = los2(floor(g)); vec2 gf = fract(g) - .5; c += gwiazdy * step(.985, g1) * smoothstep(.22, 0., length(gf)) * (.6 + .6 * sin(czas * 3. + g1 * 900.)) * vec3(1.1,1.2,1.5) * smoothstep(.05, .3, h); }
        c += tarcza * smoothstep(.99955, .9998, o) * (gwiazdy > .5 ? 3.5 : 26.) * (1. - pokrycie * .9);
        vec2 p = d.xz / (h + .14) * 1.15 + czas * vec2(.006, .003); float wf = maFoto * (1. - smoothstep(.6, .8, pokrycie)), g, g2;
        // Przy chmurach ze zdjęcia wystarczy drobny szum na brzegach, pełny wzór jest drogi.
        if (wf > .99) { g = fbm3(p * 3.); g2 = g; } else { vec2 q = vec2(fbm(p * 1.3), fbm(p * 1.3 + 5.2)); g = fbm(p + q * 1.15); g2 = fbm(p + q * 1.15 + slonce.xz * .16); }
        float m = smoothstep(1. - pokrycie - .12, 1. - pokrycie + .22, g) * smoothstep(.0, .12, h), sw = clamp(.55 + (g - g2) * 4.2, 0., 1.);
        // Kształt i cieniowanie chmur ze zdjęcia, obróconego tak, żeby jego słońce było tam, gdzie słońce w grze.
        if (wf > .01) { float el = asin(clamp(d.y, 0., 1.)), es = asin(clamp(slonce.y, .05, .99)), e2 = el < es ? el / es * .8378 : .8378 + (el - es) / (1.5708 - es) * .733;
          vec3 z = texture2D(foto, vec2(fract((atan(d.x, d.z) - atan(slonce.x, slonce.z)) / 6.28318 + .5947 + czas * .0002), e2 / 1.5708)).rgb; z = pow(z, vec3(2.2)); float jas = dot(z, vec3(.33));
          float mf = smoothstep(.42, .86, z.r / max(z.b, .001) + (g - .5) * .3) * smoothstep(.0, .14, h); m = mix(m, mf, wf); sw = mix(sw, clamp(smoothstep(.25, .95, jas) + (g - g2) * 1.2, 0., 1.), wf); }
        c = mix(c, mix(cien, chmury * (1. + pow(o, 6.) * 1.4), sw) + blysk * vec3(.9,1.,1.3), m * .93);
        c += blysk * vec3(.25,.3,.42);
        if (odbicie > .5) c = mix(vec3(.05,.04,.032) + horyzont * .1 + vec3(.9,.36,.09) * .5 * pow(max(0., sin(atan(d.x, d.z) * 3. + 1.)), 40.) * step(abs(d.y - .12), .08), c, smoothstep(.18, .34, d.y));
        gl_FragColor = vec4(d.y < -.02 ? mix(horyzont * .3, vec3(.16,.115,.07), .6) : c, 1.); }` })); scena.add(this.kopula); this.kopula.renderOrder = -1;
    this.pol = new THREE.HemisphereLight('#fff', '#000', 1); this.slonce = new THREE.DirectionalLight('#fff', 1); const s = this.slonce; s.castShadow = true; s.shadow.mapSize.set(4096, 4096); Object.assign(s.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 120 }); s.shadow.bias = -0.0003; s.shadow.normalBias = 0.025; s.shadow.radius = 2.2; scena.add(this.pol, s, s.target); scena.fog = new THREE.FogExp2('#fff', 0.004); this.cel = null; this.t = 1; this.zastosuj(); this.odbicia();
  }
  ustaw(nazwa) { if (this.nazwa === nazwa) return; this.nazwa = nazwa; this.cel = POGODY[nazwa]; this.start = {}; for (const [k, v] of Object.entries(this.stan)) this.start[k] = v.isColor ? v.clone() : Array.isArray(v) ? [...v] : v; this.t = 0; }
  // Cień obejmuje okolicę gracza. Przesuwa się o całe piksele mapy cieni, inaczej krawędzie by pełzały.
  sledz(x, z) {
    const k = TMP.copy(this.u.slonce.value).normalize(), bok = TMP2.set(0, 1, 0).cross(k).normalize(), gora = TMP3.crossVectors(k, bok), px = 54 / this.slonce.shadow.mapSize.x, p = this.slonce.target.position.set(x, 0, z), zaokr = (o) => { const d = p.dot(o); return Math.round(d / px) * px - d; }, a = zaokr(bok), b = zaokr(gora);
    p.addScaledVector(bok, a).addScaledVector(gora, b); this.slonce.position.copy(p).addScaledVector(k, 60);
  }
  krok(dt) {
    this.u.czas.value += dt; this.u.blysk.value *= Math.exp(-dt * 7);
    if (this.t >= 1 || !this.cel) return;
    const przed = this.t; this.t = Math.min(1, this.t + dt / 6); const e = this.t * this.t * (3 - 2 * this.t);
    for (const [k, v] of Object.entries(this.cel)) if (v.isColor) this.stan[k].lerpColors(this.start[k], v, e); else if (Array.isArray(v)) this.stan[k] = v.map((q, i) => this.start[k][i] + (q - this.start[k][i]) * e); else this.stan[k] = this.start[k] + (v - this.start[k]) * e;
    this.zastosuj(); if (Math.floor(przed * 4) !== Math.floor(this.t * 4) || this.t >= 1) this.odbicia();
  }
  zastosuj() {
    const s = this.stan, u = this.u; for (const k of ['pokrycie', 'gwiazdy', 'moc']) u[k].value = s[k]; u.tarcza.value.copy(s.kolor); u.slonce.value.set(...s.kier).normalize();
    this.slonce.color.copy(s.kolor); this.slonce.intensity = s.moc; this.pol.color.copy(s.pole); this.pol.groundColor.copy(s.ziemia); this.pol.intensity = s.polMoc; this.scena.fog.color.copy(s.mgla); this.scena.fog.density = s.gestosc; this.scena.environmentIntensity = s.odb;
  }
  odbicia() { const sc = new THREE.Scene(); this.kopula.removeFromParent(); sc.add(this.kopula); this.u.odbicie.value = 1; const n = this.pmrem.fromScene(sc, 0.01, 1, 1000); this.u.odbicie.value = 0; this.scena.add(this.kopula); this.odb?.dispose(); this.odb = n; this.scena.environment = n.texture; }
}

// ---------- obraz końcowy ----------
export class Obraz {
  constructor(rysownik) {
    this.r = rysownik; const H = { type: THREE.HalfFloatType };
    this.sc = new THREE.WebGLRenderTarget(4, 4, { ...H, samples: 4 }); this.sc.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4)); this.bl = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(4, 4, H)); this.bg = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, H)); this.sm = new THREE.WebGLRenderTarget(4, 4, H);
    const V = (v) => ({ value: v }), tk = 'precision highp float; varying vec2 u; ';
    this.pAO = new Przebieg(`${tk} uniform highp sampler2D gl; uniform mat4 P, I; uniform vec2 px; ${SZUM}
      vec3 poz(vec2 q){ vec4 v = I * vec4(q * 2. - 1., texture2D(gl, q).r * 2. - 1., 1.); return v.xyz / v.w; }
      void main(){ vec3 p = poz(u); if (p.z < -70.) { gl_FragColor = vec4(1.); return; }
        vec3 a = poz(u + vec2(px.x, 0.)) - p, b = p - poz(u - vec2(px.x, 0.)), c = poz(u + vec2(0., px.y)) - p, d = p - poz(u - vec2(0., px.y));
        vec3 n = normalize(cross(abs(a.z) < abs(b.z) ? a : b, abs(c.z) < abs(d.z) ? c : d)); float o = 0., f = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
        float R = .55, sk = R * P[1][1] * .5 / -p.z; sk = min(sk, .16);
        for (int i = 0; i < 14; i++) { float t = (float(i) + .5) / 14., k = float(i) * 2.39996 + f; vec3 v = poz(u + vec2(cos(k) * px.x / px.y, sin(k)) * sk * t) - p; float l = length(v); o += max(0., dot(v / (l + 1e-4), n) - .08) * smoothstep(R * 1.6, 0., l); }
        gl_FragColor = vec4(vec3(clamp(1. - o / 14. * 2.6, 0., 1.)), 1.); }`, { gl: V(this.sc.depthTexture), P: V(new THREE.Matrix4()), I: V(new THREE.Matrix4()), px: V(new THREE.Vector2()) });
    this.pRoz = new Przebieg(`${tk} uniform sampler2D t; uniform highp sampler2D gl; uniform vec2 k; uniform float bl, da; float z(vec2 q){ float d = texture2D(gl, q).r; return bl * da / (da - d * (da - bl)); }
      void main(){ float z0 = z(u), s = 0., w = 0.; for (int i = -3; i <= 3; i++) { vec2 q = u + k * float(i); float g = exp(-abs(z(q) - z0) * 9. / (1. + z0 * .15)) ; s += texture2D(t, q).r * g; w += g; } gl_FragColor = vec4(vec3(s / w), 1.); }`, { t: V(null), gl: V(this.sc.depthTexture), k: V(new THREE.Vector2()), bl: V(0.1), da: V(1000) });
    this.pDol = new Przebieg(`${tk} uniform sampler2D t; uniform vec2 px; uniform float prog; vec3 q(float x, float y){ vec3 c = min(texture2D(t, u + vec2(x, y) * px).rgb, vec3(24.)); return prog > 0. ? c * smoothstep(prog, prog * 2.2, max(c.r, max(c.g, c.b))) : c; }
      void main(){ gl_FragColor = vec4(q(0.,0.) * .25 + (q(-1.,-1.) + q(1.,-1.) + q(-1.,1.) + q(1.,1.)) * .125 + (q(-2.,0.) + q(2.,0.) + q(0.,-2.) + q(0.,2.)) * .0625, 1.); }`, { t: V(null), px: V(new THREE.Vector2()), prog: V(0) });
    this.pGora = new Przebieg(`${tk} uniform sampler2D t, d; uniform vec2 px; vec3 q(float x, float y){ return texture2D(d, u + vec2(x, y) * px).rgb; } void main(){ gl_FragColor = vec4(texture2D(t, u).rgb + (q(0.,0.) * 4. + (q(-1.,0.) + q(1.,0.) + q(0.,-1.) + q(0.,1.)) * 2. + q(-1.,-1.) + q(1.,-1.) + q(-1.,1.) + q(1.,1.)) / 16., 1.); }`, { t: V(null), d: V(null), px: V(new THREE.Vector2()) });
    this.pSm = new Przebieg(`${tk} uniform sampler2D t; uniform highp sampler2D gl; uniform vec2 sl; uniform float moc; ${SZUM} void main(){ vec2 k = (sl - u) / 40. * .85; vec2 p = u + k * los2(gl_FragCoord.xy); vec3 s = vec3(0.); float w = 1.; for (int i = 0; i < 40; i++) { if (texture2D(gl, p).r > .99995) s += min(texture2D(t, p).rgb, vec3(3.)) * w; p += k; w *= .965; } gl_FragColor = vec4(s / 40. * moc, 1.); }`, { t: V(this.sc.texture), gl: V(this.sc.depthTexture), sl: V(new THREE.Vector2()), moc: V(0) });
    this.pKon = new Przebieg(`${tk} uniform sampler2D t, ao, bl, sm; uniform highp sampler2D gl; uniform vec2 px; uniform float czas, eksp, bol, szal, noc; uniform vec3 kSm; uniform vec4 fala; ${SZUM}
      vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v * (v + .0245786) - .000090537, b = v * (.983729 * v + .432951) + .238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / b), 0., 1.); }
      void main(){ vec2 r = u - .5; float r2 = dot(r, r); vec2 ab = r * r2 * (.0016 + bol * .012), w = u;
        if (fala.w > 0.) { vec2 d = (u - fala.xy) * vec2(px.y / px.x, 1.); float l = length(d) + 1e-4, s = (l - fala.z) / .07; w -= d / l * fala.w * s * exp(-s * s); ab += (w - u) * .25; }
        vec3 c = vec3(texture2D(t, w + ab).r, texture2D(t, w).g, texture2D(t, w - ab).b);
        vec3 s = (texture2D(t, w + vec2(px.x, 0.)).rgb + texture2D(t, w - vec2(px.x, 0.)).rgb + texture2D(t, w + vec2(0., px.y)).rgb + texture2D(t, w - vec2(0., px.y)).rgb) * .25; c = max(vec3(0.), c + clamp(c - s, -.2, .2) * .22);
        float j = dot(c, vec3(.3,.6,.1)), a = texture2D(ao, u).r; c *= mix(vec3(a), vec3(1.), smoothstep(1.2, 4., j)) * mix(vec3(1.), vec3(1.06, 1., .94), 1. - a);
        c += texture2D(bl, u).rgb * .055 + texture2D(sm, u).rgb * kSm;
        c = aces(c * eksp * 1.55); float l = dot(c, vec3(.2126,.7152,.0722));
        c = mix(vec3(l), c, 1.12 - bol * .3); c = mix(c * vec3(.96,.99,1.05), c * vec3(1.02,1.,.97), smoothstep(.1, .7, l)); c = mix(c, c * c * (3. - 2. * c), .28);
        c = mix(c, vec3(l) * vec3(1.35,.5,.34) + c * .25, szal * smoothstep(.02, .5, r2) * .85); c *= 1. - smoothstep(.12, .75, r2) * .72;
        c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1./2.4)) - .055, step(.0031308, c)); c += (los2(gl_FragCoord.xy + fract(czas) * 317.) - .5) * (.02 + noc * .012); gl_FragColor = vec4(c, 1.); }`,
      { t: V(this.sc.texture), gl: V(this.sc.depthTexture), ao: V(null), bl: V(null), sm: V(this.sm.texture), px: V(new THREE.Vector2()), czas: V(0), eksp: V(1), bol: V(0), szal: V(0), noc: V(0), kSm: V(new THREE.Color()), fala: V(new THREE.Vector4()) });
  }
  probki(n) { if (this.sc.samples === n) return; this.sc.samples = n; this.sc.dispose(); }
  // Powietrze ugina się na brzegu rosnącego kręgu: wybuch, grom, parowanie.
  uderz(x, y, z, moc, zasieg) { this.fal = { p: new THREE.Vector3(x, y, z), t: 0, moc, zasieg }; }
  krokFali(dt, kamera) { const f = this.fal, v = this.pKon.u.fala.value; v.w = 0; if (!f || (f.t += dt * 2.4) >= 1) { this.fal = null; return; } const d = kamera.position.distanceTo(f.p); TMP.copy(f.p).project(kamera); if (TMP.z < 1) v.set(TMP.x * 0.5 + 0.5, TMP.y * 0.5 + 0.5, (f.zasieg * (1 - (1 - f.t) ** 2)) / max1(d), (f.moc * (1 - f.t) ** 1.5) / max1(d * 0.25)); }
  rozmiar(w, h) {
    this.w = w; this.h = h; const q = (x) => Math.max(1, Math.floor(x)); this.sc.setSize(w, h); for (const a of this.ao) a.setSize(q(w / 2), q(h / 2)); this.bl.forEach((b, i) => b.setSize(q(w / 2 ** (i + 1)), q(h / 2 ** (i + 1)))); this.bg.forEach((b, i) => b.setSize(q(w / 2 ** (i + 1)), q(h / 2 ** (i + 1)))); this.sm.setSize(q(w / 3), q(h / 3)); this.pKon.u.px.value.set(1 / w, 1 / h);
  }
  rysuj(scena, kamera, niebo, czas, bol, szal) {
    const r = this.r; r.setRenderTarget(this.sc); r.render(scena, kamera); this.wywolania = r.info.render.calls; this.trojkaty = r.info.render.triangles;
    const a = this.pAO.u; a.P.value.copy(kamera.projectionMatrix); a.I.value.copy(kamera.projectionMatrixInverse); a.px.value.set(1 / this.w, 1 / this.h); this.pAO.rysuj(r, this.ao[0]);
    const b = this.pRoz.u; b.bl.value = kamera.near; b.da.value = kamera.far; b.t.value = this.ao[0].texture; b.k.value.set(2 / this.w, 0); this.pRoz.rysuj(r, this.ao[1]); b.t.value = this.ao[1].texture; b.k.value.set(0, 2 / this.h); this.pRoz.rysuj(r, this.ao[0]);
    let z = this.sc; for (const [i, c] of this.bl.entries()) { this.pDol.u.t.value = z.texture; this.pDol.u.px.value.set(1 / z.width, 1 / z.height); this.pDol.u.prog.value = i ? 0 : 1.1; this.pDol.rysuj(r, c); z = c; }
    for (let i = 4; i >= 0; i--) { const u = this.pGora.u; u.t.value = this.bl[i].texture; u.d.value = z.texture; u.px.value.set(1 / z.width, 1 / z.height); this.pGora.rysuj(r, this.bg[i]); z = this.bg[i]; }
    const s = TMP.copy(niebo.u.slonce.value).multiplyScalar(500).add(kamera.position).project(kamera), k = this.pKon.u, przod = TMP2.copy(niebo.u.slonce.value).dot(kamera.getWorldDirection(TMP3)); this.pSm.u.sl.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); this.pSm.u.moc.value = niebo.stan.smugi * Math.max(0, Math.min(1, przod * 2.2 - 0.2)); if (this.pSm.u.moc.value > 0.01) this.pSm.rysuj(r, this.sm); else { r.setRenderTarget(this.sm); r.clear(); }
    k.ao.value = this.ao[0].texture; k.bl.value = z.texture; k.czas.value = czas; k.eksp.value = niebo.stan.eksp; k.bol.value = bol; k.szal.value = szal; k.noc.value = niebo.stan.gwiazdy; k.kSm.value.copy(niebo.stan.kolor).multiplyScalar(0.55); this.pKon.rysuj(r, null);
  }
}
const max1 = (x) => Math.max(1, x), TMP = new THREE.Vector3(), TMP2 = new THREE.Vector3(), TMP3 = new THREE.Vector3();
