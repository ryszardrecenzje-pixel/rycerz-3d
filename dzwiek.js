// Dźwięki liczone na żywo w Web Audio: stal, ciosy, tłum, bębny, deszcz. Bez plików.
let c = null, glowny, poglos, szumB, tlumG, deszczG, wlaczony = true, nastBeben = 0, takt = 0;
const R = Math.random;
export function wlacz() {
  if (c) { c.resume(); return; }
  try { c = new AudioContext(); } catch { return; }
  glowny = c.createGain(); const k = c.createDynamicsCompressor(); glowny.connect(k).connect(c.destination); glowny.gain.value = wlaczony ? 0.8 : 0;
  szumB = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = szumB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1;
  const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let q = 0; q < 2; q++) { const b = ir.getChannelData(q); for (let i = 0; i < b.length; i++) b[i] = (R() * 2 - 1) * (1 - i / b.length) ** 3.2; } poglos = c.createConvolver(); poglos.buffer = ir; const pg = c.createGain(); pg.gain.value = 0.32; poglos.connect(pg).connect(glowny);
  const petla = (f, q, typ) => { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = szumB; s.loop = true; s.playbackRate.value = 0.7; fl.type = typ; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(glowny); s.start(); return g; };
  tlumG = petla(620, 0.7, 'bandpass'); deszczG = petla(2600, 0.3, 'highpass');
}
export function przelacz() { wlaczony = !wlaczony; if (glowny) glowny.gain.value = wlaczony ? 0.8 : 0; return wlaczony; }
export function cisza() { c?.suspend(); }
function obw(g, moc, t, dl, atak = 0.003) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(moc, t + atak); g.gain.exponentialRampToValueAtTime(0.0001, t + dl); }
function szum(typ, f, f2, dl, moc, t = c.currentTime, q = 1, mokro = true) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = szumB; fl.type = typ; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f2, t + dl); obw(g, moc, t, dl); s.connect(fl).connect(g).connect(glowny); if (mokro) g.connect(poglos); s.start(t, R()); s.stop(t + dl); }
function ton(typ, f, f2, dl, moc, t = c.currentTime) { const o = c.createOscillator(), g = c.createGain(); o.type = typ; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dl); obw(g, moc, t, dl); o.connect(g); g.connect(glowny); g.connect(poglos); o.start(t); o.stop(t + dl); }
const stal = (moc, f = 1) => { for (const q of [1, 1.51, 2.27, 2.93, 4.18]) ton('sine', 1150 * q * f * (0.97 + R() * 0.06), 1130 * q * f, 0.25 + R() * 0.5, (moc * 0.16) / q); szum('highpass', 5200, 3000, 0.06, moc * 0.5); };
const DZ = {
  zamach: (m) => szum('bandpass', m ? 420 : 750, m ? 1300 : 2300, m ? 0.3 : 0.17, m ? 0.45 : 0.28, undefined, 1.4), cialo: (m) => { szum('lowpass', 1400, 180, 0.16, 0.75 * m); ton('sine', 150, 48, 0.17, 0.7 * m); }, ciecie: () => { szum('bandpass', 3600, 900, 0.17, 0.5, undefined, 0.8); szum('lowpass', 900, 200, 0.24, 0.6); },
  stal: () => stal(0.8), parowanie: () => { stal(1.4, 1.25); ton('sine', 90, 45, 0.3, 0.6); }, blok: () => { stal(0.5, 0.6); ton('triangle', 180, 70, 0.14, 0.7); }, wybuch: () => { szum('lowpass', 2600, 60, 1.5, 1.5); ton('sine', 95, 26, 0.9, 1.3); }, cieciwa: () => { ton('triangle', 320, 130, 0.14, 0.45); szum('highpass', 2400, 5200, 0.13, 0.22); },
  plomien: () => szum('lowpass', 500, 1500, 1.3, 0.5), kolce: () => { stal(0.7, 1.5); szum('bandpass', 1800, 500, 0.12, 0.5); }, trzask: () => { ton('square', 210, 90, 0.05, 0.25); szum('highpass', 2500, 1500, 0.05, 0.3); },
  trzeszczy: () => { const t = c.currentTime; for (const d of [0, 0.13, 0.22, 0.36]) { ton('sawtooth', 130 + R() * 70, 90, 0.07, 0.13, t + d); szum('bandpass', 1300, 700, 0.07, 0.3, t + d, 3); } }, klapa: () => { ton('triangle', 120, 42, 0.3, 0.9); szum('lowpass', 1500, 160, 0.28, 0.9); stal(0.25, 0.5); },
  naciag: () => { const t = c.currentTime; for (let i = 0; i < 6; i++) szum('bandpass', 420 + i * 70, 520 + i * 70, 0.06, 0.09, t + 0.24 + i * 0.085, 6, false); },
  krok: () => szum('lowpass', 900, 260, 0.075, 0.1, undefined, 1, false), unik: () => szum('bandpass', 380, 900, 0.24, 0.3), rog: () => { const t = c.currentTime; for (const [f, d] of [[146, 0], [147.5, 0], [219, 0.55], [220.5, 0.55]]) ton('sawtooth', f, f * 1.003, 1.5, 0.085, t + d); }, grom: () => { szum('lowpass', 420, 45, 3.2, 1.1, c.currentTime + 0.25 + R() * 0.7); }, dar: () => { const t = c.currentTime; [392, 494, 587, 784].forEach((f, i) => ton('sine', f, f, 0.9, 0.16, t + i * 0.09)); }, bol: () => { ton('sawtooth', 165, 92, 0.2, 0.17); szum('lowpass', 1000, 220, 0.18, 0.55); }, grozba: () => ton('sawtooth', 62, 98, 0.42, 0.28), szal: () => { ton('sawtooth', 65, 180, 0.9, 0.4); szum('bandpass', 280, 1500, 0.9, 0.5); }, smierc: () => ton('sawtooth', 190 + R() * 60, 72, 0.4, 0.12),
};
export function graj(n, a) { if (c && wlaczony && c.state === 'running') DZ[n]?.(a); }
// Tło co klatkę: pomruk tłumu, deszcz, bębny szybsze w walce.
export function tlo(zapal, deszcz, walka, boss) {
  if (!c || c.state !== 'running') return; const t = c.currentTime; tlumG.gain.setTargetAtTime(0.03 + zapal * 0.24, t, 0.25); deszczG.gain.setTargetAtTime(deszcz * 0.09, t, 0.6);
  if (!walka) { nastBeben = 0; return; } if (t < nastBeben) return; nastBeben = t + (boss ? 0.23 : 0.29); const w = (boss ? [3, 0, 1, 2, 0, 1, 3, 1] : [3, 0, 0, 1, 2, 0, 1, 0])[takt++ % 8]; if (w) { ton('sine', w === 3 ? 82 : 118, 40, 0.34, 0.1 + w * 0.1); szum('lowpass', 500, 120, 0.09, 0.05 * w); }
}
